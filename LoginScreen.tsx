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
