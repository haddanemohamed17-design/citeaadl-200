import React, { useEffect, useState } from "react";
import { Building2, Eye, EyeOff, Lock, ShieldCheck, User } from "lucide-react";
import { Dictionary } from "../i18n";
import { AuthAccount, Lang } from "../types";
import { PWAInstallButton } from "./PWAInstallButton";

interface LoginScreenProps {
  t: Dictionary;
  lang: Lang;
  onChangeLang: (lang: Lang) => void;
  authAccount: AuthAccount | null;
  prefill: { username: string; password: string };
  rememberedEnabled: boolean;
  onSetup: (username: string, password: string, displayName: string, remember: boolean) => Promise<{ ok: boolean }>;
  onSignIn: (username: string, password: string, remember: boolean) => Promise<{ ok: boolean; error?: string }>;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  t,
  lang,
  onChangeLang,
  authAccount,
  prefill,
  rememberedEnabled,
  onSetup,
  onSignIn,
}) => {
  const isSetup = !authAccount;
  const [username, setUsername] = useState(prefill.username || (isSetup ? "admin" : ""));
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState(prefill.password || "");
  const [confirmPwd, setConfirmPwd] = useState("");
  const [remember, setRemember] = useState(rememberedEnabled || false);
  const [showPwd, setShowPwd] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!isSetup && prefill.username) {
      setUsername(prefill.username);
      if (prefill.password) setPassword(prefill.password);
    }
  }, [isSetup, prefill.username, prefill.password]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    const cleanUser = username.trim();
    if (!cleanUser) {
      setError(t.usernameRequiredMsg);
      return;
    }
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
        await onSetup(cleanUser, password, displayName.trim() || cleanUser, remember);
      } else {
        const res = await onSignIn(cleanUser, password, remember);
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
                  {t.appSubtitle}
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

          {/* Form panel */}
          <div className="lg:col-span-7 p-8 sm:p-10 flex flex-col justify-center">
            <div className="max-w-md w-full mx-auto space-y-6">
              <div className="space-y-1.5">
                <h2 className="text-xl font-bold text-[#123a63]">
                  {isSetup ? t.platformSetupTitle : t.platformTitle}
                </h2>
                <p className="text-sm text-[#5c6877]">
                  {isSetup ? t.platformSetupSubtitle : t.appSubtitle}
                </p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[#374151] mb-1.5">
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
                      className="w-full h-11 ps-9 pe-3 rounded-lg border border-[#d1d7df] bg-[#f8fafc] text-sm text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#123a63]/20 focus:border-[#123a63] focus:bg-white transition-colors"
                    />
                  </div>
                </div>

                {isSetup && (
                  <div>
                    <label className="block text-xs font-semibold text-[#374151] mb-1.5">
                      {t.displayName}
                    </label>
                    <input
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder={lang === "ar" ? "مثال: مسؤول صندوق العمارات" : "Ex: Gestionnaire"}
                      className="w-full h-11 px-3 rounded-lg border border-[#d1d7df] bg-[#f8fafc] text-sm text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#123a63]/20 focus:border-[#123a63] focus:bg-white transition-colors"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-[#374151] mb-1.5">
                    {t.password}
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#6b7280] absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
                    <input
                      type={showPwd ? "text" : "password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete={isSetup ? "new-password" : "current-password"}
                      required
                      className="w-full h-11 ps-9 pe-10 rounded-lg border border-[#d1d7df] bg-[#f8fafc] text-sm text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#123a63]/20 focus:border-[#123a63] focus:bg-white transition-colors"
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
                    <label className="block text-xs font-semibold text-[#374151] mb-1.5">
                      {t.confirmPassword}
                    </label>
                    <input
                      type={showPwd ? "text" : "password"}
                      value={confirmPwd}
                      onChange={(e) => setConfirmPwd(e.target.value)}
                      autoComplete="new-password"
                      required
                      className="w-full h-11 px-3 rounded-lg border border-[#d1d7df] bg-[#f8fafc] text-sm text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#123a63]/20 focus:border-[#123a63] focus:bg-white transition-colors"
                    />
                  </div>
                )}

                <label className="flex items-start gap-2.5 cursor-pointer select-none pt-1">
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
                  <div className="rounded-lg bg-[#fef2f2] border border-[#fecaca] px-3 py-2.5 text-xs font-medium text-[#b91c1c]">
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
  );
};
