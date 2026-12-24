import React, { useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Mail,
  X,
} from "lucide-react";
import { sendManagerPasswordReset } from "./authReset";

interface ForgotPasswordModalProps {
  isOpen: boolean;
  initialEmail?: string;
  onClose: () => void;
  onSendResetEmail?: (email: string) => Promise<void>;
}

export const ForgotPasswordModal: React.FC<ForgotPasswordModalProps> = ({
  isOpen,
  initialEmail = "",
  onClose,
  onSendResetEmail,
}) => {
  const [email, setEmail] = useState(initialEmail);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentSuccess, setSentSuccess] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setEmail(initialEmail);
      setError(null);
      setSentSuccess(false);
    }
  }, [isOpen, initialEmail]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSentSuccess(false);

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      setError("يرجى إدخال البريد الإلكتروني الخاص بحسابك.");
      return;
    }

    setIsLoading(true);
    try {
      const sender = onSendResetEmail ?? sendManagerPasswordReset;
      await sender(cleanEmail);
      setSentSuccess(true);
    } catch (err) {
      const code = (err as { code?: string })?.code ?? "";
      if (code === "auth/invalid-email") {
        setError("صيغة البريد الإلكتروني غير صحيحة.");
      } else if (code === "auth/user-not-found") {
        setError("لا يوجد حساب مسجّل بهذا البريد الإلكتروني.");
      } else if (code === "auth/network-request-failed") {
        setError("تعذّر الاتصال بالشبكة. تحقق من اتصال الإنترنت وحاول مجدداً.");
      } else if (code === "auth/too-many-requests") {
        setError("تم إرسال طلبات كثيرة. انتظر قليلاً ثم أعد المحاولة.");
      } else {
        setError(
          err instanceof Error
            ? err.message
            : "حدث خطأ أثناء إرسال رابط إعادة التعيين. حاول مرة أخرى."
        );
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
    >
      <div className="relative w-full max-w-md rounded-2xl border border-slate-700/60 bg-slate-900 p-6 text-slate-100 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="إغلاق"
          className="absolute left-4 top-4 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-slate-100"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mb-5 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-400 ring-1 ring-indigo-500/30">
            <Mail className="h-6 w-6" />
          </div>
          <h2 className="text-lg font-bold text-white">
            إعادة تعيين كلمة المرور
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            أدخل بريدك الإلكتروني المسجّل في النظام وسنرسل لك رابطاً لتعيين
            كلمة سر جديدة.
          </p>
        </div>

        {sentSuccess ? (
          <div className="space-y-4">
            <div className="flex items-start gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-sm text-emerald-300">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
              <div className="space-y-1 text-xs leading-relaxed">
                <p className="font-semibold text-emerald-200">
                  تم إرسال رابط التعيين بنجاح
                </p>
                <p>
                  تفقد صندوق الوارد لبريدك الإلكتروني{" "}
                  <span className="font-mono text-white" dir="ltr">
                    {email.trim()}
                  </span>{" "}
                  (ولا تنسَ فحص مجلد الرسائل غير المرغوب فيها Spam).
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500"
            >
              <ArrowRight className="h-4 w-4" />
              العودة إلى تسجيل الدخول
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="reset-email"
                className="mb-1.5 block text-xs font-medium text-slate-300"
              >
                البريد الإلكتروني
              </label>
              <div className="relative">
                <input
                  id="reset-email"
                  type="email"
                  dir="ltr"
                  autoComplete="email"
                  placeholder="name@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={isLoading}
                  className="w-full rounded-xl border border-slate-700 bg-slate-800/80 px-4 py-2.5 pr-10 text-left text-sm text-white placeholder-slate-500 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 disabled:opacity-60"
                />
                <Mail className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              </div>
            </div>

            {error && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-600/20 transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  جارٍ الإرسال...
                </>
              ) : (
                "إرسال رابط إعادة التعيين"
              )}
            </button>

            <button
              type="button"
              onClick={onClose}
              disabled={isLoading}
              className="w-full rounded-xl border border-slate-700 bg-transparent px-4 py-2 text-xs font-medium text-slate-300 transition hover:bg-slate-800 hover:text-white"
            >
              إلغاء
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
