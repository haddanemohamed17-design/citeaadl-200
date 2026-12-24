import React, { useEffect, useState } from "react";
import { Building2, CheckCircle2, Eye, EyeOff, KeyRound, Lock, ShieldCheck, User } from "lucide-react";
import { Dictionary } from "./i18n";
import { AccountId, AuthAccount, Lang, RoleAccountsMap } from "./types";
import { ACCOUNT_IDS, ACCOUNT_META } from "./useAppStore";
import { PWAInstallButton } from "./PWAInstallButton";
import { ForgotPasswordModal } from "./ForgotPasswordModal";
import { sendManagerPasswordReset } from "./authReset";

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
  onFirebaseSignIn?: (
    email: string,
    password: string,
    remember: boolean,
    accountId: AccountId
  ) => Promise<{ ok: boolean; error?: string }>;
  onSendResetEmail?: (email: string) => Promise<void>;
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
  onFirebaseSignIn,
  onSendResetEmail,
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
  const [showResetModal, setShowResetModal] = useState(false);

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
        const res = onFirebaseSignIn
          ? await onFirebaseSignIn(cleanUser, password, remember, activeAccountId)
          : await onSignIn(cleanUser, password, remember, activeAccountId);
        if (!res.ok) {
          setError(res.error || t.invalidCredentialsMsg);
        }
      }
    } finally {
      setBusy(false);
    }
  };

  const resetEmailSeed = username.includes("@") ? username.trim() : "";

  return (
    <div className="min-h-screen bg-[#f6f7f9] text-slate-900 flex flex-col">
      {/* Top Bar */}
      <header className="w-full max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-white border border-slate-200/80 flex items-center justify-center shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
            <img src="/icon.svg" alt={t.appName} className="w-6 h-6 rounded-md" />
          </div>
          <div className="leading-tight">
            <div className="font-bold text-sm text-slate-900">{t.appName}</div>
            <div className="text-[11px] text-slate-500 hidden sm:block">{t.platformTitle}</div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <PWAInstallButton t={t} variant="light" />
          <div className="inline-flex items-center bg-white border border-slate-200/80 rounded-xl p-0.5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
            {(["ar", "fr", "en"] as Lang[]).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => onChangeLang(code)}
                className={`px-2.5 py-1 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                  lang === code
                    ? "bg-indigo-600 text-white"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {code === "ar" ? "العربية" : code === "fr" ? "FR" : "EN"}
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* Centered Modern Auth Card */}
      <main className="flex-1 flex items-center justify-center px-4 py-8">
        <div className="w-full max-w-3xl bg-white border border-slate-200/80 rounded-2xl shadow-[0_8px_30px_rgba(15,23,42,0.05)] overflow-hidden">
          <div className="px-6 sm:px-8 pt-7 pb-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-indigo-700 bg-indigo-500/10 px-2.5 py-1 rounded-full">
                <Building2 className="w-3.5 h-3.5" />
                <span>5 × 40 · 200</span>
              </div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
                {lang === "ar" ? "تسجيل الدخول إلى الصندوق" : t.platformTitle}
              </h1>
              <p className="text-xs sm:text-sm text-slate-500">{t.appSubtitle}</p>
            </div>
          </div>

          <div className="p-6 sm:p-8 grid grid-cols-1 md:grid-cols-12 gap-7">
            {/* Role Selector */}
            <div className="md:col-span-5 space-y-2.5">
              <div className="text-xs font-semibold text-slate-500 px-1">
                {lang === "ar" ? "الحسابات والأدوار" : "Roles & Accounts"}
              </div>
              <div className="space-y-1.5">
                {ACCOUNT_IDS.map((id) => {
                  const selected = activeAccountId === id;
                  const configured = Boolean(roleAccounts[id]);
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => handleChooseAccount(id)}
                      className={`w-full text-start px-3.5 py-2.5 rounded-xl border transition-all flex items-center justify-between gap-2 ${
                        selected
                          ? "border-indigo-600 bg-indigo-600 text-white shadow-sm"
                          : "border-slate-200/70 bg-slate-50/60 text-slate-800 hover:bg-slate-100/80"
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold truncate">
                          {getAccountLabel(id, lang)}
                        </div>
                        <div
                          className={`text-[10px] truncate ${
                            selected ? "text-indigo-100" : "text-slate-500"
                          }`}
                        >
                          {getAccountBadge(id, lang)}
                        </div>
                      </div>
                      <span
                        className={`shrink-0 inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-full ${
                          selected
                            ? "bg-white/15 text-white"
                            : configured
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200/70"
                              : "bg-amber-50 text-amber-700 border border-amber-200/70"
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
            </div>

            {/* Credentials Form */}
            <div className="md:col-span-7 flex flex-col justify-between">
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
                  <div>
                    <div className="text-sm font-bold text-slate-900">
                      {getAccountLabel(activeAccountId, lang)}
                    </div>
                    <div className="text-xs text-slate-500">
                      {isSetup
                        ? lang === "ar"
                          ? "تهيئة كلمة السر لأول مرة على هذا الجهاز"
                          : t.platformSetupSubtitle
                        : lang === "ar"
                          ? "أدخل بيانات الدخول الخاصة بهذا الدور"
                          : t.password}
                    </div>
                  </div>
                  {roleAccounts[activeAccountId] && (
                    <button
                      type="button"
                      onClick={() => setForceSetupMode((v) => !v)}
                      className="text-xs font-medium text-slate-600 hover:text-slate-900 inline-flex items-center gap-1 shrink-0 px-2.5 py-1.5 rounded-lg hover:bg-slate-100 transition-colors"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      {isSetup
                        ? lang === "ar"
                          ? "دخول"
                          : "Sign in"
                        : lang === "ar"
                          ? "إعادة تهيئة"
                          : "Reset"}
                    </button>
                  )}
                </div>

                <form onSubmit={handleSubmit} className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      {t.username}
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
                      <input
                        type="text"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        autoComplete="username"
                        required
                        className="w-full h-10 ps-9 pe-3 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
                      />
                    </div>
                  </div>

                  {isSetup && (
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        {t.displayName}
                      </label>
                      <input
                        type="text"
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder={getAccountLabel(activeAccountId, lang)}
                        className="w-full h-10 px-3.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
                      />
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      {t.password}
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
                      <input
                        type={showPwd ? "text" : "password"}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        autoComplete={isSetup ? "new-password" : "current-password"}
                        required
                        className="w-full h-10 ps-9 pe-10 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPwd((v) => !v)}
                        aria-label={showPwd ? "Hide password" : "Show password"}
                        className="absolute top-1/2 -translate-y-1/2 end-2.5 p-1 text-slate-400 hover:text-slate-700"
                      >
                        {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {!isSetup && (
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => setShowResetModal(true)}
                        className="text-xs font-medium text-indigo-600 hover:text-indigo-700 hover:underline transition-colors"
                      >
                        {lang === "ar"
                          ? "نسيت كلمة المرور؟"
                          : lang === "fr"
                            ? "Mot de passe oublié ?"
                            : "Forgot password?"}
                      </button>
                    </div>
                  )}

                  {isSetup && (
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        {t.confirmPassword}
                      </label>
                      <input
                        type={showPwd ? "text" : "password"}
                        value={confirmPwd}
                        onChange={(e) => setConfirmPwd(e.target.value)}
                        autoComplete="new-password"
                        required
                        className="w-full h-10 px-3.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
                      />
                    </div>
                  )}

                  <label className="flex items-start gap-2.5 cursor-pointer select-none pt-1">
                    <input
                      type="checkbox"
                      checked={remember}
                      onChange={(e) => setRemember(e.target.checked)}
                      className="mt-0.5 w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    <span className="text-xs leading-snug">
                      <span className="font-medium text-slate-800 block">{t.rememberOnDevice}</span>
                      <span className="text-slate-500">{t.rememberHint}</span>
                    </span>
                  </label>

                  {error && (
                    <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                      {error}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full h-11 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-sm font-semibold transition-colors flex items-center justify-center gap-2 shadow-xs shadow-indigo-600/20"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>{isSetup ? t.createAccountBtn : t.signInBtn}</span>
                  </button>
                </form>
              </div>
            </div>
          </div>
        </div>
      </main>

      <ForgotPasswordModal
        isOpen={showResetModal}
        initialEmail={resetEmailSeed}
        onClose={() => setShowResetModal(false)}
        onSendResetEmail={onSendResetEmail ?? sendManagerPasswordReset}
      />
    </div>
  );
};
