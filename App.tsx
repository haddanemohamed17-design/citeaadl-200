import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Building2,
  FileBarChart2,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  Receipt,
  Settings,
  Users,
  Wallet,
  WifiOff,
  X,
} from "lucide-react";
import { ArrearsView } from "./ArrearsView";
import { BuildingsDashboard } from "./BuildingsDashboard";
import { ChangePasswordModal } from "./ChangePasswordModal";
import { ExpensesView } from "./ExpensesView";
import { LoginScreen } from "./LoginScreen";
import { PrintDocument, PrintPayload } from "./PrintDocument";
import { PWAInstallButton } from "./PWAInstallButton";
import { ReceiptsView } from "./ReceiptsView";
import { ReceiptWhatsAppModal } from "./ReceiptWhatsAppModal";
import { ResidentsView } from "./ResidentsView";
import { SettingsView } from "./SettingsView";
import { StatementsView } from "./StatementsView";
import { useOnlineStatus } from "./usePWAInstall";
import { TRANSLATIONS } from "./i18n";
import { ACCOUNT_META, getBuildingDisplayName, useAppStore } from "./useAppStore";
import {
  AccountId,
  ApartmentRecord,
  BuildingData,
  BuildingId,
  Lang,
  NavTab,
  PeriodKind,
  ReceiptRecord,
} from "./types";
import {
  BUILDING_IDS,
  computeBuildingArrears,
  computeBuildingMonthSummary,
  computePeriodReport,
  computeTotalsSummary,
} from "./finance";
import {
  requestInternalPasswordReset,
  signInWithFirebaseRole,
  subscribeAllBuildingsRealtime,
} from "./firebaseSync";

type StoreWithSyncHelpers = ReturnType<typeof useAppStore> & {
  setFirebaseSession?: (payload: {
    uid: string;
    email: string;
    accountId: AccountId;
    role: "building_head" | "president" | "tech_coordinator";
    assignedBuildingId?: BuildingId;
    displayName?: string;
    remember: boolean;
  }) => void;
  applyRemoteBuildingSnapshot?: (
    buildingId: BuildingId,
    remoteData: Partial<BuildingData>
  ) => void;
  updateBuildingOpeningBalance?: (buildingId: BuildingId, openingBalance: number) => void;
  updateApartmentForBuilding?: (
    buildingId: BuildingId,
    aptNumber: number,
    patch: Partial<ApartmentRecord>
  ) => void;
};

type StrictRole = "admin" | "president" | "chief";

interface StrictRbacEntry {
  role: StrictRole;
  allowedBuildings: BuildingId[];
  canEdit: boolean;
  label: string;
}

const STRICT_RBAC_BY_EMAIL: Record<string, StrictRbacEntry> = {
  "haddanemohamed17@gmail.com": {
    role: "admin",
    allowedBuildings: [1, 2, 3, 4, 5],
    canEdit: true,
    label: "المنسق التقني (مراقبة وصيانة)",
  },
  "kadermeddad036@gmail.com": {
    role: "president",
    allowedBuildings: [1, 2, 3, 4, 5],
    canEdit: false,
    label: "رئيس الجمعية (قراءة فقط)",
  },
  "haddane150@gmail.com": {
    role: "chief",
    allowedBuildings: [1],
    canEdit: true,
    label: "رئيس العمارة 1",
  },
  "ramouldaoud6@gmail.com": {
    role: "chief",
    allowedBuildings: [2],
    canEdit: true,
    label: "رئيس العمارة 2",
  },
  "samirceta@gmail.com": {
    role: "chief",
    allowedBuildings: [3],
    canEdit: true,
    label: "رئيس العمارة 3",
  },
  "mebrekali09@gmail.com": {
    role: "chief",
    allowedBuildings: [4],
    canEdit: true,
    label: "رئيس العمارة 4",
  },
  "gestionnaireapc3814@gmail.com": {
    role: "chief",
    allowedBuildings: [5],
    canEdit: true,
    label: "رئيس العمارة 5",
  },
};

function resolveStrictRbac(
  email: string | undefined,
  fallbackRole?: "building_head" | "president" | "tech_coordinator",
  fallbackBuildingId?: BuildingId
): StrictRbacEntry | null {
  const normalized = (email || "").trim().toLowerCase();
  if (normalized && STRICT_RBAC_BY_EMAIL[normalized]) {
    return STRICT_RBAC_BY_EMAIL[normalized];
  }

  if (fallbackRole === "tech_coordinator") {
    return {
      role: "admin",
      allowedBuildings: [1, 2, 3, 4, 5],
      canEdit: true,
      label: "المنسق التقني (مراقبة وصيانة)",
    };
  }
  if (fallbackRole === "president") {
    return {
      role: "president",
      allowedBuildings: [1, 2, 3, 4, 5],
      canEdit: false,
      label: "رئيس الجمعية (قراءة فقط)",
    };
  }
  if (fallbackRole === "building_head" && fallbackBuildingId) {
    return {
      role: "chief",
      allowedBuildings: [fallbackBuildingId],
      canEdit: true,
      label: `رئيس العمارة ${fallbackBuildingId}`,
    };
  }
  return null;
}

export default function App() {
  const store = useAppStore() as StoreWithSyncHelpers;
  const isOnline = useOnlineStatus();
  const {
    db,
    roleAccounts,
    selectedAccountId,
    authAccount,
    permissions,
    remembered,
    isAuthenticated,
    queueCount,
  } = store;
  const lang: Lang = db.lang;
  const t = TRANSLATIONS[lang];

  const [activeTab, setActiveTab] = useState<NavTab>("dashboard");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showChangePassword, setShowChangePassword] = useState(false);
  const [activeReceiptModal, setActiveReceiptModal] = useState<ReceiptRecord | null>(null);
  const [preselectedApt, setPreselectedApt] = useState<number | null>(null);
  const [printPayload, setPrintPayload] = useState<PrintPayload>(null);
  const [toast, setToast] = useState<string>("");

  const localMutationLockUntilRef = useRef<Record<number, number>>({});

  const strictRbac = useMemo(
    () =>
      resolveStrictRbac(
        authAccount?.username,
        authAccount?.role,
        authAccount?.assignedBuildingId
      ),
    [authAccount?.username, authAccount?.role, authAccount?.assignedBuildingId]
  );

  const isChief = strictRbac?.role === "chief";
  const isPresidentReadOnly = strictRbac?.role === "president";
  const allowedBuildingIds = useMemo(
    () => strictRbac?.allowedBuildings ?? [],
    [strictRbac]
  );
  const assignedBuildingId: BuildingId | undefined =
    isChief && allowedBuildingIds.length > 0 ? allowedBuildingIds[0] : undefined;

  const effectiveBuildingId: BuildingId = useMemo(() => {
    if (!strictRbac) return 1;
    if (isChief && assignedBuildingId) return assignedBuildingId;
    if (allowedBuildingIds.includes(db.selectedBuildingId)) {
      return db.selectedBuildingId;
    }
    return allowedBuildingIds[0] ?? 1;
  }, [strictRbac, isChief, assignedBuildingId, allowedBuildingIds, db.selectedBuildingId]);

  const effectivePermissions = useMemo(
    () => ({
      canViewAllBuildings: !isChief,
      canEditResidents: Boolean(strictRbac?.canEdit && permissions.canEditResidents),
      canRecordPayments: Boolean(strictRbac?.canEdit && permissions.canRecordPayments),
      canEditExpenses: Boolean(strictRbac?.canEdit && permissions.canEditExpenses),
      canEditSettings: Boolean(strictRbac?.canEdit && permissions.canEditSettings),
      canCancelReceipts: Boolean(strictRbac?.canEdit && permissions.canCancelReceipts),
    }),
    [strictRbac, isChief, permissions]
  );

  const markLocalMutationLock = useCallback((buildingId: BuildingId, ms = 2500) => {
    localMutationLockUntilRef.current[buildingId] = Date.now() + ms;
  }, []);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(""), 3000);
    return () => window.clearTimeout(id);
  }, [toast]);

  useEffect(() => {
    if (!isAuthenticated || !strictRbac) return;
    if (db.selectedBuildingId !== effectiveBuildingId) {
      store.selectBuilding(effectiveBuildingId);
    }
  }, [isAuthenticated, strictRbac, db.selectedBuildingId, effectiveBuildingId, store]);

  const selectBuildingSafe = useCallback(
    (id: BuildingId) => {
      if (!strictRbac) return;
      if (!allowedBuildingIds.includes(id)) {
        showToast(`غير مسموح لك بالوصول إلى العمارة ${id}`);
        store.selectBuilding(effectiveBuildingId);
        return;
      }
      store.selectBuilding(id);
    },
    [strictRbac, allowedBuildingIds, effectiveBuildingId, store, showToast]
  );

  const activeBuilding = db.buildings[effectiveBuildingId] || db.buildings[1];
  const activeMonth = db.settings.activeMonth;

  const buildingsList = useMemo(
    () => allowedBuildingIds.map((id) => db.buildings[id]).filter(Boolean),
    [allowedBuildingIds, db.buildings]
  );

  const summaries = useMemo(
    () =>
      allowedBuildingIds.map((id) =>
        computeBuildingMonthSummary(db.buildings[id], activeMonth, db.settings)
      ),
    [allowedBuildingIds, db.buildings, activeMonth, db.settings]
  );

  const totals = useMemo(
    () => computeTotalsSummary(summaries, activeMonth),
    [summaries, activeMonth]
  );

  // ملخص وإجمالي كامل المحفظة (1 إلى 5) للعرض الإحصائي الموحد للجميع
  const portfolioSummaries = useMemo(
    () =>
      BUILDING_IDS.map((id) =>
        computeBuildingMonthSummary(db.buildings[id], activeMonth, db.settings)
      ).filter(Boolean),
    [db.buildings, activeMonth, db.settings]
  );

  const portfolioTotals = useMemo(
    () => computeTotalsSummary(portfolioSummaries, activeMonth),
    [portfolioSummaries, activeMonth]
  );

  const portfolioAlertCounts = useMemo(() => {
    const counts = {} as Record<BuildingId, number>;
    for (const id of BUILDING_IDS) {
      counts[id] = computeBuildingArrears(db.buildings[id], activeMonth, db.settings).alertCount;
    }
    return counts;
  }, [db.buildings, activeMonth, db.settings]);

  const selectedBuildingSummary = useMemo(
    () =>
      summaries.find((s) => s.buildingId === effectiveBuildingId) ??
      computeBuildingMonthSummary(activeBuilding, activeMonth, db.settings),
    [summaries, effectiveBuildingId, activeBuilding, activeMonth, db.settings]
  );

  const alertCounts = useMemo(() => {
    const counts = {} as Record<BuildingId, number>;
    for (const id of BUILDING_IDS) {
      if (!allowedBuildingIds.includes(id)) {
        counts[id] = 0;
        continue;
      }
      counts[id] = portfolioAlertCounts[id] || 0;
    }
    return counts;
  }, [allowedBuildingIds, portfolioAlertCounts]);

  const selectedAlerts = alertCounts[effectiveBuildingId] || 0;
  const totalAlertsAcrossBuildings = useMemo(
    () => allowedBuildingIds.reduce((acc, id) => acc + (alertCounts[id] || 0), 0),
    [allowedBuildingIds, alertCounts]
  );

  useEffect(() => {
    if (!activeReceiptModal) return;
    if (!allowedBuildingIds.includes(activeReceiptModal.buildingId)) {
      setActiveReceiptModal(null);
      return;
    }
    const bld = db.buildings[activeReceiptModal.buildingId];
    if (!bld) return;
    const latest = bld.receipts.find((r) => r.id === activeReceiptModal.id);
    if (latest && latest !== activeReceiptModal) {
      setActiveReceiptModal(latest);
    }
  }, [db.buildings, activeReceiptModal, allowedBuildingIds]);

  useEffect(() => {
    if (!isAuthenticated || !isOnline || !strictRbac) return;
    if (!store.applyRemoteBuildingSnapshot) return;

    const applyRemote = store.applyRemoteBuildingSnapshot;
    // رؤساء العمارات يشتركون في تحديثات كل العمارات في وضع القراءة الإحصائية فقط، مع قفل التعديل على عمارتهم
    const subscriptionIds: BuildingId[] = isChief ? BUILDING_IDS : allowedBuildingIds;
    const unsubscribe = subscribeAllBuildingsRealtime(subscriptionIds, (buildingId, remoteData) => {
      if (!subscriptionIds.includes(buildingId)) return;
      const lockUntil = localMutationLockUntilRef.current[buildingId] || 0;
      if (Date.now() < lockUntil) return;
      applyRemote(buildingId, remoteData);
    });

    return () => unsubscribe();
  }, [isAuthenticated, isOnline, strictRbac, isChief, allowedBuildingIds, store.applyRemoteBuildingSnapshot]);

  const handleFirebaseSignIn = useCallback(
    async (
      email: string,
      password: string,
      remember: boolean,
      accountId: AccountId
    ): Promise<{ ok: boolean; error?: string }> => {
      const normalizedEmail = email.trim().toLowerCase();
      const rbacEntry = STRICT_RBAC_BY_EMAIL[normalizedEmail];
      if (!rbacEntry) {
        return { ok: false, error: "هذا البريد الإلكتروني غير مصرّح له بالوصول إلى التطبيق." };
      }

      const authRes = await signInWithFirebaseRole(email, password, accountId);
      if (!authRes.ok || !authRes.uid || !authRes.profile) {
        return { ok: false, error: authRes.error || t.invalidCredentialsMsg };
      }

      const mappedRole =
        rbacEntry.role === "admin"
          ? "tech_coordinator"
          : rbacEntry.role === "president"
            ? "president"
            : "building_head";
      const mappedBuilding =
        rbacEntry.role === "chief" ? rbacEntry.allowedBuildings[0] : authRes.profile.assignedBuildingId;

      if (store.setFirebaseSession) {
        store.setFirebaseSession({
          uid: authRes.uid,
          email: normalizedEmail,
          accountId,
          role: mappedRole,
          assignedBuildingId: mappedBuilding,
          displayName: rbacEntry.label,
          remember,
        });
        if (rbacEntry.role === "chief" && mappedBuilding) {
          store.selectBuilding(mappedBuilding);
        }
        return { ok: true };
      }

      return store.signIn(normalizedEmail, password, remember, accountId);
    },
    [store, t.invalidCredentialsMsg]
  );

  const handleSendResetEmail = useCallback(async (email: string): Promise<void> => {
    await requestInternalPasswordReset(email);
  }, []);

  const handleUpdateApartment = useCallback(
    (aptNumber: number, patch: Partial<ApartmentRecord>) => {
      if (!effectivePermissions.canEditResidents) {
        showToast("هذا الحساب في وضع القراءة فقط ولا يملك صلاحية التعديل.");
        return;
      }
      markLocalMutationLock(effectiveBuildingId);
      store.updateApartment(aptNumber, patch);
    },
    [effectivePermissions.canEditResidents, effectiveBuildingId, markLocalMutationLock, store, showToast]
  );

  const handleRecordPayment = useCallback(
    (input: {
      apartmentNumber: number;
      months: string[];
      amount: number;
      method: "cash" | "baridimob" | "transfer";
      note?: string;
    }) => {
      if (!effectivePermissions.canRecordPayments) {
        return { ok: false, error: "هذا الحساب في وضع القراءة فقط ولا يملك صلاحية تسجيل الدفعات." };
      }
      markLocalMutationLock(effectiveBuildingId);
      return store.recordPayment(input);
    },
    [effectivePermissions.canRecordPayments, effectiveBuildingId, markLocalMutationLock, store]
  );

  const handleSaveOpeningBalances = useCallback(
    async (balances: Record<string, number>) => {
      if (!effectivePermissions.canEditSettings) {
        showToast("غير مسموح بتعديل الأرصدة الافتتاحية لهذا الحساب.");
        return;
      }
      for (const id of allowedBuildingIds) {
        const key = String(id);
        if (!(key in balances)) continue;
        const val = Number(balances[key]);
        if (!Number.isFinite(val)) continue;
        markLocalMutationLock(id);
        if (store.updateBuildingOpeningBalance) {
          store.updateBuildingOpeningBalance(id, val);
        }
      }
    },
    [effectivePermissions.canEditSettings, allowedBuildingIds, markLocalMutationLock, store, showToast]
  );

  const handleUpdateApartmentStatus = useCallback(
    (
      buildingId: BuildingId,
      aptNumber: number,
      patch: Partial<Pick<ApartmentRecord, "status" | "exemptReason">>
    ) => {
      if (!effectivePermissions.canEditResidents) {
        showToast("غير مسموح بتعديل حالة الشقق لهذا الحساب.");
        return;
      }
      if (!allowedBuildingIds.includes(buildingId)) {
        showToast(`غير مسموح بتعديل العمارة ${buildingId}.`);
        return;
      }
      markLocalMutationLock(buildingId);
      if (store.updateApartmentForBuilding) {
        store.updateApartmentForBuilding(buildingId, aptNumber, patch);
        return;
      }
      showToast("تعذّر تحديث حالة الشقة: دالة التحديث المباشر غير متاحة.");
    },
    [
      effectivePermissions.canEditResidents,
      allowedBuildingIds,
      markLocalMutationLock,
      store,
      showToast,
    ]
  );

  const triggerPrint = useCallback((payload: PrintPayload) => {
    setPrintPayload(payload);
    window.setTimeout(() => {
      window.print();
    }, 100);
  }, []);

  const handlePrintReceipt = useCallback(
    (receipt: ReceiptRecord) => {
      triggerPrint({
        kind: "receipt",
        receipt,
        buildingName: getBuildingDisplayName(receipt.buildingId, lang),
      });
    },
    [triggerPrint, lang]
  );

  const handlePrintStatement = useCallback(
    (allBuildings: boolean) => {
      const allowAll = allBuildings && !isChief;
      const summary = allowAll
        ? totals
        : computeBuildingMonthSummary(activeBuilding, activeMonth, db.settings);
      const expenses = allowAll
        ? allowedBuildingIds.flatMap((id) =>
            db.buildings[id].expenses.filter((e) => e.month === activeMonth)
          )
        : activeBuilding.expenses.filter((e) => e.month === activeMonth);
      const receipts = allowAll
        ? allowedBuildingIds.flatMap((id) =>
            db.buildings[id].receipts.filter((r) => r.recordedMonth === activeMonth)
          )
        : activeBuilding.receipts.filter((r) => r.recordedMonth === activeMonth);

      triggerPrint({
        kind: "statement",
        summary,
        buildingName: getBuildingDisplayName(activeBuilding.id, lang),
        allBuildings: allowAll,
        expenses,
        receipts,
      });
    },
    [isChief, totals, activeBuilding, activeMonth, db.settings, db.buildings, allowedBuildingIds, lang, triggerPrint]
  );

  const handlePrintNoticeboard = useCallback(
    ({
      scopeBuildingId,
      periodKind,
      hideNames,
    }: {
      scopeBuildingId: BuildingId | "all";
      periodKind: PeriodKind;
      hideNames: boolean;
    }) => {
      const safeScope: BuildingId | "all" =
        isChief && assignedBuildingId
          ? assignedBuildingId
          : scopeBuildingId;

      const report = computePeriodReport(
        buildingsList,
        safeScope,
        periodKind,
        activeMonth,
        db.settings
      );
      triggerPrint({
        kind: "noticeboard",
        report,
        hideNames,
        fundName: db.settings.fundName || t.appName,
      });
    },
    [isChief, assignedBuildingId, buildingsList, activeMonth, db.settings, t.appName, triggerPrint]
  );

  const handleReceiptIssued = useCallback((receipt: ReceiptRecord) => {
    setActiveReceiptModal(receipt);
  }, []);

  const handleNavigate = useCallback((tab: NavTab) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const signOutAction = store.signOut;
  const handleSignOut = useCallback(() => {
    setMobileMenuOpen(false);
    setShowChangePassword(false);
    setActiveReceiptModal(null);
    setPreselectedApt(null);
    setActiveTab("dashboard");
    signOutAction();
  }, [signOutAction]);

  if (!isAuthenticated) {
    return (
      <LoginScreen
        t={t}
        lang={lang}
        onChangeLang={store.setLang}
        roleAccounts={roleAccounts}
        selectedAccountId={selectedAccountId}
        authAccount={authAccount}
        prefill={store.getRememberedPlainForPrefill(selectedAccountId)}
        rememberedEnabled={Boolean(remembered?.enabled && remembered.accountId === selectedAccountId)}
        onSelectAccount={store.selectAccount}
        onSetupRoleAccount={store.setupRoleAccount}
        onSignIn={store.signIn}
        onFirebaseSignIn={handleFirebaseSignIn}
        onSendResetEmail={handleSendResetEmail}
      />
    );
  }

  if (!strictRbac) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f4f6f9] p-6" dir="rtl">
        <div className="bg-white border border-rose-200 rounded-2xl p-6 max-w-md text-center space-y-3">
          <div className="font-bold text-rose-700 text-base">حساب غير مصرّح له</div>
          <p className="text-xs text-slate-600">
            البريد الإلكتروني ({authAccount?.username || "غير معروف"}) غير مرتبط بأي صلاحية في النظام.
          </p>
          <button
            type="button"
            onClick={handleSignOut}
            className="h-9 px-4 rounded-lg bg-[#0f2942] text-white text-xs font-semibold"
          >
            تسجيل الخروج
          </button>
        </div>
      </div>
    );
  }

  const activeAccountLabel =
    strictRbac.label ||
    authAccount?.displayName ||
    (lang === "fr"
      ? ACCOUNT_META[selectedAccountId].labelFr
      : lang === "en"
        ? ACCOUNT_META[selectedAccountId].labelEn
        : ACCOUNT_META[selectedAccountId].labelAr);

  const navBadgeAlerts =
    activeTab === "dashboard" && effectivePermissions.canViewAllBuildings
      ? totalAlertsAcrossBuildings
      : selectedAlerts;

  const navItems: { id: NavTab; label: string; icon: typeof LayoutDashboard; badge?: number }[] = [
    { id: "dashboard", label: t.nav.dashboard, icon: LayoutDashboard },
    { id: "residents", label: t.nav.residents, icon: Users },
    { id: "arrears", label: t.nav.arrears, icon: AlertTriangle, badge: navBadgeAlerts || undefined },
    { id: "receipts", label: t.nav.receipts, icon: Receipt },
    { id: "expenses", label: t.nav.expenses, icon: Wallet },
    { id: "statements", label: t.nav.statements, icon: FileBarChart2 },
    { id: "settings", label: t.nav.settings, icon: Settings },
  ];

  const mobileTabs: NavTab[] = ["dashboard", "residents", "arrears", "receipts", "statements"];

  const modalBuilding = activeReceiptModal
    ? db.buildings[activeReceiptModal.buildingId] || activeBuilding
    : activeBuilding;
  const modalApartment = activeReceiptModal
    ? modalBuilding.apartments.find((a) => a.number === activeReceiptModal.apartmentNumber)
    : undefined;

  return (
    <>
      <div className="no-print min-h-screen bg-[#f4f6f9] flex">
        <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 lg:start-0 bg-[#0f2942] text-white z-30">
          <div className="px-5 py-5 border-b border-white/10">
            <div className="flex items-center gap-3">
              <img src="/icon.svg" alt={t.appName} className="w-10 h-10 rounded-xl shrink-0" />
              <div className="min-w-0">
                <div className="font-bold text-base truncate">{t.appName}</div>
                <div className="text-[11px] text-white/70 truncate">{activeAccountLabel}</div>
              </div>
            </div>
          </div>

          <div className="px-4 py-3.5 border-b border-white/10">
            <div className="text-[11px] text-white/70 font-medium mb-2 flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-[#e5c16a]" />
              <span>{t.common.building}</span>
            </div>
            <div className="grid grid-cols-5 gap-1">
              {BUILDING_IDS.map((id) => {
                const active = effectiveBuildingId === id;
                const locked = !allowedBuildingIds.includes(id);
                return (
                  <button
                    key={id}
                    type="button"
                    disabled={locked}
                    onClick={() => selectBuildingSafe(id)}
                    className={`h-9 rounded-md text-xs font-bold font-mono tabular-nums transition-colors ${
                      active
                        ? "bg-white text-[#0f2942]"
                        : locked
                          ? "bg-white/5 text-white/30 cursor-not-allowed"
                          : "bg-white/10 text-white hover:bg-white/20"
                    }`}
                  >
                    {id}
                  </button>
                );
              })}
            </div>
          </div>

          <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  className={`w-full px-3.5 py-2.5 rounded-lg text-sm font-medium flex items-center justify-between transition-colors whitespace-nowrap ${
                    active
                      ? "bg-white text-[#0f2942] font-semibold"
                      : "text-white/85 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.badge !== undefined && (
                    <span
                      className={`text-xs font-mono tabular-nums font-bold ${
                        active ? "text-[#b91c1c]" : "text-[#fcd34d]"
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="p-4 border-t border-white/10 space-y-2">
            <PWAInstallButton t={t} variant="dark" />
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowChangePassword(true)}
                className="flex-1 py-2 px-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-medium text-white inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span className="truncate">{t.changePasswordBtn}</span>
              </button>
              <button
                type="button"
                onClick={handleSignOut}
                title={t.signOutBtn}
                className="p-2 rounded-lg bg-white/10 hover:bg-[#dc2626] text-white transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </aside>

        <div className="flex-1 flex flex-col min-w-0 lg:ps-64">
          <header className="sticky top-0 z-20 h-14 bg-white border-b border-[#dde2e8] px-4 sm:px-6 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Menu"
                className="lg:hidden p-2 -ms-2 rounded-lg text-[#0f2942] hover:bg-[#f2f3f5]"
              >
                <Menu className="w-5 h-5" />
              </button>

              <span className="font-bold text-sm text-[#0f2942] whitespace-nowrap truncate">
                {getBuildingDisplayName(effectiveBuildingId, lang)} · {activeMonth}
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <select
                value={effectiveBuildingId}
                disabled={isChief}
                onChange={(e) => selectBuildingSafe(Number(e.target.value) as BuildingId)}
                aria-label={t.common.building}
                className="lg:hidden h-8 px-2 rounded-md border border-[#d1d7df] bg-[#f8fafc] text-xs font-semibold text-[#0f2942] disabled:opacity-60"
              >
                {allowedBuildingIds.map((id) => (
                  <option key={id} value={id}>
                    {id}
                  </option>
                ))}
              </select>

              <div className="inline-flex items-center bg-[#f2f3f5] rounded-lg p-0.5">
                {(["ar", "fr", "en"] as Lang[]).map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => store.setLang(code)}
                    className={`px-2 py-1 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap ${
                      lang === code ? "bg-white text-[#0f2942] shadow-sm" : "text-[#4b5563]"
                    }`}
                  >
                    {code === "ar" ? "ع" : code.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>
          </header>

          {isPresidentReadOnly && (
            <div className="bg-amber-50 border-b border-amber-200 text-amber-900 text-xs font-semibold px-4 py-2 text-center">
              وضع القراءة فقط: يمكنك الاطلاع على جميع العمارات دون تعديل أو تسجيل دفعات أو حذف.
            </div>
          )}

          <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7 pb-24 lg:pb-10">
            {activeTab === "dashboard" && (
              <BuildingsDashboard
                t={t}
                lang={lang}
                activeMonth={activeMonth}
                selectedBuildingId={effectiveBuildingId}
                selectedBuilding={activeBuilding}
                selectedSummary={selectedBuildingSummary}
                buildingsList={buildingsList}
                summaries={summaries}
                totals={totals}
                portfolioSummaries={portfolioSummaries}
                portfolioTotals={portfolioTotals}
                portfolioAlertCounts={portfolioAlertCounts}
                allowedBuildingIds={allowedBuildingIds}
                alertCounts={alertCounts}
                canViewAllBuildings={effectivePermissions.canViewAllBuildings}
                onSelectBuilding={(id, goToTab) => {
                  if (!allowedBuildingIds.includes(id)) {
                    showToast(`غير مسموح لك بالوصول إلى العمارة ${id}`);
                    return;
                  }
                  selectBuildingSafe(id);
                  if (goToTab) handleNavigate(goToTab);
                }}
                onNavigate={handleNavigate}
                onChangeMonth={(month) => {
                  if (!effectivePermissions.canEditSettings) return;
                  markLocalMutationLock(effectiveBuildingId);
                  store.updateSettings({ activeMonth: month });
                }}
              />
            )}

            {activeTab === "residents" && (
              <ResidentsView
                t={t}
                lang={lang}
                building={activeBuilding}
                settings={db.settings}
                canEditResidents={effectivePermissions.canEditResidents}
                canRecordPayments={effectivePermissions.canRecordPayments}
                preselectedAptForPayment={preselectedApt}
                onClearPreselectedApt={() => setPreselectedApt(null)}
                onToggleShowAllMonths={(val) => {
                  if (!effectivePermissions.canEditSettings) return;
                  store.updateSettings({ showAllMonths: val });
                }}
                onUpdateApartment={handleUpdateApartment}
                onRecordPayment={handleRecordPayment}
                onReceiptIssued={handleReceiptIssued}
                onToast={showToast}
              />
            )}

            {activeTab === "arrears" && (
              <ArrearsView
                t={t}
                lang={lang}
                building={activeBuilding}
                settings={db.settings}
                onPayNow={(aptNo) => {
                  if (!effectivePermissions.canRecordPayments) {
                    showToast("هذا الحساب في وضع القراءة فقط.");
                    return;
                  }
                  setPreselectedApt(aptNo);
                  handleNavigate("residents");
                }}
                onSwitchToStartMonth={(month) => {
                  if (!effectivePermissions.canEditSettings) return;
                  store.updateSettings({ activeMonth: month });
                }}
              />
            )}

            {activeTab === "receipts" && (
              <ReceiptsView
                t={t}
                lang={lang}
                building={activeBuilding}
                activeMonth={activeMonth}
                onOpenReceipt={(r) => setActiveReceiptModal(r)}
                onPrintReceipt={handlePrintReceipt}
              />
            )}

            {activeTab === "expenses" && (
              <ExpensesView
                t={t}
                lang={lang}
                building={activeBuilding}
                activeMonth={activeMonth}
                canEdit={effectivePermissions.canEditExpenses}
                onAddExpense={(input) => {
                  if (!effectivePermissions.canEditExpenses) {
                    return { ok: false, error: "غير مسموح بإضافة مصاريف." };
                  }
                  markLocalMutationLock(effectiveBuildingId);
                  return store.addExpense(input);
                }}
                onCancelExpense={(id, reason) => {
                  if (!effectivePermissions.canEditExpenses) return;
                  markLocalMutationLock(effectiveBuildingId);
                  store.cancelExpense(id, reason);
                }}
                onToast={showToast}
              />
            )}

            {activeTab === "statements" && (
              <StatementsView
                t={t}
                lang={lang}
                db={db}
                building={activeBuilding}
                settings={db.settings}
                queueCount={queueCount}
                onGoToResidents={() => handleNavigate("residents")}
                onPrintStatement={handlePrintStatement}
                onPrintNoticeboard={handlePrintNoticeboard}
                onExportBackup={store.exportBackupJson}
                onImportBackup={store.importBackupJson}
                onSyncBackup={store.triggerCloudSync}
                onToast={showToast}
              />
            )}

            {activeTab === "settings" && (
              <SettingsView
                t={t}
                lang={lang}
                db={db}
                settings={db.settings}
                queueCount={queueCount}
                canEditSettings={effectivePermissions.canEditSettings}
                canSync={isOnline}
                currentRole={authAccount?.role}
                assignedBuildingId={assignedBuildingId}
                onChangeLang={store.setLang}
                onSaveSettings={(patch) => {
                  if (!effectivePermissions.canEditSettings) return;
                  markLocalMutationLock(effectiveBuildingId);
                  store.updateSettings(patch);
                }}
                onSaveOpeningBalances={handleSaveOpeningBalances}
                onUpdateApartmentStatus={handleUpdateApartmentStatus}
                onSyncBackup={store.triggerCloudSync}
                onToast={showToast}
              />
            )}
          </main>
        </div>

        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div className="fixed inset-0 bg-black/45" onClick={() => setMobileMenuOpen(false)} />
            <div className="relative w-72 max-w-[82vw] bg-[#0f2942] text-white h-full flex flex-col shadow-xl">
              <div className="px-4 py-4 border-b border-white/10 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <img src="/icon.svg" alt={t.appName} className="w-8 h-8 rounded-lg" />
                  <span className="font-bold text-sm">{t.appName}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-1.5 rounded-lg bg-white/10 text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="px-4 py-3 border-b border-white/10">
                <div className="grid grid-cols-5 gap-1">
                  {BUILDING_IDS.map((id) => {
                    const locked = !allowedBuildingIds.includes(id);
                    return (
                      <button
                        key={id}
                        type="button"
                        disabled={locked}
                        onClick={() => selectBuildingSafe(id)}
                        className={`h-9 rounded-md text-xs font-bold font-mono ${
                          effectiveBuildingId === id
                            ? "bg-white text-[#0f2942]"
                            : locked
                              ? "bg-white/5 text-white/30 cursor-not-allowed"
                              : "bg-white/10 text-white"
                        }`}
                      >
                        {id}
                      </button>
                    );
                  })}
                </div>
              </div>

              <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-1">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNavigate(item.id)}
                      className={`w-full px-3 py-2.5 rounded-lg text-sm font-medium flex items-center justify-between ${
                        active ? "bg-white text-[#0f2942] font-semibold" : "text-white/90"
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon className="w-4 h-4" />
                        <span>{item.label}</span>
                      </span>
                      {item.badge !== undefined && (
                        <span className="font-mono text-xs font-bold">{item.badge}</span>
                      )}
                    </button>
                  );
                })}
              </nav>

              <div className="p-4 border-t border-white/10 space-y-2">
                <PWAInstallButton t={t} variant="dark" />
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setShowChangePassword(true);
                  }}
                  className="w-full py-2.5 px-3 rounded-lg bg-white/10 text-white text-xs font-medium flex items-center justify-center gap-2"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>{t.changePasswordBtn}</span>
                </button>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="w-full py-2.5 px-3 rounded-lg bg-white/10 hover:bg-[#dc2626] text-white text-xs font-medium flex items-center justify-center gap-2"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>{t.signOutBtn}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur border-t border-[#dde2e8] grid grid-cols-5 pb-safe">
          {mobileTabs.map((tabId) => {
            const item = navItems.find((n) => n.id === tabId)!;
            const Icon = item.icon;
            const active = activeTab === tabId;
            return (
              <button
                key={tabId}
                type="button"
                onClick={() => handleNavigate(tabId)}
                className={`h-14 flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-colors ${
                  active ? "text-[#0f2942]" : "text-[#6b7280]"
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="truncate max-w-[68px]">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {showChangePassword && (
          <ChangePasswordModal
            t={t}
            onClose={() => setShowChangePassword(false)}
            onChangePassword={(cur, next) => store.changePassword(cur, next, selectedAccountId)}
            onSuccessToast={showToast}
          />
        )}

        {activeReceiptModal && (
          <ReceiptWhatsAppModal
            t={t}
            lang={lang}
            receipt={activeReceiptModal}
            building={modalBuilding}
            settings={db.settings}
            residentName={modalApartment?.residentName}
            residentPhone={modalApartment?.phone}
            canCancel={effectivePermissions.canCancelReceipts}
            onClose={() => setActiveReceiptModal(null)}
            onPrintReceipt={handlePrintReceipt}
            onCancelReceipt={(id, reason) => {
              if (!effectivePermissions.canCancelReceipts) return;
              markLocalMutationLock(activeReceiptModal.buildingId);
              store.cancelReceipt(activeReceiptModal.buildingId, id, reason);
              showToast(t.receipts.statusCancelled);
            }}
            onToast={showToast}
          />
        )}

        {!isOnline && (
          <div className="fixed bottom-16 lg:bottom-4 start-4 z-40 rounded-lg bg-[#b45309] text-white px-3.5 py-2 text-xs font-medium shadow-lg inline-flex items-center gap-2">
            <WifiOff className="w-3.5 h-3.5" />
            <span>{t.settings.offlineBanner}</span>
            {queueCount > 0 && (
              <span className="font-mono tabular-nums bg-black/20 px-1.5 py-0.5 rounded">
                {queueCount}
              </span>
            )}
          </div>
        )}

        {toast && (
          <div className="fixed top-16 end-4 z-50 rounded-lg bg-[#0f2942] text-white px-4 py-2.5 text-xs font-semibold shadow-lg">
            {toast}
          </div>
        )}
      </div>

      <PrintDocument t={t} lang={lang} payload={printPayload} />
    </>
  );
}
