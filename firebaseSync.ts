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

const EMAIL_TO_PROFILE: Record<
  string,
  {
    role: "building_head" | "president" | "tech_coordinator";
    assignedBuildingId?: BuildingId;
    displayName: string;
  }
> = {
  "haddanemohamed17@gmail.com": {
    role: "tech_coordinator",
    displayName: "المنسق التقني (مراقبة وصيانة)",
  },
  "kadermeddad036@gmail.com": {
    role: "president",
    displayName: "رئيس الجمعية (قراءة فقط)",
  },
  "haddane150@gmail.com": {
    role: "building_head",
    assignedBuildingId: 1,
    displayName: "رئيس العمارة 1",
  },
  "ramouldaoud6@gmail.com": {
    role: "building_head",
    assignedBuildingId: 2,
    displayName: "رئيس العمارة 2",
  },
  "samirceta@gmail.com": {
    role: "building_head",
    assignedBuildingId: 3,
    displayName: "رئيس العمارة 3",
  },
  "mebrekali09@gmail.com": {
    role: "building_head",
    assignedBuildingId: 4,
    displayName: "رئيس العمارة 4",
  },
  "gestionnaireapc3814@gmail.com": {
    role: "building_head",
    assignedBuildingId: 5,
    displayName: "رئيس العمارة 5",
  },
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

  const mappedByEmail = EMAIL_TO_PROFILE[cleanEmail];
  if (!mappedByEmail) {
    return { ok: false, error: "هذا البريد الإلكتروني غير مصرّح له بالوصول إلى التطبيق." };
  }

  try {
    const auth = getSyncAuth();
    const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
    const db = getSyncDb();

    let profile: UserRoleProfile = {
      role: mappedByEmail.role,
      assignedBuildingId: mappedByEmail.assignedBuildingId,
      displayName: mappedByEmail.displayName,
    };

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
            assignedBuildingId: data.assignedBuildingId ?? mappedByEmail.assignedBuildingId,
            displayName: data.displayName || mappedByEmail.displayName,
          };
        }
      }
    } catch {
      // نعتمد على الخريطة الصارمة للبريد الإلكتروني في حال غياب مستند users/{uid}
    }

    if (fallbackAccountId === "president" && profile.role !== "president") {
      return { ok: false, error: "هذا الحساب ليس حساب رئيس الجمعية." };
    }
    if (fallbackAccountId.startsWith("building_")) {
      const expectedNum = Number(fallbackAccountId.replace("building_", "")) as BuildingId;
      if (profile.role === "building_head" && profile.assignedBuildingId !== expectedNum) {
        return {
          ok: false,
          error: `هذا الحساب مخصص للعمارة ${profile.assignedBuildingId} وليس العمارة ${expectedNum}.`,
        };
      }
    }

    return {
      ok: true,
      uid: cred.user.uid,
      email: (cred.user.email || cleanEmail).toLowerCase(),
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
