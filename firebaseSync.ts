import { FirebaseOptions, getApps, initializeApp } from "firebase/app";
import { getAuth, signInWithEmailAndPassword } from "firebase/auth";
import {
  addDoc,
  collection,
  doc,
  getDoc,
  getFirestore,
  onSnapshot,
  serverTimestamp,
  setDoc,
  Unsubscribe,
} from "firebase/firestore";
import { AccountId, BuildingData, BuildingId } from "./types";

const SYNC_APP_NAME = "citeaadl-sync-app";

export const FIREBASE_SYNC_CONFIG: FirebaseOptions = {
  apiKey: "AIzaSyB9uxi9w3s9OHS2KQI0lS87T_ONMnc4P_E",
  authDomain: "citeaadl-200.firebaseapp.com",
  projectId: "citeaadl-200",
  storageBucket: "citeaadl-200.firebasestorage.app",
  messagingSenderId: "699139206749",
  appId: "1:699139206749:web:a6cb5c47aab05fafcb67b4",
  measurementId: "G-KCYMJJD58H",
};

function getSyncApp() {
  const existing = getApps().find((a) => a.name === SYNC_APP_NAME);
  return existing ?? initializeApp(FIREBASE_SYNC_CONFIG, SYNC_APP_NAME);
}

export function getSyncAuth() {
  return getAuth(getSyncApp());
}

export function getSyncDb() {
  return getFirestore(getSyncApp());
}

export interface UserRoleProfile {
  role: "building_head" | "president" | "tech_coordinator";
  assignedBuildingId?: BuildingId;
  displayName?: string;
}

export async function signInWithFirebaseRole(
  email: string,
  password: string,
  fallbackAccountId: AccountId
): Promise<{
  ok: boolean;
  error?: string;
  uid?: string;
  email?: string;
  profile?: UserRoleProfile;
}> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !password) {
    return { ok: false, error: "يرجى إدخال البريد الإلكتروني وكلمة المرور." };
  }

  try {
    const auth = getSyncAuth();
    const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
    const db = getSyncDb();

    let profile: UserRoleProfile | undefined;
    try {
      const snap = await getDoc(doc(db, "users", cred.user.uid));
      if (snap.exists()) {
        const data = snap.data() as Partial<UserRoleProfile>;
        if (
          data.role === "building_head" ||
          data.role === "president" ||
          data.role === "tech_coordinator"
        ) {
          profile = {
            role: data.role,
            assignedBuildingId: data.assignedBuildingId,
            displayName: data.displayName,
          };
        }
      }
    } catch {
      // في حال عدم وجود مستند users/{uid} بعد، نكمل بالاعتماد على الدور المختار
    }

    if (!profile) {
      if (fallbackAccountId === "tech_coordinator") {
        profile = { role: "tech_coordinator" };
      } else if (fallbackAccountId === "president") {
        profile = { role: "president" };
      } else {
        const num = Number(fallbackAccountId.replace("building_", "")) as BuildingId;
        profile = { role: "building_head", assignedBuildingId: num };
      }
    }

    return {
      ok: true,
      uid: cred.user.uid,
      email: cred.user.email || cleanEmail,
      profile,
    };
  } catch (err) {
    const code =
      typeof err === "object" && err !== null && "code" in err
        ? String((err as { code?: unknown }).code)
        : "";
    if (
      code === "auth/invalid-credential" ||
      code === "auth/wrong-password" ||
      code === "auth/user-not-found"
    ) {
      return { ok: false, error: "بيانات الدخول غير صحيحة." };
    }
    if (code === "auth/too-many-requests") {
      return { ok: false, error: "تم تجاوز عدد المحاولات المسموح به. حاول لاحقاً." };
    }
    if (code === "auth/network-request-failed") {
      return { ok: false, error: "تعذر الاتصال بالشبكة. تحقق من الإنترنت." };
    }
    return {
      ok: false,
      error: err instanceof Error ? err.message : "تعذر تسجيل الدخول.",
    };
  }
}

export async function requestInternalPasswordReset(email: string): Promise<void> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail) {
    throw new Error("يرجى إدخال البريد الإلكتروني أولاً.");
  }

  const db = getSyncDb();
  await addDoc(collection(db, "passwordResetRequests"), {
    email: cleanEmail,
    status: "pending",
    projectId: "citeaadl-200",
    requestedAt: serverTimestamp(),
  });
}

export async function pushBuildingToFirestore(
  buildingId: BuildingId,
  building: BuildingData,
  updatedByUid?: string
): Promise<void> {
  const db = getSyncDb();
  const safeBaseOpeningBalance = Number.isFinite(Number(building.baseOpeningBalance))
    ? Number(building.baseOpeningBalance)
    : 0;

  await setDoc(
    doc(db, "buildings", String(buildingId)),
    {
      ...building,
      baseOpeningBalance: safeBaseOpeningBalance,
      updatedByUid: updatedByUid || null,
      remoteUpdatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}

export function subscribeAllBuildingsRealtime(
  buildingIds: readonly BuildingId[],
  onRemoteBuilding: (buildingId: BuildingId, remoteData: Partial<BuildingData>) => void
): Unsubscribe {
  const db = getSyncDb();
  const unsubs = buildingIds.map((id) =>
    onSnapshot(doc(db, "buildings", String(id)), (snap) => {
      if (!snap.exists()) return;
      if (snap.metadata.hasPendingWrites) return;
      const raw = snap.data() as Partial<BuildingData> & {
        remoteUpdatedAt?: unknown;
        openingBalance?: unknown;
      };
      const { remoteUpdatedAt: _ignored, openingBalance: _legacyOpening, ...clean } = raw;

      const parsedBase = Number(raw.baseOpeningBalance);
      const parsedLegacy = Number(raw.openingBalance);
      if (Number.isFinite(parsedBase)) {
        clean.baseOpeningBalance = parsedBase;
      } else if (Number.isFinite(parsedLegacy)) {
        clean.baseOpeningBalance = parsedLegacy;
      } else {
        delete clean.baseOpeningBalance;
      }

      onRemoteBuilding(id, clean);
    })
  );

  return () => {
    for (const u of unsubs) {
      u();
    }
  };
}
