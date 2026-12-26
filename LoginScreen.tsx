import React, { useEffect, useState } from "react";
import {
  ArrowRight,
  Building2,
  Eye,
  EyeOff,
  KeyRound,
  Landmark,
  Lock,
  ShieldCheck,
  User,
  Wrench,
} from "lucide-react";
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

function getRoleIcon(accountId: AccountId) {
  const role = ACCOUNT_META[accountId].role;
  if (role === "tech_coordinator") return Wrench;
  if (role === "president") return Landmark;
  return Building2;
}

const AppBrandIcon: React.FC<{
  alt: string;
  wrapperClassName: string;
  imgClassName: string;
  fallbackIconClassName: string;
}> = ({ alt, wrapperClassName, imgClassName, fallbackIconClassName }) => {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div className={wrapperClassName}>
        <Building2 className={fallbackIconClassName} />
      </div>
    );
  }

  return (
    <div className={wrapperClassName}>
      <img
        src="/icon.svg"
        alt={alt}
        className={imgClassName}
        onError={() => setFailed(true)}
      />
    </div>
  );
};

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
  // خطوة العرض: false = قائمة اختيار الدور/العمارة، true = بطاقة تسجيل الدخول
  const [showLoginForm, setShowLoginForm] = useState(false);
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
    setShowLoginForm(true);
  };

  const handleBackToList = () => {
    setError("");
    setPassword("");
    setShowLoginForm(false);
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
    <div className="min-h-screen bg-[#f4f6f9] text-slate-900 flex flex-col">
      {/* Top Bar */}
      <header className="w-full max-w-md mx-auto px-4 pt-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <AppBrandIcon
            alt={t.appName}
            wrapperClassName="w-8 h-8 rounded-lg bg-[#0f2942] flex items-center justify-center shrink-0"
            imgClassName="w-8 h-8 rounded-lg"
            fallbackIconClassName="w-4 h-4 text-[#e5c16a]"
          />
          <span className="font-bold text-sm text-[#0f2942]">{t.appName}</span>
        </div>
        <PWAInstallButton t={t} variant="light" />
      </header>

      <main className="flex-1 flex flex-col items-center justify-center px-4 py-6 pb-32">
        {!showLoginForm ? (
          /* ===================== الخطوة 1: شاشة اختيار الدور / العمارة ===================== */
          <div className="w-full max-w-md space-y-5">
            <div className="text-center space-y-2">
              <AppBrandIcon
                alt={t.appName}
                wrapperClassName="w-16 h-16 mx-auto rounded-2xl bg-[#0f2942] shadow-md flex items-center justify-center p-2"
                imgClassName="w-12 h-12 rounded-xl"
                fallbackIconClassName="w-8 h-8 text-[#e5c16a]"
              />
              <h1 className="text-xl font-bold text-[#0f2942]">
                {lang === "ar"
                  ? "منصة صناديق العمارات"
                  : lang === "fr"
                    ? "Plateforme des caisses"
                    : "Buildings Fund Platform"}
              </h1>
              <p className="text-xs text-slate-500">
                {lang === "ar"
                  ? "اختر الدخول المناسب ثم أدخل اسم المستخدم وكلمة السر."
                  : lang === "fr"
                    ? "Choisissez votre accès puis saisissez vos identifiants."
                    : "Select your role, then enter your username and password."}
              </p>
            </div>

            <div className="space-y-2.5">
              {ACCOUNT_IDS.map((id) => {
                const Icon = getRoleIcon(id);
                const role = ACCOUNT_META[id].role;
                const configured = Boolean(roleAccounts[id]);
                const isCoordinator = role === "tech_coordinator";

                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => handleChooseAccount(id)}
                    className={`w-full px-4 py-3.5 rounded-xl border transition-all flex items-center justify-between gap-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)] ${
                      isCoordinator
                        ? "bg-[#fef9e7] border-[#e5c16a] hover:bg-[#fcf3cf]"
                        : configured
                          ? "bg-white border-[#0f2942]/25 hover:border-[#0f2942] hover:bg-slate-50"
                          : "bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                          isCoordinator
                            ? "bg-[#e5c16a]/25 text-[#0f2942]"
                            : configured
                              ? "bg-[#0f2942]/10 text-[#0f2942]"
                              : "bg-slate-100 text-slate-400"
                        }`}
                      >
                        <Icon className="w-5 h-5" />
                      </div>
                      <span
                        className={`text-sm font-bold truncate ${
                          configured || isCoordinator ? "text-[#0f2942]" : "text-slate-600"
                        }`}
                      >
                        {getAccountLabel(id, lang)}
                      </span>
                    </div>

                    {!configured && (
                      <span className="shrink-0 text-[11px] font-medium text-slate-400">
                        {lang === "ar"
                          ? "غير مفعّلة"
                          : lang === "fr"
                            ? "Non activé"
                            : "Not set"}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* أزرار تبديل اللغة في الأسفل */}
            <div className="flex items-center justify-center gap-2 pt-2 pb-6">
              {(["ar", "fr", "en"] as Lang[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => onChangeLang(code)}
                  className={`px-4 py-2 rounded-lg border text-xs font-semibold transition-colors ${
                    lang === code
                      ? "bg-[#0f2942] text-white border-[#0f2942]"
                      : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  {code === "ar" ? "العربية" : code === "fr" ? "Français" : "English"}
                </button>
              ))}
            </div>
          </div>
        ) : (
          /* ===================== الخطوة 2: بطاقة تسجيل الدخول المخصصة ===================== */
          <div className="w-full max-w-sm bg-white border border-slate-200 rounded-2xl shadow-lg overflow-hidden">
            {/* شريط الهوية العلوي */}
            <div className="bg-[#0f2942] border-b-4 border-[#e5c16a] px-5 py-4 text-center text-white">
              <div className="font-bold text-base">
                {lang === "ar"
                  ? "حي عدل - ثنية الحد"
                  : lang === "fr"
                    ? "Cité AADL - Théniet El Had"
                    : "AADL Cite - Theniet El Had"}
              </div>
              <div className="text-[11px] text-white/80 mt-0.5">
                {lang === "ar"
                  ? "المصلحة الإدارية لتسيير صندوق العمارة"
                  : t.appSubtitle}
              </div>
            </div>

            <div className="p-6 space-y-5">
              <div className="text-center space-y-2">
                <AppBrandIcon
                  alt={t.appName}
                  wrapperClassName="w-14 h-14 mx-auto rounded-2xl bg-[#0f2942] flex items-center justify-center shadow-sm"
                  imgClassName="w-10 h-10 rounded-lg"
                  fallbackIconClassName="w-7 h-7 text-[#e5c16a]"
                />
                <h2 className="text-lg font-bold text-[#0f2942]">
                  {lang === "ar"
                    ? `تسجيل الدخول - ${getAccountLabel(activeAccountId, lang)}`
                    : `${getAccountLabel(activeAccountId, lang)}`}
                </h2>
                <p className="text-xs text-slate-500">
                  {isSetup
                    ? lang === "ar"
                      ? "تهيئة كلمة السر لأول مرة على هذا الجهاز"
                      : t.platformSetupSubtitle
                    : lang === "ar"
                      ? "أدخل اسم المستخدم وكلمة السر."
                      : "Enter your username and password."}
                </p>
              </div>

              {roleAccounts[activeAccountId] && (
                <div className="flex justify-center">
                  <button
                    type="button"
                    onClick={() => setForceSetupMode((v) => !v)}
                    className="text-xs font-medium text-slate-600 hover:text-[#0f2942] inline-flex items-center gap-1 px-2.5 py-1 rounded-lg hover:bg-slate-100 transition-colors"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    {isSetup
                      ? lang === "ar"
                        ? "العودة لتسجيل الدخول"
                        : "Back to sign in"
                      : lang === "ar"
                        ? "إعادة تهيئة محلية"
                        : "Reset local"}
                  </button>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-3.5">
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder={t.username}
                    autoComplete="username"
                    autoCapitalize="off"
                    autoCorrect="off"
                    required
                    className="w-full h-11 ps-10 pe-3.5 rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0f2942]/15 focus:border-[#0f2942] focus:bg-white transition-all"
                  />
                </div>

                {isSetup && (
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder={t.displayName}
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0f2942]/15 focus:border-[#0f2942] focus:bg-white transition-all"
                  />
                )}

                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
                  <input
                    type={showPwd ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={t.password}
                    autoComplete={isSetup ? "new-password" : "current-password"}
                    autoCapitalize="off"
                    autoCorrect="off"
                    required
                    className="w-full h-11 ps-10 pe-10 rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0f2942]/15 focus:border-[#0f2942] focus:bg-white transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPwd((v) => !v)}
                    aria-label={showPwd ? "Hide password" : "Show password"}
                    className="absolute top-1/2 -translate-y-1/2 end-3 p-1 text-slate-400 hover:text-slate-700"
                  >
                    {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>

                {isSetup && (
                  <input
                    type={showPwd ? "text" : "password"}
                    value={confirmPwd}
                    onChange={(e) => setConfirmPwd(e.target.value)}
                    placeholder={t.confirmPassword}
                    autoComplete="new-password"
                    autoCapitalize="off"
                    autoCorrect="off"
                    required
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0f2942]/15 focus:border-[#0f2942] focus:bg-white transition-all"
                  />
                )}

                {!isSetup && (
                  <div className="flex items-center justify-between text-xs pt-0.5">
                    <label className="flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={remember}
                        onChange={(e) => setRemember(e.target.checked)}
                        className="w-3.5 h-3.5 rounded border-slate-300 text-[#0f2942] focus:ring-[#0f2942]"
                      />
                      <span className="text-slate-600">{t.rememberOnDevice}</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowResetModal(true)}
                      className="font-medium text-[#0f2942] hover:underline"
                    >
                      {lang === "ar"
                        ? "نسيت كلمة المرور؟"
                        : lang === "fr"
                          ? "Mot de passe oublié ?"
                          : "Forgot password?"}
                    </button>
                  </div>
                )}

                {error && (
                  <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-medium text-rose-700 text-center">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full h-11 rounded-xl bg-[#0f2942] hover:bg-[#163a5c] disabled:opacity-60 text-white text-sm font-bold transition-colors flex items-center justify-center gap-2 shadow-sm"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>{isSetup ? t.createAccountBtn : lang === "ar" ? "دخول" : t.signInBtn}</span>
                </button>

                <button
                  type="button"
                  onClick={handleBackToList}
                  className="w-full h-11 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[#0f2942] text-sm font-semibold transition-colors flex items-center justify-center gap-2"
                >
                  <ArrowRight className="w-4 h-4" />
                  <span>{lang === "ar" ? "الرئيسية" : lang === "fr" ? "Accueil" : "Home"}</span>
                </button>
              </form>
            </div>
          </div>
        )}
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
