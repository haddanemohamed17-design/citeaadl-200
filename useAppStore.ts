import { useCallback, useEffect, useRef, useState } from "react";
import {
  AccountId,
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
  RoleAccountsMap,
  RolePermissions,
  UserRole,
} from "./types";
import {
  decodeDeviceToken,
  encodeDeviceToken,
  generateSalt,
  getIterations,
  hashPassword,
  verifyPassword,
} from "./crypto";
import {
  BUILDING_IDS,
  buildPaymentAllocation,
  generateReceiptNumber,
} from "./finance";
import { isValidYearMonth } from "./months";
import { pushBuildingToFirestore } from "./firebaseSync";

const DB_STORAGE_KEY = "sandouk_aadl_db_v1";
const AUTH_STORAGE_KEY = "sandouk_aadl_auth_v1";
const ROLES_STORAGE_KEY = "sandouk_aadl_roles_v1";
const REMEMBER_KEY = "sandouk_aadl_remember_v1";
const SESSION_ACTIVE_KEY = "sandouk_aadl_session_active_v1";
const ACTIVE_ACCOUNT_KEY = "sandouk_aadl_active_account_v1";

export const ACCOUNT_IDS: AccountId[] = [
  "tech_coordinator",
  "building_1",
  "building_2",
  "building_3",
  "building_4",
  "building_5",
  "president",
];

export interface AccountMeta {
  id: AccountId;
  role: UserRole;
  assignedBuildingId?: BuildingId;
  defaultUsername: string;
  labelAr: string;
  labelFr: string;
  labelEn: string;
}

export const ACCOUNT_META: Record<AccountId, AccountMeta> = {
  tech_coordinator: {
    id: "tech_coordinator",
    role: "tech_coordinator",
    defaultUsername: "haddanemohamed17@gmail.com",
    labelAr: "المنسق التقني (مراقبة وصيانة)",
    labelFr: "Coordinateur technique",
    labelEn: "Tech Coordinator",
  },
  building_1: {
    id: "building_1",
    role: "building_head",
    assignedBuildingId: 1,
    defaultUsername: "haddane150@gmail.com",
    labelAr: "رئيس العمارة 1",
    labelFr: "Chef d'immeuble 1",
    labelEn: "Building Head 1",
  },
  building_2: {
    id: "building_2",
    role: "building_head",
    assignedBuildingId: 2,
    defaultUsername: "ramouldaoud6@gmail.com",
    labelAr: "رئيس العمارة 2",
    labelFr: "Chef d'immeuble 2",
    labelEn: "Building Head 2",
  },
  building_3: {
    id: "building_3",
    role: "building_head",
    assignedBuildingId: 3,
    defaultUsername: "samirceta@gmail.com",
    labelAr: "رئيس العمارة 3",
    labelFr: "Chef d'immeuble 3",
    labelEn: "Building Head 3",
  },
  building_4: {
    id: "building_4",
    role: "building_head",
    assignedBuildingId: 4,
    defaultUsername: "mebrekali09@gmail.com",
    labelAr: "رئيس العمارة 4",
    labelFr: "Chef d'immeuble 4",
    labelEn: "Building Head 4",
  },
  building_5: {
    id: "building_5",
    role: "building_head",
    assignedBuildingId: 5,
    defaultUsername: "gestionnaireapc3814@gmail.com",
    labelAr: "رئيس العمارة 5",
    labelFr: "Chef d'immeuble 5",
    labelEn: "Building Head 5",
  },
  president: {
    id: "president",
    role: "president",
    defaultUsername: "kadermeddad036@gmail.com",
    labelAr: "رئيس الجمعية (قراءة فقط)",
    labelFr: "Président (Lecture seule)",
    labelEn: "President (Read-only)",
  },
};

export const EMAIL_RBAC_MAP: Record<
  string,
  { role: UserRole; accountId: AccountId; assignedBuildingId?: BuildingId; canEdit: boolean; label: string }
> = {
  "haddanemohamed17@gmail.com": {
    role: "tech_coordinator",
    accountId: "tech_coordinator",
    canEdit: true,
    label: "المنسق التقني (مراقبة وصيانة)",
  },
  "kadermeddad036@gmail.com": {
    role: "president",
    accountId: "president",
    canEdit: false,
    label: "رئيس الجمعية (قراءة فقط)",
  },
  "haddane150@gmail.com": {
    role: "building_head",
    accountId: "building_1",
    assignedBuildingId: 1,
    canEdit: true,
    label: "رئيس العمارة 1",
  },
  "ramouldaoud6@gmail.com": {
    role: "building_head",
    accountId: "building_2",
    assignedBuildingId: 2,
    canEdit: true,
    label: "رئيس العمارة 2",
  },
  "samirceta@gmail.com": {
    role: "building_head",
    accountId: "building_3",
    assignedBuildingId: 3,
    canEdit: true,
    label: "رئيس العمارة 3",
  },
  "mebrekali09@gmail.com": {
    role: "building_head",
    accountId: "building_4",
    assignedBuildingId: 4,
    canEdit: true,
    label: "رئيس العمارة 4",
  },
  "gestionnaireapc3814@gmail.com": {
    role: "building_head",
    accountId: "building_5",
    assignedBuildingId: 5,
    canEdit: true,
    label: "رئيس العمارة 5",
  },
};

export function getAllowedBuildingsForAccount(account: AuthAccount | null): BuildingId[] {
  if (!account) return [];
  const normalized = (account.username || "").trim().toLowerCase();
  const mapped = EMAIL_RBAC_MAP[normalized];
  if (mapped) {
    return mapped.role === "building_head" && mapped.assignedBuildingId
      ? [mapped.assignedBuildingId]
      : [...BUILDING_IDS];
  }
  if (account.role === "building_head") {
    return account.assignedBuildingId ? [account.assignedBuildingId] : [];
  }
  return [...BUILDING_IDS];
}

export function getRolePermissions(
  account: AuthAccount | null,
  selectedBuildingId: BuildingId
): RolePermissions {
  if (!account) {
    return {
      canViewAllBuildings: false,
      canEditResidents: false,
      canRecordPayments: false,
      canCancelReceipts: false,
      canEditExpenses: false,
      canEditSettings: false,
      canManageUsers: false,
      canRunMaintenance: false,
    };
  }

  const normalized = (account.username || "").trim().toLowerCase();
  const mapped = EMAIL_RBAC_MAP[normalized];

  if (mapped?.role === "president" || account.role === "president") {
    return {
      canViewAllBuildings: true,
      canEditResidents: false,
      canRecordPayments: false,
      canCancelReceipts: false,
      canEditExpenses: false,
      canEditSettings: false,
      canManageUsers: false,
      canRunMaintenance: false,
    };
  }

  if (mapped?.role === "tech_coordinator" || account.role === "tech_coordinator") {
    return {
      canViewAllBuildings: true,
      canEditResidents: true,
      canRecordPayments: true,
      canCancelReceipts: true,
      canEditExpenses: true,
      canEditSettings: true,
      canManageUsers: true,
      canRunMaintenance: true,
    };
  }

  const assignedId = mapped?.assignedBuildingId ?? account.assignedBuildingId;
  const isAssignedBuilding = assignedId === selectedBuildingId;
  return {
    canViewAllBuildings: false,
    canEditResidents: isAssignedBuilding,
    canRecordPayments: isAssignedBuilding,
    canCancelReceipts: isAssignedBuilding,
    canEditExpenses: isAssignedBuilding,
    canEditSettings: isAssignedBuilding,
    canManageUsers: false,
    canRunMaintenance: false,
  };
}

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

function normalizeBuildingData(
  id: BuildingId,
  src: (Partial<BuildingData> & { openingBalance?: number }) | null | undefined,
  fallback: BuildingData
): BuildingData {
  if (!src || typeof src !== "object") return fallback;
  const aptMap = new Map<number, Apartment>();
  for (const a of Array.isArray(src.apartments) ? src.apartments : []) {
    if (a && a.number >= 1 && a.number <= 40) aptMap.set(a.number, a);
  }
  const apartments = createEmptyApartments().map((def) => ({
    ...def,
    ...(aptMap.get(def.number) || {}),
  }));
  const rawOpening = Number.isFinite(src.baseOpeningBalance)
    ? Number(src.baseOpeningBalance)
    : Number.isFinite(src.openingBalance)
      ? Number(src.openingBalance)
      : fallback.baseOpeningBalance;

  return {
    id,
    name: src.name || fallback.name,
    baseOpeningBalance: rawOpening,
    apartments,
    monthConfigs:
      src.monthConfigs && typeof src.monthConfigs === "object"
        ? src.monthConfigs
        : fallback.monthConfigs,
    receipts: Array.isArray(src.receipts) ? src.receipts : fallback.receipts,
    expenses: Array.isArray(src.expenses) ? src.expenses : fallback.expenses,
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
    buildings[id] = normalizeBuildingData(id, raw.buildings?.[id], base.buildings[id]);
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

function createEmptyRoleAccounts(): RoleAccountsMap {
  return {
    tech_coordinator: null,
    building_1: null,
    building_2: null,
    building_3: null,
    building_4: null,
    building_5: null,
    president: null,
  };
}

function normalizeAccount(raw: Partial<AuthAccount>, fallbackId: AccountId): AuthAccount {
  const meta = ACCOUNT_META[fallbackId];
  return {
    id: fallbackId,
    role: raw.role || meta.role,
    assignedBuildingId: raw.assignedBuildingId ?? meta.assignedBuildingId,
    username: (raw.username || meta.defaultUsername).trim().toLowerCase(),
    passwordHash: raw.passwordHash || "",
    salt: raw.salt || "",
    iterations: raw.iterations || 100000,
    displayName: raw.displayName || meta.labelAr,
    updatedAt: raw.updatedAt || new Date().toISOString(),
  };
}

function loadRoleAccounts(): RoleAccountsMap {
  const base = createEmptyRoleAccounts();
  try {
    const rawRoles = localStorage.getItem(ROLES_STORAGE_KEY);
    if (rawRoles) {
      const parsed = JSON.parse(rawRoles) as Partial<Record<AccountId, Partial<AuthAccount> | null>>;
      for (const id of ACCOUNT_IDS) {
        const entry = parsed[id];
        if (entry && entry.passwordHash) {
          base[id] = normalizeAccount(entry, id);
        }
      }
      return base;
    }

    const legacyRaw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw) as Partial<AuthAccount>;
      if (legacy?.passwordHash) {
        base.tech_coordinator = normalizeAccount(legacy, "tech_coordinator");
      }
    }
  } catch {
    // Ignore storage parse errors
  }
  return base;
}

function loadActiveAccountId(accounts: RoleAccountsMap): AccountId {
  try {
    const saved = localStorage.getItem(ACTIVE_ACCOUNT_KEY) as AccountId | null;
    if (saved && ACCOUNT_IDS.includes(saved)) return saved;
  } catch {
    // Ignore storage errors
  }
  if (accounts.tech_coordinator) return "tech_coordinator";
  const firstExisting = ACCOUNT_IDS.find((id) => Boolean(accounts[id]));
  return firstExisting || "tech_coordinator";
}

function loadRemembered(): RememberedCredentials | null {
  try {
    const raw = localStorage.getItem(REMEMBER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<RememberedCredentials>;
    if (!parsed.enabled || !parsed.token) return null;
    return {
      enabled: true,
      accountId:
        parsed.accountId && ACCOUNT_IDS.includes(parsed.accountId)
          ? parsed.accountId
          : "tech_coordinator",
      username: parsed.username || "",
      token: parsed.token,
    };
  } catch {
    return null;
  }
}

function loadDb(): AppDatabase {
  try {
    const raw = localStorage.getItem(DB_STORAGE_KEY);
    return raw ? normalizeLoadedDb(JSON.parse(raw)) : createDefaultDatabase();
  } catch {
    return createDefaultDatabase();
  }
}

export function getBuildingDisplayName(id: BuildingId, lang: Lang): string {
  if (lang === "fr") return `Immeuble ${id}`;
  if (lang === "en") return `Building ${id}`;
  return `العمارة ${id}`;
}

export function useAppStore() {
  const [db, setDb] = useState<AppDatabase>(() => loadDb());
  const [roleAccounts, setRoleAccounts] = useState<RoleAccountsMap>(() => loadRoleAccounts());
  const [selectedAccountId, setSelectedAccountId] = useState<AccountId>(() =>
    loadActiveAccountId(loadRoleAccounts())
  );
  const [remembered, setRemembered] = useState<RememberedCredentials | null>(() => loadRemembered());
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(SESSION_ACTIVE_KEY) === "1";
    } catch {
      return false;
    }
  });
  const [queueCount, setQueueCount] = useState<number>(() => window.CloudSync?.getQueueCount() || 0);

  const firebaseUidRef = useRef<string | undefined>(undefined);
  const isApplyingRemoteRef = useRef<boolean>(false);

  const authAccount: AuthAccount | null = roleAccounts[selectedAccountId] || null;
  const permissions = getRolePermissions(authAccount, db.selectedBuildingId);

  useEffect(() => {
    try {
      localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(db));
    } catch {
      // Ignore quota errors
    }
  }, [db]);

  useEffect(() => {
    try {
      localStorage.setItem(ROLES_STORAGE_KEY, JSON.stringify(roleAccounts));
      if (roleAccounts.tech_coordinator) {
        localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(roleAccounts.tech_coordinator));
      }
    } catch {
      // Ignore quota errors
    }
  }, [roleAccounts]);

  useEffect(() => {
    document.documentElement.lang = db.lang;
    document.documentElement.dir = db.lang === "ar" ? "rtl" : "ltr";
  }, [db.lang]);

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

  const syncBuildingNow = useCallback(
    (buildingId: BuildingId, building: BuildingData) => {
      if (isApplyingRemoteRef.current) return;
      const allowed = getAllowedBuildingsForAccount(authAccount);
      if (!allowed.includes(buildingId)) return;
      pushBuildingToFirestore(buildingId, building, firebaseUidRef.current)
        .then(() => {
          setDb((prev) => ({ ...prev, lastCloudSyncAt: new Date().toISOString() }));
        })
        .catch(() => {
          // Keep local data; offline/retry sync will recover
        });
    },
    [authAccount]
  );

  const setFirebaseSession = useCallback(
    (payload: {
      uid: string;
      email: string;
      accountId: AccountId;
      role: UserRole;
      assignedBuildingId?: BuildingId;
      displayName?: string;
      remember: boolean;
    }) => {
      const normalizedEmail = payload.email.trim().toLowerCase();
      const mapped = EMAIL_RBAC_MAP[normalizedEmail];

      firebaseUidRef.current = payload.uid;
      const resolvedRole: UserRole = mapped ? mapped.role : payload.role;
      const resolvedBuildingId: BuildingId | undefined =
        mapped?.role === "building_head"
          ? mapped.assignedBuildingId
          : resolvedRole === "building_head"
            ? payload.assignedBuildingId
            : undefined;

      const resolvedAccountId: AccountId =
        mapped?.accountId ||
        (resolvedRole === "building_head" && resolvedBuildingId
          ? (`building_${resolvedBuildingId}` as AccountId)
          : resolvedRole === "president"
            ? "president"
            : resolvedRole === "tech_coordinator"
              ? "tech_coordinator"
              : payload.accountId);

      const meta = ACCOUNT_META[resolvedAccountId];
      const existing = roleAccounts[resolvedAccountId];
      const sessionAccount: AuthAccount = {
        id: resolvedAccountId,
        role: resolvedRole,
        assignedBuildingId: resolvedBuildingId ?? meta.assignedBuildingId,
        username: normalizedEmail,
        passwordHash: existing?.passwordHash || "firebase-auth",
        salt: existing?.salt || "",
        iterations: existing?.iterations || 100000,
        displayName: mapped?.label || payload.displayName || existing?.displayName || meta.labelAr,
        updatedAt: new Date().toISOString(),
      };

      setRoleAccounts((prev) => ({ ...prev, [resolvedAccountId]: sessionAccount }));
      setSelectedAccountId(resolvedAccountId);
      try {
        localStorage.setItem(ACTIVE_ACCOUNT_KEY, resolvedAccountId);
      } catch {
        // Ignore storage errors
      }

      if (payload.remember && existing?.passwordHash && existing.passwordHash !== "firebase-auth") {
        const token = encodeDeviceToken(normalizedEmail);
        if (token) {
          const rec: RememberedCredentials = {
            enabled: true,
            accountId: resolvedAccountId,
            username: normalizedEmail,
            token,
          };
          localStorage.setItem(REMEMBER_KEY, JSON.stringify(rec));
          setRemembered(rec);
        }
      }

      if (resolvedRole === "building_head" && resolvedBuildingId) {
        setDb((prev) => ({ ...prev, selectedBuildingId: resolvedBuildingId }));
      }

      sessionStorage.setItem(SESSION_ACTIVE_KEY, "1");
      setIsAuthenticated(true);
    },
    [roleAccounts]
  );

  const applyRemoteBuildingSnapshot = useCallback(
    (buildingId: BuildingId, remoteData: Partial<BuildingData>) => {
      const allowed = getAllowedBuildingsForAccount(authAccount);
      if (!allowed.includes(buildingId)) return;

      isApplyingRemoteRef.current = true;
      setDb((prev) => {
        const current = prev.buildings[buildingId];
        const mergedRemote: Partial<BuildingData> & { openingBalance?: number } = {
          ...remoteData,
          baseOpeningBalance:
            remoteData.baseOpeningBalance !== undefined
              ? remoteData.baseOpeningBalance
              : (remoteData as { openingBalance?: number }).openingBalance !== undefined
                ? (remoteData as { openingBalance?: number }).openingBalance
                : current.baseOpeningBalance,
        };
        const normalized = normalizeBuildingData(buildingId, mergedRemote, current);
        return {
          ...prev,
          lastCloudSyncAt: new Date().toISOString(),
          buildings: {
            ...prev.buildings,
            [buildingId]: normalized,
          },
        };
      });
      window.setTimeout(() => {
        isApplyingRemoteRef.current = false;
      }, 0);
    },
    [authAccount]
  );

  const selectAccount = useCallback((accountId: AccountId) => {
    setSelectedAccountId(accountId);
    try {
      localStorage.setItem(ACTIVE_ACCOUNT_KEY, accountId);
    } catch {
      // Ignore storage errors
    }
    const meta = ACCOUNT_META[accountId];
    if (meta.assignedBuildingId) {
      setDb((prev) => ({ ...prev, selectedBuildingId: meta.assignedBuildingId! }));
    }
  }, []);

  const setupRoleAccount = useCallback(
    async (
      accountId: AccountId,
      username: string,
      password: string,
      displayName: string,
      remember: boolean
    ) => {
      const meta = ACCOUNT_META[accountId];
      const cleanUser = (username.trim() || meta.defaultUsername).toLowerCase();
      const salt = generateSalt();
      const iterations = getIterations();
      const passwordHash = await hashPassword(password, salt, iterations);

      const account: AuthAccount = {
        id: accountId,
        role: meta.role,
        assignedBuildingId: meta.assignedBuildingId,
        username: cleanUser,
        passwordHash,
        salt,
        iterations,
        displayName: displayName.trim() || meta.labelAr,
        updatedAt: new Date().toISOString(),
      };

      setRoleAccounts((prev) => ({ ...prev, [accountId]: account }));
      setSelectedAccountId(accountId);
      try {
        localStorage.setItem(ACTIVE_ACCOUNT_KEY, accountId);
      } catch {
        // Ignore storage errors
      }

      if (remember) {
        const rec: RememberedCredentials = {
          enabled: true,
          accountId,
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

      if (meta.assignedBuildingId) {
        setDb((prev) => ({ ...prev, selectedBuildingId: meta.assignedBuildingId! }));
      }

      sessionStorage.setItem(SESSION_ACTIVE_KEY, "1");
      setIsAuthenticated(true);
      return { ok: true };
    },
    []
  );

  const setupAccount = useCallback(
    async (username: string, password: string, displayName: string, remember: boolean) =>
      setupRoleAccount(selectedAccountId, username, password, displayName, remember),
    [selectedAccountId, setupRoleAccount]
  );

  const signIn = useCallback(
    async (usernameOrAccount: string, password: string, remember: boolean, accountId?: AccountId) => {
      const targetId = accountId || selectedAccountId;
      const targetAccount = roleAccounts[targetId];
      if (!targetAccount) return { ok: false, error: "NO_ACCOUNT" };

      const input = usernameOrAccount.trim().toLowerCase();
      const matchUser =
        !input ||
        input === targetAccount.username.toLowerCase() ||
        input === targetId.toLowerCase();
      if (!matchUser) return { ok: false, error: "INVALID" };

      const valid = await verifyPassword(
        password,
        targetAccount.passwordHash,
        targetAccount.salt,
        targetAccount.iterations
      );
      if (!valid) return { ok: false, error: "INVALID" };

      setSelectedAccountId(targetId);
      try {
        localStorage.setItem(ACTIVE_ACCOUNT_KEY, targetId);
      } catch {
        // Ignore storage errors
      }

      if (remember) {
        const rec: RememberedCredentials = {
          enabled: true,
          accountId: targetId,
          username: targetAccount.username,
          token: encodeDeviceToken(password),
        };
        localStorage.setItem(REMEMBER_KEY, JSON.stringify(rec));
        setRemembered(rec);
      } else {
        localStorage.removeItem(REMEMBER_KEY);
        setRemembered(null);
      }

      if (window.CloudSync?.isConfigured()) {
        await window.CloudSync.signIn(targetAccount.username, password).catch(() => null);
      }

      if (targetAccount.assignedBuildingId) {
        setDb((prev) => ({ ...prev, selectedBuildingId: targetAccount.assignedBuildingId! }));
      }

      sessionStorage.setItem(SESSION_ACTIVE_KEY, "1");
      setIsAuthenticated(true);
      return { ok: true };
    },
    [roleAccounts, selectedAccountId]
  );

  const changePassword = useCallback(
    async (currentPwd: string, newPwd: string, accountId?: AccountId) => {
      const targetId = accountId || selectedAccountId;
      const targetAccount = roleAccounts[targetId];
      if (!targetAccount) return { ok: false, error: "NO_ACCOUNT" };

      const valid = await verifyPassword(
        currentPwd,
        targetAccount.passwordHash,
        targetAccount.salt,
        targetAccount.iterations
      );
      if (!valid) return { ok: false, error: "INVALID" };

      const salt = generateSalt();
      const iterations = getIterations();
      const passwordHash = await hashPassword(newPwd, salt, iterations);
      const updated: AuthAccount = {
        ...targetAccount,
        passwordHash,
        salt,
        iterations,
        updatedAt: new Date().toISOString(),
      };

      setRoleAccounts((prev) => ({ ...prev, [targetId]: updated }));

      if (remembered?.enabled && remembered.accountId === targetId) {
        const rec: RememberedCredentials = {
          enabled: true,
          accountId: targetId,
          username: targetAccount.username,
          token: encodeDeviceToken(newPwd),
        };
        localStorage.setItem(REMEMBER_KEY, JSON.stringify(rec));
        setRemembered(rec);
      }

      if (window.CloudSync?.isConfigured() && targetId === "tech_coordinator") {
        await window.CloudSync.changePassword(newPwd).catch(() => null);
      }
      return { ok: true };
    },
    [roleAccounts, remembered, selectedAccountId]
  );

  const signOut = useCallback(() => {
    firebaseUidRef.current = undefined;
    sessionStorage.removeItem(SESSION_ACTIVE_KEY);
    setIsAuthenticated(false);
    window.CloudSync?.signOut();
  }, []);

  const getRememberedPlainForPrefill = useCallback(
    (accountId?: AccountId) => {
      const targetId = accountId || selectedAccountId;
      const meta = ACCOUNT_META[targetId];
      const fallbackUser = roleAccounts[targetId]?.username || meta.defaultUsername;
      if (!remembered?.enabled || remembered.accountId !== targetId) {
        return { username: fallbackUser, password: "" };
      }
      return {
        username: remembered.username || fallbackUser,
        password: decodeDeviceToken(remembered.token),
      };
    },
    [remembered, roleAccounts, selectedAccountId]
  );

  const setLang = useCallback((lang: Lang) => {
    setDb((prev) => ({ ...prev, lang }));
  }, []);

  const selectBuilding = useCallback(
    (buildingId: BuildingId) => {
      const allowed = getAllowedBuildingsForAccount(authAccount);
      if (allowed.length > 0 && !allowed.includes(buildingId)) {
        return;
      }
      setDb((prev) => ({ ...prev, selectedBuildingId: buildingId }));
    },
    [authAccount]
  );

  const updateSettings = useCallback(
    (patch: Partial<GlobalSettings>) => {
      if (!permissions.canEditSettings) return;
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
    [permissions.canEditSettings, pushToCloud]
  );

  const updateBuildingMonthConfig = useCallback(
    (
      buildingId: BuildingId,
      month: string,
      monthlyFee: number,
      openingBalanceOverride?: number | null,
      baseOpeningBalance?: number
    ) => {
      const allowed = getAllowedBuildingsForAccount(authAccount);
      if (!allowed.includes(buildingId)) return;
      const perms = getRolePermissions(authAccount, buildingId);
      if (!perms.canEditSettings) return;

      setDb((prev) => {
        const b = prev.buildings[buildingId];
        const nextMonthCfg = {
          month,
          monthlyFee,
          openingBalanceOverride:
            openingBalanceOverride === undefined
              ? b.monthConfigs[month]?.openingBalanceOverride
              : openingBalanceOverride,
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
        syncBuildingNow(buildingId, updatedBuilding);
        return {
          ...prev,
          buildings: {
            ...prev.buildings,
            [buildingId]: updatedBuilding,
          },
        };
      });
    },
    [authAccount, pushToCloud, syncBuildingNow]
  );

  const updateBuildingOpeningBalance = useCallback(
    (buildingId: BuildingId, openingBalance: number) => {
      const allowed = getAllowedBuildingsForAccount(authAccount);
      if (!allowed.includes(buildingId)) return;
      const perms = getRolePermissions(authAccount, buildingId);
      if (!perms.canEditSettings) return;

      const cleanVal = Number.isFinite(Number(openingBalance)) ? Number(openingBalance) : 0;

      setDb((prev) => {
        const b = prev.buildings[buildingId];
        if (!b) return prev;

        const updatedBuilding: BuildingData = {
          ...b,
          baseOpeningBalance: cleanVal,
        };

        try {
          const nextDb: AppDatabase = {
            ...prev,
            buildings: {
              ...prev.buildings,
              [buildingId]: updatedBuilding,
            },
          };
          localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(nextDb));
        } catch {
          // Ignore quota errors
        }

        if (window.CloudSync) {
          const p = window.CloudSync.getPaths();
          pushToCloud(p.buildingMeta(buildingId), {
            id: buildingId,
            baseOpeningBalance: cleanVal,
          });
        }
        syncBuildingNow(buildingId, updatedBuilding);

        return {
          ...prev,
          buildings: {
            ...prev.buildings,
            [buildingId]: updatedBuilding,
          },
        };
      });
    },
    [authAccount, pushToCloud, syncBuildingNow]
  );

  const resetBuildingTrialFinances = useCallback(
    async (buildingId: BuildingId) => {
      const allowed = getAllowedBuildingsForAccount(authAccount);
      if (!allowed.includes(buildingId)) return { ok: false };
      const perms = getRolePermissions(authAccount, buildingId);
      if (!perms.canRunMaintenance && !perms.canEditSettings) return { ok: false };

      let clearedBuilding: BuildingData | null = null;
      setDb((prev) => {
        const b = prev.buildings[buildingId];
        if (!b) return prev;
        clearedBuilding = {
          ...b,
          baseOpeningBalance: 0,
          monthConfigs: {},
          receipts: [],
          expenses: [],
        };
        return {
          ...prev,
          buildings: {
            ...prev.buildings,
            [buildingId]: clearedBuilding,
          },
        };
      });

      if (clearedBuilding) {
        await pushBuildingToFirestore(buildingId, clearedBuilding, firebaseUidRef.current);
      }
      return { ok: true };
    },
    [authAccount]
  );

  const updateApartmentForBuilding = useCallback(
    (buildingId: BuildingId, aptNumber: number, patch: Partial<Apartment>) => {
      const allowed = getAllowedBuildingsForAccount(authAccount);
      if (!allowed.includes(buildingId)) return;
      const perms = getRolePermissions(authAccount, buildingId);
      if (!perms.canEditResidents) return;

      setDb((prev) => {
        const b = prev.buildings[buildingId];
        const apartments = b.apartments.map((a) => (a.number === aptNumber ? { ...a, ...patch } : a));
        const updatedBuilding: BuildingData = { ...b, apartments };
        if (window.CloudSync) {
          const p = window.CloudSync.getPaths();
          pushToCloud(p.residents(buildingId), { buildingId, apartments });
        }
        syncBuildingNow(buildingId, updatedBuilding);
        return {
          ...prev,
          buildings: {
            ...prev.buildings,
            [buildingId]: updatedBuilding,
          },
        };
      });
    },
    [authAccount, pushToCloud, syncBuildingNow]
  );

  const updateApartment = useCallback(
    (aptNumber: number, patch: Partial<Apartment>) => {
      updateApartmentForBuilding(db.selectedBuildingId, aptNumber, patch);
    },
    [db.selectedBuildingId, updateApartmentForBuilding]
  );

  const recordPayment = useCallback(
    (params: {
      buildingId?: BuildingId;
      apartmentNumber: number;
      fromMonth?: string;
      toMonth?: string;
      months?: string[];
      amount?: number;
      method?: "cash" | "baridimob" | "transfer";
      paymentMethod?: "cash" | "baridimob" | "transfer";
      note?: string;
    }) => {
      const targetBuildingId = params.buildingId ?? db.selectedBuildingId;
      const allowed = getAllowedBuildingsForAccount(authAccount);
      if (!allowed.includes(targetBuildingId)) {
        return { ok: false, error: "غير مسموح لك بتسجيل دفعات لهذه العمارة." };
      }
      const perms = getRolePermissions(authAccount, targetBuildingId);
      if (!perms.canRecordPayments) {
        return { ok: false, error: "هذا الحساب في وضع القراءة فقط." };
      }

      const building = db.buildings[targetBuildingId];
      const apt = building.apartments.find((a) => a.number === params.apartmentNumber);
      if (!apt) return { ok: false, error: "الشقة غير موجودة." };

      const refMonth = db.settings.activeMonth;
      const sortedMonths = params.months && params.months.length > 0 ? [...params.months].sort() : null;
      const fromM = params.fromMonth || (sortedMonths ? sortedMonths[0] : refMonth);
      const toM = params.toMonth || (sortedMonths ? sortedMonths[sortedMonths.length - 1] : refMonth);

      const allocation = buildPaymentAllocation(
        building,
        params.apartmentNumber,
        fromM,
        toM,
        refMonth,
        db.settings
      );
      if (allocation.items.length === 0) {
        return { ok: false, error: "لا توجد أشهر صالحة للدفع." };
      }

      const method = params.paymentMethod || params.method || "cash";
      const receiptNo = generateReceiptNumber(building, refMonth);
      const receipt: ReceiptRecord = {
        id: `rcp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        receiptNo,
        buildingId: targetBuildingId,
        apartmentNumber: params.apartmentNumber,
        residentName: apt.residentName,
        phone: apt.phone,
        recordedMonth: refMonth,
        fromMonth: allocation.items[0].month,
        toMonth: allocation.items[allocation.items.length - 1].month,
        monthlyRate: db.settings.defaultMonthlyFee,
        totalAmount: params.amount ?? allocation.totalAmount,
        items: allocation.items,
        paymentMethod: method,
        note: (params.note || "").trim(),
        createdAt: new Date().toISOString(),
        status: "active",
        createdBy: authAccount?.username || selectedAccountId,
      };

      setDb((prev) => {
        const cur = prev.buildings[targetBuildingId];
        const updatedBuilding: BuildingData = {
          ...cur,
          receipts: [receipt, ...cur.receipts],
        };
        syncBuildingNow(targetBuildingId, updatedBuilding);
        return {
          ...prev,
          buildings: {
            ...prev.buildings,
            [targetBuildingId]: updatedBuilding,
          },
        };
      });

      if (window.CloudSync) {
        const p = window.CloudSync.getPaths();
        pushToCloud(
          p.receipt(targetBuildingId, refMonth, receipt.id),
          receipt as unknown as Record<string, unknown>
        );
        pushToCloud(p.payment(targetBuildingId, refMonth, receipt.id), {
          receiptId: receipt.id,
          receiptNo: receipt.receiptNo,
          apartmentNumber: receipt.apartmentNumber,
          totalAmount: receipt.totalAmount,
          items: receipt.items,
          status: receipt.status,
          createdAt: receipt.createdAt,
        });
      }

      return { ok: true, receipt };
    },
    [db, authAccount, selectedAccountId, pushToCloud, syncBuildingNow]
  );

  const cancelReceipt = useCallback(
    (buildingId: BuildingId, receiptId: string, reason: string) => {
      const allowed = getAllowedBuildingsForAccount(authAccount);
      if (!allowed.includes(buildingId)) return;
      const perms = getRolePermissions(authAccount, buildingId);
      if (!perms.canCancelReceipts) return;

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
        const updatedBuilding: BuildingData = { ...b, receipts };
        if (updatedReceipt && window.CloudSync) {
          const r: ReceiptRecord = updatedReceipt;
          const p = window.CloudSync.getPaths();
          pushToCloud(
            p.receipt(buildingId, r.recordedMonth, r.id),
            r as unknown as Record<string, unknown>
          );
          pushToCloud(p.payment(buildingId, r.recordedMonth, r.id), {
            receiptId: r.id,
            status: "cancelled",
            cancelledAt: r.cancelledAt,
          });
        }
        syncBuildingNow(buildingId, updatedBuilding);
        return {
          ...prev,
          buildings: {
            ...prev.buildings,
            [buildingId]: updatedBuilding,
          },
        };
      });
    },
    [authAccount, pushToCloud, syncBuildingNow]
  );

  const addExpense = useCallback(
    (params: {
      buildingId?: BuildingId;
      month: string;
      date: string;
      category: ExpenseRecord["category"];
      description: string;
      amount: number;
      beneficiary: string;
    }) => {
      const targetBuildingId = params.buildingId ?? db.selectedBuildingId;
      const allowed = getAllowedBuildingsForAccount(authAccount);
      if (!allowed.includes(targetBuildingId)) {
        return { ok: false, error: "غير مسموح لك بإضافة مصاريف لهذه العمارة." };
      }
      const perms = getRolePermissions(authAccount, targetBuildingId);
      if (!perms.canEditExpenses) {
        return { ok: false, error: "هذا الحساب في وضع القراءة فقط." };
      }

      const expense: ExpenseRecord = {
        id: `exp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        buildingId: targetBuildingId,
        month: params.month,
        date: params.date,
        category: params.category,
        description: params.description.trim(),
        amount: Math.max(0, Math.round(params.amount)),
        beneficiary: params.beneficiary.trim(),
        status: "active",
        createdAt: new Date().toISOString(),
        createdBy: authAccount?.username || selectedAccountId,
      };

      setDb((prev) => {
        const b = prev.buildings[targetBuildingId];
        const updatedBuilding: BuildingData = {
          ...b,
          expenses: [expense, ...b.expenses],
        };
        syncBuildingNow(targetBuildingId, updatedBuilding);
        return {
          ...prev,
          buildings: {
            ...prev.buildings,
            [targetBuildingId]: updatedBuilding,
          },
        };
      });

      if (window.CloudSync) {
        const p = window.CloudSync.getPaths();
        pushToCloud(
          p.expense(targetBuildingId, params.month, expense.id),
          expense as unknown as Record<string, unknown>
        );
      }
      return { ok: true, expense };
    },
    [db.selectedBuildingId, authAccount, selectedAccountId, pushToCloud, syncBuildingNow]
  );

  const cancelExpense = useCallback(
    (expenseId: string, _reason?: string, buildingId?: BuildingId) => {
      const targetBuildingId = buildingId ?? db.selectedBuildingId;
      const allowed = getAllowedBuildingsForAccount(authAccount);
      if (!allowed.includes(targetBuildingId)) return;
      const perms = getRolePermissions(authAccount, targetBuildingId);
      if (!perms.canEditExpenses) return;

      setDb((prev) => {
        const b = prev.buildings[targetBuildingId];
        let updatedExp: ExpenseRecord | null = null;
        const expenses = b.expenses.map((e) => {
          if (e.id !== expenseId) return e;
          updatedExp = { ...e, status: "cancelled" };
          return updatedExp;
        });
        const updatedBuilding: BuildingData = { ...b, expenses };
        if (updatedExp && window.CloudSync) {
          const e: ExpenseRecord = updatedExp;
          const p = window.CloudSync.getPaths();
          pushToCloud(p.expense(targetBuildingId, e.month, e.id), e as unknown as Record<string, unknown>);
        }
        syncBuildingNow(targetBuildingId, updatedBuilding);
        return {
          ...prev,
          buildings: {
            ...prev.buildings,
            [targetBuildingId]: updatedBuilding,
          },
        };
      });
    },
    [db.selectedBuildingId, authAccount, pushToCloud, syncBuildingNow]
  );

  const exportBackupJson = useCallback(() => {
    const stamped: AppDatabase = { ...db, lastBackupAt: new Date().toISOString() };
    setDb(stamped);
    return JSON.stringify(stamped, null, 2);
  }, [db]);

  const importBackupJson = useCallback(
    (jsonText: string) => {
      if (!permissions.canRunMaintenance) return { ok: false };
      try {
        const parsed = JSON.parse(jsonText);
        if (!parsed || typeof parsed !== "object" || !parsed.buildings) {
          return { ok: false };
        }
        const normalized = normalizeLoadedDb(parsed as Partial<AppDatabase>);
        setDb(normalized);
        const allowed = getAllowedBuildingsForAccount(authAccount);
        for (const id of allowed) {
          syncBuildingNow(id, normalized.buildings[id]);
        }
        return { ok: true };
      } catch {
        return { ok: false };
      }
    },
    [permissions.canRunMaintenance, authAccount, syncBuildingNow]
  );

  const triggerCloudSync = useCallback(async () => {
    const allowed = getAllowedBuildingsForAccount(authAccount);
    let pushed = 0;
    for (const id of allowed) {
      try {
        await pushBuildingToFirestore(id, db.buildings[id], firebaseUidRef.current);
        pushed += 1;
      } catch {
        // Continue syncing remaining buildings
      }
    }

    if (window.CloudSync) {
      const snapRes = await window.CloudSync.syncSnapshot(db).catch(() => ({
        ok: false,
        queued: true,
      }));
      const flushRes = await window.CloudSync.flushQueue().catch(() => ({
        synced: pushed,
        remaining: queueCount,
      }));
      setQueueCount(flushRes.remaining);
      if (pushed > 0 || snapRes.ok) {
        setDb((prev) => ({ ...prev, lastCloudSyncAt: new Date().toISOString() }));
      }
      return {
        ok: pushed > 0 || Boolean(snapRes.ok),
        queued: Boolean(snapRes.queued),
        ...flushRes,
      };
    }

    if (pushed > 0) {
      setDb((prev) => ({ ...prev, lastCloudSyncAt: new Date().toISOString() }));
    }
    return { ok: pushed > 0, queued: pushed === 0, synced: pushed, remaining: 0 };
  }, [authAccount, db, queueCount]);

  return {
    db,
    roleAccounts,
    selectedAccountId,
    authAccount,
    permissions,
    remembered,
    isAuthenticated,
    queueCount,
    selectAccount,
    setupRoleAccount,
    setupAccount,
    signIn,
    changePassword,
    signOut,
    getRememberedPlainForPrefill,
    setLang,
    selectBuilding,
    updateSettings,
    updateBuildingMonthConfig,
    updateBuildingOpeningBalance,
    resetBuildingTrialFinances,
    updateApartment,
    updateApartmentForBuilding,
    recordPayment,
    cancelReceipt,
    addExpense,
    cancelExpense,
    exportBackupJson,
    importBackupJson,
    triggerCloudSync,
    setFirebaseSession,
    applyRemoteBuildingSnapshot,
  };
}
