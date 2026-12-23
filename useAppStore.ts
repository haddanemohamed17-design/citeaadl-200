import { useCallback, useEffect, useState } from "react";
import {
  Apartment,
  AppDatabase,
  AuthAccount,
  BuildingData,
  BuildingId,
  ExpenseRecord,
  GlobalSettings,
  Lang,
  ReceiptRecord,
  RememberedCredentials,
} from "../types";
import {
  decodeDeviceToken,
  encodeDeviceToken,
  generateSalt,
  getIterations,
  hashPassword,
  verifyPassword,
} from "../utils/crypto";
import {
  BUILDING_IDS,
  buildPaymentAllocation,
  generateReceiptNumber,
} from "../utils/finance";
import { isValidYearMonth } from "../utils/months";

const DB_STORAGE_KEY = "sandouk_aadl_db_v1";
const AUTH_STORAGE_KEY = "sandouk_aadl_auth_v1";
const REMEMBER_KEY = "sandouk_aadl_remember_v1";
const SESSION_ACTIVE_KEY = "sandouk_aadl_session_active_v1";

declare global {
  interface Window {
    CFG?: { apiKey?: string; projectId?: string; authDomain?: string };
    CloudSync?: {
      getConfig: () => { apiKey: string; projectId: string; authDomain: string };
      isConfigured: () => boolean;
      getSession: () => { uid: string; email: string; idToken: string } | null;
      getQueueCount: () => number;
      getPaths: () => {
        buildingMeta: (bId: number) => string;
        monthConfig: (bId: number, month: string) => string;
        payment: (bId: number, month: string, id: string) => string;
        expense: (bId: number, month: string, id: string) => string;
        receipt: (bId: number, month: string, id: string) => string;
        residents: (bId: number) => string;
        backup: (id: string) => string;
      };
      signIn: (username: string, password: string) => Promise<{ ok: boolean; reason?: string; message?: string }>;
      signOut: () => void;
      changePassword: (newPassword: string) => Promise<{ ok: boolean; reason?: string }>;
      writeDoc: (docPath: string, data: Record<string, unknown>) => Promise<{ ok: boolean; queued?: boolean; reason?: string }>;
      readDoc: (docPath: string) => Promise<{ ok: boolean; data?: Record<string, unknown> }>;
      flushQueue: () => Promise<{ synced: number; remaining: number }>;
      syncSnapshot: (snapshot: unknown) => Promise<{ ok: boolean; queued?: boolean; reason?: string }>;
    };
  }
}

function createEmptyApartments(): Apartment[] {
  return Array.from({ length: 40 }, (_, idx) => ({
    number: idx + 1,
    residentName: "",
    phone: "",
    floor: idx < 4 ? "RDC" : String(Math.ceil((idx + 1 - 4) / 4)),
    notes: "",
  }));
}

function createBuilding(id: BuildingId): BuildingData {
  return {
    id,
    name: `العمارة ${id}`,
    baseOpeningBalance: 0,
    apartments: createEmptyApartments(),
    monthConfigs: {},
    receipts: [],
    expenses: [],
  };
}

export function createDefaultDatabase(): AppDatabase {
  return {
    version: 1,
    lang: "ar",
    selectedBuildingId: 1,
    settings: {
      activeMonth: "2026-12",
      defaultMonthlyFee: 500,
      defaultOpeningBalance: 0,
      autoOpenReceiptModal: true,
      delinquencyStartMonth: "2027-01",
      elevatorAlertThreshold: 3,
      showAllMonths: false,
      fundName: "صندوق العمارة",
      siteSubtitle: "حي عدل – ثنية الحد · المصلحة الإدارية لتسيير صندوق العمارة",
    },
    buildings: {
      1: createBuilding(1),
      2: createBuilding(2),
      3: createBuilding(3),
      4: createBuilding(4),
      5: createBuilding(5),
    },
  };
}

function normalizeLoadedDb(raw: Partial<AppDatabase> | null): AppDatabase {
  const base = createDefaultDatabase();
  if (!raw || typeof raw !== "object") return base;
  const lang: Lang = raw.lang === "fr" || raw.lang === "en" ? raw.lang : "ar";
  const selectedBuildingId: BuildingId =
    raw.selectedBuildingId && BUILDING_IDS.includes(raw.selectedBuildingId as BuildingId)
      ? (raw.selectedBuildingId as BuildingId)
      : 1;
  const settings: GlobalSettings = {
    ...base.settings,
    ...(raw.settings || {}),
    activeMonth: isValidYearMonth(raw.settings?.activeMonth || "")
      ? (raw.settings!.activeMonth as string)
      : "2026-12",
    delinquencyStartMonth: isValidYearMonth(raw.settings?.delinquencyStartMonth || "")
      ? (raw.settings!.delinquencyStartMonth as string)
      : "2027-01",
    defaultMonthlyFee: Number.isFinite(raw.settings?.defaultMonthlyFee)
      ? Number(raw.settings!.defaultMonthlyFee)
      : 500,
    defaultOpeningBalance: Number.isFinite(raw.settings?.defaultOpeningBalance)
      ? Number(raw.settings!.defaultOpeningBalance)
      : 0,
    elevatorAlertThreshold: Number.isFinite(raw.settings?.elevatorAlertThreshold)
      ? Math.max(1, Number(raw.settings!.elevatorAlertThreshold))
      : 3,
  };

  const buildings = { ...base.buildings };
  for (const id of BUILDING_IDS) {
    const src = raw.buildings?.[id];
    if (!src) continue;
    const aptMap = new Map<number, Apartment>();
    for (const a of Array.isArray(src.apartments) ? src.apartments : []) {
      if (a && a.number >= 1 && a.number <= 40) aptMap.set(a.number, a);
    }
    const apartments = createEmptyApartments().map((def) => ({
      ...def,
      ...(aptMap.get(def.number) || {}),
    }));
    buildings[id] = {
      id,
      name: src.name || `العمارة ${id}`,
      baseOpeningBalance: Number.isFinite(src.baseOpeningBalance) ? Number(src.baseOpeningBalance) : 0,
      apartments,
      monthConfigs: src.monthConfigs && typeof src.monthConfigs === "object" ? src.monthConfigs : {},
      receipts: Array.isArray(src.receipts) ? src.receipts : [],
      expenses: Array.isArray(src.expenses) ? src.expenses : [],
    };
  }

  return {
    version: 1,
    lang,
    selectedBuildingId,
    settings,
    buildings,
    lastBackupAt: raw.lastBackupAt,
    lastCloudSyncAt: raw.lastCloudSyncAt,
  };
}

function loadDb(): AppDatabase {
  try {
    const raw = localStorage.getItem(DB_STORAGE_KEY);
    return raw ? normalizeLoadedDb(JSON.parse(raw)) : createDefaultDatabase();
  } catch {
    return createDefaultDatabase();
  }
}

function loadAuthAccount(): AuthAccount | null {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as AuthAccount) : null;
  } catch {
    return null;
  }
}

function loadRemembered(): RememberedCredentials | null {
  try {
    const raw = localStorage.getItem(REMEMBER_KEY);
    return raw ? (JSON.parse(raw) as RememberedCredentials) : null;
  } catch {
    return null;
  }
}

export function getBuildingDisplayName(id: BuildingId, lang: Lang): string {
  if (lang === "fr") return `Immeuble ${id}`;
  if (lang === "en") return `Building ${id}`;
  return `العمارة ${id}`;
}

export function useAppStore() {
  const [db, setDb] = useState<AppDatabase>(() => loadDb());
  const [authAccount, setAuthAccount] = useState<AuthAccount | null>(() => loadAuthAccount());
  const [remembered, setRemembered] = useState<RememberedCredentials | null>(() => loadRemembered());
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(SESSION_ACTIVE_KEY) === "1";
    } catch {
      return false;
    }
  });
  const [queueCount, setQueueCount] = useState<number>(() => window.CloudSync?.getQueueCount() || 0);

  // Save db to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(db));
    } catch {
      // Ignore quota errors
    }
  }, [db]);

  // Sync HTML lang & dir attributes
  useEffect(() => {
    document.documentElement.lang = db.lang;
    document.documentElement.dir = db.lang === "ar" ? "rtl" : "ltr";
  }, [db.lang]);

  // Listen to cloud sync events
  useEffect(() => {
    const onQueue = (e: Event) => {
      const detail = (e as CustomEvent<{ count: number }>).detail;
      setQueueCount(detail?.count ?? (window.CloudSync?.getQueueCount() || 0));
    };
    const onSynced = () => {
      setQueueCount(window.CloudSync?.getQueueCount() || 0);
      setDb((prev) => ({ ...prev, lastCloudSyncAt: new Date().toISOString() }));
    };
    window.addEventListener("cloudsync:queue", onQueue);
    window.addEventListener("cloudsync:synced", onSynced);
    return () => {
      window.removeEventListener("cloudsync:queue", onQueue);
      window.removeEventListener("cloudsync:synced", onSynced);
    };
  }, []);

  const pushToCloud = useCallback((docPath: string, payload: Record<string, unknown>) => {
    if (!window.CloudSync) return;
    window.CloudSync.writeDoc(docPath, payload).then(() => {
      setQueueCount(window.CloudSync?.getQueueCount() || 0);
    });
  }, []);

  // Auth helpers
  const setupAccount = useCallback(
    async (username: string, password: string, displayName: string, remember: boolean) => {
      const cleanUser = username.trim();
      const salt = generateSalt();
      const iterations = getIterations();
      const passwordHash = await hashPassword(password, salt, iterations);
      const account: AuthAccount = {
        username: cleanUser,
        passwordHash,
        salt,
        iterations,
        displayName: displayName.trim() || cleanUser,
        updatedAt: new Date().toISOString(),
      };
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(account));
      setAuthAccount(account);

      if (remember) {
        const rec: RememberedCredentials = {
          enabled: true,
          username: cleanUser,
          token: encodeDeviceToken(password),
        };
        localStorage.setItem(REMEMBER_KEY, JSON.stringify(rec));
        setRemembered(rec);
      } else {
        localStorage.removeItem(REMEMBER_KEY);
        setRemembered(null);
      }

      if (window.CloudSync?.isConfigured()) {
        await window.CloudSync.signIn(cleanUser, password).catch(() => null);
      }

      sessionStorage.setItem(SESSION_ACTIVE_KEY, "1");
      setIsAuthenticated(true);
      return { ok: true };
    },
    []
  );

  const signIn = useCallback(
    async (username: string, password: string, remember: boolean) => {
      if (!authAccount) return { ok: false, error: "NO_ACCOUNT" };
      const matchUser = username.trim().toLowerCase() === authAccount.username.toLowerCase();
      if (!matchUser) return { ok: false, error: "INVALID" };
      const valid = await verifyPassword(password, authAccount.passwordHash, authAccount.salt, authAccount.iterations);
      if (!valid) return { ok: false, error: "INVALID" };

      if (remember) {
        const rec: RememberedCredentials = {
          enabled: true,
          username: authAccount.username,
          token: encodeDeviceToken(password),
        };
        localStorage.setItem(REMEMBER_KEY, JSON.stringify(rec));
        setRemembered(rec);
      } else {
        localStorage.removeItem(REMEMBER_KEY);
        setRemembered(null);
      }

      if (window.CloudSync?.isConfigured()) {
        await window.CloudSync.signIn(authAccount.username, password).catch(() => null);
      }

      sessionStorage.setItem(SESSION_ACTIVE_KEY, "1");
      setIsAuthenticated(true);
      return { ok: true };
    },
    [authAccount]
  );

  const changePassword = useCallback(
    async (currentPwd: string, newPwd: string) => {
      if (!authAccount) return { ok: false, error: "NO_ACCOUNT" };
      const valid = await verifyPassword(currentPwd, authAccount.passwordHash, authAccount.salt, authAccount.iterations);
      if (!valid) return { ok: false, error: "INVALID" };
      const salt = generateSalt();
      const iterations = getIterations();
      const passwordHash = await hashPassword(newPwd, salt, iterations);
      const updated: AuthAccount = {
        ...authAccount,
        passwordHash,
        salt,
        iterations,
        updatedAt: new Date().toISOString(),
      };
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(updated));
      setAuthAccount(updated);

      if (remembered?.enabled) {
        const rec: RememberedCredentials = {
          enabled: true,
          username: authAccount.username,
          token: encodeDeviceToken(newPwd),
        };
        localStorage.setItem(REMEMBER_KEY, JSON.stringify(rec));
        setRemembered(rec);
      }

      if (window.CloudSync?.isConfigured()) {
        await window.CloudSync.changePassword(newPwd).catch(() => null);
      }
      return { ok: true };
    },
    [authAccount, remembered]
  );

  const signOut = useCallback(() => {
    sessionStorage.removeItem(SESSION_ACTIVE_KEY);
    setIsAuthenticated(false);
    window.CloudSync?.signOut();
  }, []);

  const getRememberedPlainForPrefill = useCallback(() => {
    if (!remembered?.enabled) return { username: authAccount?.username || "", password: "" };
    return {
      username: remembered.username,
      password: decodeDeviceToken(remembered.token),
    };
  }, [remembered, authAccount]);

  // Domain mutations
  const setLang = useCallback((lang: Lang) => {
    setDb((prev) => ({ ...prev, lang }));
  }, []);

  const selectBuilding = useCallback((buildingId: BuildingId) => {
    setDb((prev) => ({ ...prev, selectedBuildingId: buildingId }));
  }, []);

  const updateSettings = useCallback(
    (patch: Partial<GlobalSettings>) => {
      setDb((prev) => {
        const nextSettings = { ...prev.settings, ...patch };
        if (window.CloudSync) {
          const p = window.CloudSync.getPaths();
          pushToCloud(p.buildingMeta(prev.selectedBuildingId), {
            settings: nextSettings,
          });
        }
        return { ...prev, settings: nextSettings };
      });
    },
    [pushToCloud]
  );

  const updateBuildingMonthConfig = useCallback(
    (buildingId: BuildingId, month: string, monthlyFee: number, openingBalanceOverride?: number | null, baseOpeningBalance?: number) => {
      setDb((prev) => {
        const b = prev.buildings[buildingId];
        const nextMonthCfg = {
          month,
          monthlyFee,
          openingBalanceOverride:
            openingBalanceOverride === undefined ? b.monthConfigs[month]?.openingBalanceOverride : openingBalanceOverride,
        };
        const updatedBuilding: BuildingData = {
          ...b,
          baseOpeningBalance:
            baseOpeningBalance !== undefined && Number.isFinite(baseOpeningBalance)
              ? baseOpeningBalance
              : b.baseOpeningBalance,
          monthConfigs: {
            ...b.monthConfigs,
            [month]: nextMonthCfg,
          },
        };
        if (window.CloudSync) {
          const p = window.CloudSync.getPaths();
          pushToCloud(p.monthConfig(buildingId, month), nextMonthCfg);
          if (baseOpeningBalance !== undefined) {
            pushToCloud(p.buildingMeta(buildingId), {
              id: buildingId,
              baseOpeningBalance: updatedBuilding.baseOpeningBalance,
            });
          }
        }
        return {
          ...prev,
          buildings: {
            ...prev.buildings,
            [buildingId]: updatedBuilding,
          },
        };
      });
    },
    [pushToCloud]
  );

  const updateApartment = useCallback(
    (buildingId: BuildingId, aptNumber: number, patch: Partial<Apartment>) => {
      setDb((prev) => {
        const b = prev.buildings[buildingId];
        const apartments = b.apartments.map((a) => (a.number === aptNumber ? { ...a, ...patch } : a));
        if (window.CloudSync) {
          const p = window.CloudSync.getPaths();
          pushToCloud(p.residents(buildingId), { buildingId, apartments });
        }
        return {
          ...prev,
          buildings: {
            ...prev.buildings,
            [buildingId]: { ...b, apartments },
          },
        };
      });
    },
    [pushToCloud]
  );

  const recordPayment = useCallback(
    (params: {
      buildingId: BuildingId;
      apartmentNumber: number;
      fromMonth: string;
      toMonth: string;
      paymentMethod: "cash" | "baridimob" | "transfer";
      note: string;
    }): ReceiptRecord | null => {
      const building = db.buildings[params.buildingId];
      const apt = building.apartments.find((a) => a.number === params.apartmentNumber);
      if (!apt) return null;

      const refMonth = db.settings.activeMonth;
      const allocation = buildPaymentAllocation(
        building,
        params.apartmentNumber,
        params.fromMonth,
        params.toMonth,
        refMonth,
        db.settings
      );
      if (allocation.items.length === 0) return null;

      const receiptNo = generateReceiptNumber(building, refMonth);
      const receipt: ReceiptRecord = {
        id: `rcp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        receiptNo,
        buildingId: params.buildingId,
        apartmentNumber: params.apartmentNumber,
        residentName: apt.residentName,
        phone: apt.phone,
        recordedMonth: refMonth,
        fromMonth: allocation.items[0].month,
        toMonth: allocation.items[allocation.items.length - 1].month,
        monthlyRate: db.settings.defaultMonthlyFee,
        totalAmount: allocation.totalAmount,
        items: allocation.items,
        paymentMethod: params.paymentMethod,
        note: params.note.trim(),
        createdAt: new Date().toISOString(),
        status: "active",
        createdBy: authAccount?.username || "admin",
      };

      setDb((prev) => {
        const cur = prev.buildings[params.buildingId];
        return {
          ...prev,
          buildings: {
            ...prev.buildings,
            [params.buildingId]: {
              ...cur,
              receipts: [receipt, ...cur.receipts],
            },
          },
        };
      });

      if (window.CloudSync) {
        const p = window.CloudSync.getPaths();
        pushToCloud(p.receipt(params.buildingId, refMonth, receipt.id), receipt as unknown as Record<string, unknown>);
        pushToCloud(p.payment(params.buildingId, refMonth, receipt.id), {
          receiptId: receipt.id,
          receiptNo: receipt.receiptNo,
          apartmentNumber: receipt.apartmentNumber,
          totalAmount: receipt.totalAmount,
          items: receipt.items,
          status: receipt.status,
          createdAt: receipt.createdAt,
        });
      }

      return receipt;
    },
    [db, authAccount, pushToCloud]
  );

  const cancelReceipt = useCallback(
    (buildingId: BuildingId, receiptId: string, reason: string) => {
      setDb((prev) => {
        const b = prev.buildings[buildingId];
        let updatedReceipt: ReceiptRecord | null = null;
        const receipts = b.receipts.map((r) => {
          if (r.id !== receiptId) return r;
          updatedReceipt = {
            ...r,
            status: "cancelled",
            cancelledAt: new Date().toISOString(),
            cancelReason: reason.trim(),
          };
          return updatedReceipt;
        });
        if (updatedReceipt && window.CloudSync) {
          const r: ReceiptRecord = updatedReceipt;
          const p = window.CloudSync.getPaths();
          pushToCloud(p.receipt(buildingId, r.recordedMonth, r.id), r as unknown as Record<string, unknown>);
          pushToCloud(p.payment(buildingId, r.recordedMonth, r.id), {
            receiptId: r.id,
            status: "cancelled",
            cancelledAt: r.cancelledAt,
          });
        }
        return {
          ...prev,
          buildings: {
            ...prev.buildings,
            [buildingId]: { ...b, receipts },
          },
        };
      });
    },
    [pushToCloud]
  );

  const addExpense = useCallback(
    (params: {
      buildingId: BuildingId;
      month: string;
      date: string;
      category: ExpenseRecord["category"];
      description: string;
      amount: number;
      beneficiary: string;
    }) => {
      const expense: ExpenseRecord = {
        id: `exp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        buildingId: params.buildingId,
        month: params.month,
        date: params.date,
        category: params.category,
        description: params.description.trim(),
        amount: Math.max(0, Math.round(params.amount)),
        beneficiary: params.beneficiary.trim(),
        status: "active",
        createdAt: new Date().toISOString(),
        createdBy: authAccount?.username || "admin",
      };

      setDb((prev) => {
        const b = prev.buildings[params.buildingId];
        return {
          ...prev,
          buildings: {
            ...prev.buildings,
            [params.buildingId]: {
              ...b,
              expenses: [expense, ...b.expenses],
            },
          },
        };
      });

      if (window.CloudSync) {
        const p = window.CloudSync.getPaths();
        pushToCloud(p.expense(params.buildingId, params.month, expense.id), expense as unknown as Record<string, unknown>);
      }
      return expense;
    },
    [authAccount, pushToCloud]
  );

  const cancelExpense = useCallback(
    (buildingId: BuildingId, expenseId: string) => {
      setDb((prev) => {
        const b = prev.buildings[buildingId];
        let updatedExp: ExpenseRecord | null = null;
        const expenses = b.expenses.map((e) => {
          if (e.id !== expenseId) return e;
          updatedExp = { ...e, status: "cancelled" };
          return updatedExp;
        });
        if (updatedExp && window.CloudSync) {
          const e: ExpenseRecord = updatedExp;
          const p = window.CloudSync.getPaths();
          pushToCloud(p.expense(buildingId, e.month, e.id), e as unknown as Record<string, unknown>);
        }
        return {
          ...prev,
          buildings: {
            ...prev.buildings,
            [buildingId]: { ...b, expenses },
          },
        };
      });
    },
    [pushToCloud]
  );

  const exportBackupJson = useCallback(() => {
    const stamped: AppDatabase = { ...db, lastBackupAt: new Date().toISOString() };
    setDb(stamped);
    return JSON.stringify(stamped, null, 2);
  }, [db]);

  const importBackupJson = useCallback((jsonText: string) => {
    try {
      const parsed = JSON.parse(jsonText);
      if (!parsed || typeof parsed !== "object" || !parsed.buildings) {
        return { ok: false };
      }
      const normalized = normalizeLoadedDb(parsed as Partial<AppDatabase>);
      setDb(normalized);
      return { ok: true };
    } catch {
      return { ok: false };
    }
  }, []);

  const triggerCloudSync = useCallback(async () => {
    if (!window.CloudSync) return { ok: false, queued: true, synced: 0, remaining: queueCount };
    const snapRes = await window.CloudSync.syncSnapshot(db);
    const flushRes = await window.CloudSync.flushQueue();
    setQueueCount(flushRes.remaining);
    if (snapRes.ok) {
      setDb((prev) => ({ ...prev, lastCloudSyncAt: new Date().toISOString() }));
    }
    return { ok: Boolean(snapRes.ok), queued: Boolean(snapRes.queued), ...flushRes };
  }, [db, queueCount]);

  return {
    db,
    authAccount,
    remembered,
    isAuthenticated,
    queueCount,
    setupAccount,
    signIn,
    changePassword,
    signOut,
    getRememberedPlainForPrefill,
    setLang,
    selectBuilding,
    updateSettings,
    updateBuildingMonthConfig,
    updateApartment,
    recordPayment,
    cancelReceipt,
    addExpense,
    cancelExpense,
    exportBackupJson,
    importBackupJson,
    triggerCloudSync,
  };
}
