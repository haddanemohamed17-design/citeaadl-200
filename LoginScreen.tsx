import React, { useEffect, useState } from "react";
import { Building2, CheckCircle2, Eye, EyeOff, KeyRound, Lock, ShieldCheck, User } from "lucide-react";
import { Dictionary } from "./i18n";
import { AccountId, AuthAccount, Lang, RoleAccountsMap } from "./types";
import { ACCOUNT_IDS, ACCOUNT_META } from "./useAppStore";
import { PWAInstallButton } from "./PWAInstallButton";

interface LoginScreenProps {
  t: Dictionary;
  lang: Lang;
  onChangeLang: (lang: Lang) => void;
  roleAccounts: RoleAccountsMap;
  selectedAccountId: AccountId;
  authAccount: AuthAccount | null;
  prefill: { username: string; password: string };
  rememberedEnabled: boolean;
  onSelectAccount: (accountId: AccountId) => void;
  onSetupRoleAccount: (
    accountId: AccountId,
    username: string,
    password: string,
    displayName: string,
    remember: boolean
  ) => Promise<{ ok: boolean }>;
  onSignIn: (
    username: string,
    password: string,
    remember: boolean,
    accountId?: AccountId
  ) => Promise<{ ok: boolean; error?: string }>;
}

function getAccountLabel(accountId: AccountId, lang: Lang): string {
  const meta = ACCOUNT_META[accountId];
  if (lang === "fr") return meta.labelFr;
  if (lang === "en") return meta.labelEn;
  return meta.labelAr;
}

function getAccountBadge(accountId: AccountId, lang: Lang): string {
  const meta = ACCOUNT_META[accountId];
  if (meta.role === "tech_coordinator") {
    return lang === "ar" ? "صيانة" : "Maintenance";
  }
  if (meta.role === "president") {
    return lang === "ar" ? "قراءة فقط" : lang === "fr" ? "Lecture seule" : "Read-only";
  }
  return lang === "ar"
    ? `عمارة ${meta.assignedBuildingId}`
    : lang === "fr"
      ? `Bât. ${meta.assignedBuildingId}`
      : `Bldg ${meta.assignedBuildingId}`;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  t,
  lang,
  onChangeLang,
  roleAccounts,
  selectedAccountId,
  authAccount,
  prefill,
  rememberedEnabled,
  onSelectAccount,
  onSetupRoleAccount,
  onSignIn,
}) => {
  const [activeAccountId, setActiveAccountId] = useState<AccountId>(selectedAccountId);
  const [forceSetupMode, setForceSetupMode] = useState(false);

  const activeAccount = roleAccounts[activeAccountId] || authAccount;
  const isSetup = forceSetupMode || !activeAccount;

  const meta = ACCOUNT_META[activeAccountId];
  const [username, setUsername] = useState(prefill.username || meta.defaultUsername);
  const [displayName, setDisplayName] = useState(activeAccount?.displayName || "");
  const [password, setPassword] = useState(prefill.password || "");
  const [confirmPwd, setConfirmPwd] = useState("");
  const [remember, setRemember] = useState(rememberedEnabled || false);
  const [showPwd, setShowPwd] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setActiveAccountId(selectedAccountId);
  }, [selectedAccountId]);

  useEffect(() => {
    setRemember(rememberedEnabled);
  }, [rememberedEnabled]);

  useEffect(() => {
    const currentMeta = ACCOUNT_META[activeAccountId];
    const acc = roleAccounts[activeAccountId];
    setError("");
    setPassword("");
    setConfirmPwd("");
    setForceSetupMode(!acc);
    setUsername(acc?.username || currentMeta.defaultUsername);
    setDisplayName(acc?.displayName || "");
  }, [activeAccountId, roleAccounts]);

  useEffect(() => {
    if (!isSetup && prefill.username) {
      setUsername(prefill.username);
      if (prefill.password) setPassword(prefill.password);
    }
  }, [isSetup, prefill.username, prefill.password]);

  const handleChooseAccount = (id: AccountId) => {
    setActiveAccountId(id);
    onSelectAccount(id);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    const cleanUser = username.trim() || meta.defaultUsername;
    if (password.length < 4) {
      setError(t.passwordShortMsg);
      return;
    }

    setBusy(true);
    try {
      if (isSetup) {
        if (password !== confirmPwd) {
          setError(t.passwordMismatchMsg);
          setBusy(false);
          return;
        }
        await onSetupRoleAccount(
          activeAccountId,
          cleanUser,
          password,
          displayName.trim() || getAccountLabel(activeAccountId, lang),
          remember
        );
      } else {
        const res = await onSignIn(cleanUser, password, remember, activeAccountId);
        if (!res.ok) {
          setError(t.invalidCredentialsMsg);
        }
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f2f3f5] flex flex-col">
      {/* Subtle civic top strip */}
      <div className="w-full px-4 sm:px-8 py-4 flex items-center justify-between gap-4 max-w-6xl mx-auto">
        <div className="flex items-center gap-2.5 text-[#123a63]">
          <img src="/icon.svg" alt={t.appName} className="w-9 h-9 rounded-lg" />
          <span className="font-bold text-base tracking-tight whitespace-nowrap">{t.appName}</span>
        </div>

        <div className="flex items-center gap-2">
          <PWAInstallButton t={t} variant="light" />
          <div className="inline-flex items-center bg-white border border-[#dde2e8] rounded-lg p-0.5">
            {(["ar", "fr", "en"] as Lang[]).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => onChangeLang(code)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  lang === code
                    ? "bg-[#123a63] text-white"
                    : "text-[#4b5563] hover:text-[#123a63]"
                }`}
              >
                {code === "ar" ? "العربية" : code === "fr" ? "FR" : "EN"}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main split layout on desktop */}
      <div className="flex-1 flex items-center justify-center px-4 py-6 sm:py-10">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 bg-white border border-[#dde2e8] rounded-2xl overflow-hidden shadow-sm">
          {/* Architectural civic brand panel */}
          <div className="lg:col-span-5 bg-[#123a63] text-white p-8 sm:p-10 flex flex-col justify-between relative">
            <div className="space-y-6">
              <div className="w-12 h-12 rounded-xl bg-white/10 flex items-center justify-center">
                <Building2 className="w-6 h-6 text-[#e5c16a]" />
              </div>

              <div className="space-y-3">
                <p className="text-xs font-medium text-[#e5c16a] tracking-wide">
                  {t.platformTitle}
                </p>
                <h1 className="text-2xl sm:text-3xl font-bold leading-tight text-balance">
                  {t.appName}
                </h1>
                <p className="text-sm text-white/80 leading-relaxed">
                  {lang === "ar"
                    ? "اختر حسابك من القائمة لإظهار خانة كلمة السر الخاصة به والدخول حسب صلاحيات الدور."
                    : t.appSubtitle}
                </p>
              </div>
            </div>

            <div className="mt-10 pt-6 border-t border-white/15 space-y-3 text-xs text-white/75">
              <div className="flex items-center justify-between">
                <span>{lang === "ar" ? "عدد العمارات" : lang === "fr" ? "Immeubles" : "Buildings"}</span>
                <span className="font-mono tabular-nums text-white font-semibold">1 – 5</span>
              </div>
              <div className="flex items-center justify-between">
                <span>{lang === "ar" ? "الشقق لكل عمارة" : lang === "fr" ? "Logements / immeuble" : "Units / building"}</span>
                <span className="font-mono tabular-nums text-white font-semibold">40</span>
              </div>
              <div className="flex items-center justify-between">
                <span>{lang === "ar" ? "إجمالي الشقق" : lang === "fr" ? "Total logements" : "Total units"}</span>
                <span className="font-mono tabular-nums text-white font-semibold">200</span>
              </div>
            </div>
          </div>

          {/* Account selector + password panel */}
          <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-center">
            <div className="max-w-lg w-full mx-auto space-y-5">
              <div className="space-y-1">
                <h2 className="text-xl font-bold text-[#123a63]">
                  {lang === "ar" ? "اختر الحساب للدخول" : t.platformTitle}
                </h2>
                <p className="text-xs sm:text-sm text-[#5c6877]">
                  {lang === "ar"
                    ? "اضغط على خانة الدور الخاص بك لإظهار حقل كلمة السر المخصص له."
                    : t.appSubtitle}
                </p>
              </div>

              {/* Accounts List */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {ACCOUNT_IDS.map((id) => {
                  const selected = activeAccountId === id;
                  const configured = Boolean(roleAccounts[id]);
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => handleChooseAccount(id)}
                      className={`text-start p-3 rounded-xl border transition-all flex items-center justify-between gap-2 ${
                        selected
                          ? "border-[#123a63] bg-[#123a63]/5 ring-2 ring-[#123a63]/20"
                          : "border-[#dde2e8] bg-[#f8fafc] hover:bg-white hover:border-[#123a63]/40"
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm font-bold text-[#111827] truncate">
                          {getAccountLabel(id, lang)}
                        </div>
                        <div className="text-[11px] text-[#5c6877] truncate">
                          {getAccountBadge(id, lang)}
                        </div>
                      </div>
                      <span
                        className={`shrink-0 inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                          configured
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {configured && <CheckCircle2 className="w-3 h-3" />}
                        {configured
                          ? lang === "ar"
                            ? "جاهز"
                            : "Ready"
                          : lang === "ar"
                            ? "تهيئة"
                            : "Setup"}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Selected Account Password Form */}
              <div className="rounded-xl border border-[#dde2e8] bg-[#fafbfc] p-4 sm:p-5 space-y-4">
                <div className="flex items-center justify-between gap-2 border-b border-[#e5e7eb] pb-3">
                  <div>
                    <div className="text-sm font-bold text-[#123a63]">
                      {getAccountLabel(activeAccountId, lang)}
                    </div>
                    <div className="text-[11px] text-[#6b7280]">
                      {isSetup
                        ? lang === "ar"
                          ? "أول مرة لهذا الحساب: أنشئ كلمة السر الخاصة به"
                          : t.platformSetupSubtitle
                        : lang === "ar"
                          ? "أدخل كلمة السر الخاصة بهذا الحساب"
                          : t.password}
                    </div>
                  </div>
                  {roleAccounts[activeAccountId] && (
                    <button
                      type="button"
                      onClick={() => setForceSetupMode((v) => !v)}
                      className="text-[11px] font-semibold text-[#123a63] hover:underline inline-flex items-center gap-1 shrink-0"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      {isSetup
                        ? lang === "ar"
                          ? "رجوع للدخول"
                          : "Sign in"
                        : lang === "ar"
                          ? "إعادة تهيئة"
                          : "Reset"}
                    </button>
                  )}
                </div>

                <form onSubmit={handleSubmit} className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-[#374151] mb-1">
                      {t.username}
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-[#6b7280] absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
                      <input
                        type="text"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        autoComplete="username"
                        required
                        className="w-full h-10 ps-9 pe-3 rounded-lg border border-[#d1d7df] bg-white text-sm text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#123a63]/20 focus:border-[#123a63]"
                      />
                    </div>
                  </div>

                  {isSetup && (
                    <div>
                      <label className="block text-xs font-semibold text-[#374151] mb-1">
                        {t.displayName}
                      </label>
                      <input
                        type="text"
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder={getAccountLabel(activeAccountId, lang)}
                        className="w-full h-10 px-3 rounded-lg border border-[#d1d7df] bg-white text-sm text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#123a63]/20 focus:border-[#123a63]"
                      />
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-semibold text-[#374151] mb-1">
                      {lang === "ar"
                        ? `كلمة السر (${getAccountLabel(activeAccountId, lang)})`
                        : t.password}
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-[#6b7280] absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
                      <input
                        type={showPwd ? "text" : "password"}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        autoComplete={isSetup ? "new-password" : "current-password"}
                        placeholder={
                          lang === "ar"
                            ? "أدخل كلمة السر الخاصة بهذا الحساب"
                            : t.password
                        }
                        required
                        className="w-full h-10 ps-9 pe-10 rounded-lg border border-[#d1d7df] bg-white text-sm text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#123a63]/20 focus:border-[#123a63]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPwd((v) => !v)}
                        aria-label={showPwd ? "Hide password" : "Show password"}
                        className="absolute top-1/2 -translate-y-1/2 end-2.5 p-1 text-[#6b7280] hover:text-[#123a63]"
                      >
                        {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {isSetup && (
                    <div>
                      <label className="block text-xs font-semibold text-[#374151] mb-1">
                        {t.confirmPassword}
                      </label>
                      <input
                        type={showPwd ? "text" : "password"}
                        value={confirmPwd}
                        onChange={(e) => setConfirmPwd(e.target.value)}
                        autoComplete="new-password"
                        required
                        className="w-full h-10 px-3 rounded-lg border border-[#d1d7df] bg-white text-sm text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#123a63]/20 focus:border-[#123a63]"
                      />
                    </div>
                  )}

                  <label className="flex items-start gap-2.5 cursor-pointer select-none pt-0.5">
                    <input
                      type="checkbox"
                      checked={remember}
                      onChange={(e) => setRemember(e.target.checked)}
                      className="mt-0.5 w-4 h-4 rounded border-[#cbd5e1] text-[#123a63] focus:ring-[#123a63]"
                    />
                    <span className="text-xs leading-snug">
                      <span className="font-semibold text-[#1f2937] block">{t.rememberOnDevice}</span>
                      <span className="text-[#6b7280]">{t.rememberHint}</span>
                    </span>
                  </label>

                  {error && (
                    <div className="rounded-lg bg-[#fef2f2] border border-[#fecaca] px-3 py-2 text-xs font-medium text-[#b91c1c]">
                      {error}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full h-11 rounded-lg bg-[#123a63] hover:bg-[#0c2845] disabled:opacity-60 text-white text-sm font-semibold transition-colors flex items-center justify-center gap-2"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>{isSetup ? t.createAccountBtn : t.signInBtn}</span>
                  </button>
                </form>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
