import { useCallback, useEffect, useRef, useState } from "react";
import {
  collection,
  doc,
  Firestore,
  onSnapshot,
  serverTimestamp,
  setDoc,
  writeBatch,
} from "firebase/firestore";
import { AppDatabase, BuildingId, GlobalSettings } from "./types";

export type QueuedOperation =
  | {
      opId: string;
      createdAt: string;
      actorRole: string;
      type: "save_settings";
      payload: Partial<GlobalSettings>;
    }
  | {
      opId: string;
      createdAt: string;
      actorRole: string;
      type: "upsert_building_snapshot";
      buildingId: BuildingId;
      // يفضّل لاحقاً تفكيكها إلى subcollections (receipts / expenses / apartments)
      buildingSnapshot: unknown;
    };

interface SyncMeta {
  queue: QueuedOperation[];
  lastCloudSyncAt: string | null;
  lastError: string | null;
}

const STORAGE_DB_KEY = "citeaadl_200_db_v1";
const STORAGE_QUEUE_KEY = "citeaadl_200_sync_queue_v1";
const MAX_BATCH_OPS = 450;
const VALID_BUILDING_IDS: BuildingId[] = [1, 2, 3, 4, 5];

function loadQueue(): SyncMeta {
  try {
    const raw = localStorage.getItem(STORAGE_QUEUE_KEY);
    if (!raw) return { queue: [], lastCloudSyncAt: null, lastError: null };
    const parsed = JSON.parse(raw) as Partial<SyncMeta>;
    return {
      queue: Array.isArray(parsed.queue) ? parsed.queue : [],
      lastCloudSyncAt: parsed.lastCloudSyncAt ?? null,
      lastError: parsed.lastError ?? null,
    };
  } catch {
    return { queue: [], lastCloudSyncAt: null, lastError: null };
  }
}

function saveQueue(meta: SyncMeta) {
  try {
    localStorage.setItem(STORAGE_QUEUE_KEY, JSON.stringify(meta));
  } catch {
    // تجاهل أخطاء امتلاء التخزين المحلي
  }
}

function saveLocalDb(db: AppDatabase) {
  try {
    localStorage.setItem(STORAGE_DB_KEY, JSON.stringify(db));
  } catch {
    // تجاهل أخطاء امتلاء التخزين المحلي
  }
}

function cloneDb(db: AppDatabase): AppDatabase {
  if (typeof structuredClone === "function") {
    return structuredClone(db);
  }
  return JSON.parse(JSON.stringify(db)) as AppDatabase;
}

/**
 * يدمج لقطة العمارة القادمة من السحابة مع أي عمليات معلقة محلياً
 * لتفادي رجوع القيم للخلف أثناء تفريغ الطابور.
 */
function mergeRemoteWithPendingQueue(
  remoteDb: AppDatabase,
  pendingQueue: QueuedOperation[]
): AppDatabase {
  if (pendingQueue.length === 0) return remoteDb;

  const next = cloneDb(remoteDb);

  for (const op of pendingQueue) {
    if (op.type === "save_settings") {
      next.settings = { ...next.settings, ...op.payload };
    } else if (op.type === "upsert_building_snapshot") {
      next.buildings = {
        ...next.buildings,
        [op.buildingId]: op.buildingSnapshot as AppDatabase["buildings"][BuildingId],
      };
    }
  }
  return next;
}

export function useFirestoreLiveSync(params: {
  dbFirestore: Firestore | null;
  projectId: string;
  currentRole: string;
  localDb: AppDatabase;
  setLocalDb: React.Dispatch<React.SetStateAction<AppDatabase>>;
  isAuthenticated: boolean;
}) {
  const {
    dbFirestore,
    projectId,
    currentRole,
    localDb,
    setLocalDb,
    isAuthenticated,
  } = params;

  const [syncMeta, setSyncMeta] = useState<SyncMeta>(() => loadQueue());
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== "undefined" ? navigator.onLine : true
  );
  const [isSyncing, setIsSyncing] = useState(false);

  const isFlushingRef = useRef(false);
  const metaRef = useRef(syncMeta);
  metaRef.current = syncMeta;

  // 1) مراقبة حالة الشبكة
  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  // 2) حفظ النسخة المحلية دائماً
  useEffect(() => {
    saveLocalDb(localDb);
  }, [localDb]);

  // 3) إضافة عملية إلى قائمة الانتظار
  const enqueueOperation = useCallback(
    (
      op:
        | Omit<Extract<QueuedOperation, { type: "save_settings" }>, "opId" | "createdAt" | "actorRole">
        | Omit<
            Extract<QueuedOperation, { type: "upsert_building_snapshot" }>,
            "opId" | "createdAt" | "actorRole"
          >
    ) => {
      const fullOp: QueuedOperation = {
        ...op,
        opId: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        createdAt: new Date().toISOString(),
        actorRole: currentRole,
      } as QueuedOperation;

      const updated: SyncMeta = {
        ...metaRef.current,
        queue: [...metaRef.current.queue, fullOp],
      };
      metaRef.current = updated;
      saveQueue(updated);
      setSyncMeta(updated);
    },
    [currentRole]
  );

  // 4) تفريغ قائمة الانتظار نحو Firestore (على دفعات آمنة)
  const flushQueue = useCallback(async () => {
    if (!dbFirestore || !isAuthenticated) return;
    if (typeof navigator !== "undefined" && !navigator.onLine) return;
    if (isFlushingRef.current) return;

    let remaining = [...metaRef.current.queue];
    if (remaining.length === 0) return;

    isFlushingRef.current = true;
    setIsSyncing(true);

    try {
      const rootRef = doc(dbFirestore, "projects", projectId);
      let latestSyncedAt = metaRef.current.lastCloudSyncAt;

      while (remaining.length > 0) {
        const chunk = remaining.slice(0, MAX_BATCH_OPS);
        const batch = writeBatch(dbFirestore);

        let latestSettings: Partial<GlobalSettings> | null = null;
        const latestBuildings = new Map<BuildingId, unknown>();

        for (const op of chunk) {
          if (op.type === "save_settings") {
            latestSettings = { ...(latestSettings ?? {}), ...op.payload };
          } else if (op.type === "upsert_building_snapshot") {
            latestBuildings.set(op.buildingId, op.buildingSnapshot);
          }
        }

        if (latestSettings) {
          batch.set(
            rootRef,
            { settings: latestSettings, updatedAt: serverTimestamp() },
            { merge: true }
          );
        }

        for (const [buildingId, snapshot] of latestBuildings.entries()) {
          const bRef = doc(
            dbFirestore,
            "projects",
            projectId,
            "buildings",
            String(buildingId)
          );
          batch.set(
            bRef,
            { data: snapshot, updatedAt: serverTimestamp() },
            { merge: true }
          );
        }

        for (const op of chunk) {
          const auditRef = doc(
            collection(dbFirestore, "projects", projectId, "audit_queue")
          );
          batch.set(auditRef, {
            opId: op.opId,
            type: op.type,
            actorRole: op.actorRole,
            createdAt: op.createdAt,
            syncedAt: serverTimestamp(),
          });
        }

        await batch.commit();

        remaining = remaining.slice(chunk.length);
        latestSyncedAt = new Date().toISOString();

        const partialMeta: SyncMeta = {
          queue: remaining,
          lastCloudSyncAt: latestSyncedAt,
          lastError: null,
        };
        metaRef.current = partialMeta;
        saveQueue(partialMeta);
        setSyncMeta(partialMeta);
      }

      if (latestSyncedAt) {
        setLocalDb((prev) => ({ ...prev, lastCloudSyncAt: latestSyncedAt }));
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "فشلت المزامنة السحابية";
      const failed: SyncMeta = {
        queue: remaining,
        lastCloudSyncAt: metaRef.current.lastCloudSyncAt,
        lastError: message,
      };
      metaRef.current = failed;
      saveQueue(failed);
      setSyncMeta(failed);
      throw err;
    } finally {
      isFlushingRef.current = false;
      setIsSyncing(false);
    }
  }, [dbFirestore, isAuthenticated, projectId, setLocalDb]);

  // 5) الاستماع اللحظي للعمارات الخمس والإعدادات
  useEffect(() => {
    if (!dbFirestore || !isAuthenticated) return;

    const rootRef = doc(dbFirestore, "projects", projectId);
    const buildingsCol = collection(
      dbFirestore,
      "projects",
      projectId,
      "buildings"
    );

    const unsubRoot = onSnapshot(rootRef, (snap) => {
      if (!snap.exists()) return;
      const data = snap.data() as { settings?: Partial<GlobalSettings> };
      if (!data.settings) return;

      setLocalDb((prev) => {
        const base: AppDatabase = {
          ...prev,
          settings: { ...prev.settings, ...data.settings },
        };
        return mergeRemoteWithPendingQueue(base, metaRef.current.queue);
      });
    });

    const unsubBuildings = onSnapshot(buildingsCol, (snap) => {
      const updates: Partial<Record<BuildingId, unknown>> = {};
      snap.docChanges().forEach((change) => {
        if (change.type === "removed") return;
        const bId = Number(change.doc.id) as BuildingId;
        if (!VALID_BUILDING_IDS.includes(bId)) return;
        const docData = change.doc.data() as { data?: unknown };
        if (docData?.data) {
          updates[bId] = docData.data;
        }
      });

      if (Object.keys(updates).length === 0) return;

      setLocalDb((prev) => {
        const base: AppDatabase = {
          ...prev,
          buildings: {
            ...prev.buildings,
            ...(updates as AppDatabase["buildings"]),
          },
        };
        return mergeRemoteWithPendingQueue(base, metaRef.current.queue);
      });
    });

    return () => {
      unsubRoot();
      unsubBuildings();
    };
  }, [dbFirestore, isAuthenticated, projectId, setLocalDb]);

  // 6) تفريغ تلقائي عند عودة الإنترنت أو تسجيل الدخول
  useEffect(() => {
    if (isOnline && isAuthenticated && syncMeta.queue.length > 0) {
      flushQueue().catch(() => {
        // الخطأ محفوظ في syncMeta.lastError
      });
    }
  }, [isOnline, isAuthenticated, syncMeta.queue.length, flushQueue]);

  // تهيئة أولية آمنة للمشروع إذا لم تكن الوثيقة موجودة
  const ensureProjectDoc = useCallback(async () => {
    if (!dbFirestore) return;
    const rootRef = doc(dbFirestore, "projects", projectId);
    await setDoc(
      rootRef,
      { projectId, initializedAt: serverTimestamp() },
      { merge: true }
    );
  }, [dbFirestore, projectId]);

  return {
    queueCount: syncMeta.queue.length,
    lastCloudSyncAt: syncMeta.lastCloudSyncAt,
    lastSyncError: syncMeta.lastError,
    isOnline,
    isSyncing,
    enqueueOperation,
    flushQueue,
    ensureProjectDoc,
  };
}
