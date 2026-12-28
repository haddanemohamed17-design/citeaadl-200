import React, { useState } from "react";
import { Download, Smartphone, X } from "lucide-react";
import { Dictionary } from "./i18n";
import { usePWAInstall } from "./usePWAInstall";

interface PWAInstallButtonProps {
  t: Dictionary;
  variant?: "dark" | "light";
  showFallbackGuide?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  t,
  variant = "dark",
  showFallbackGuide = false,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  const baseCls =
    variant === "dark"
      ? "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0"
      : "inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0f2942] hover:bg-[#163a5c] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0";

  if (isInstallable) {
    return (
      <button type="button" onClick={install} className={baseCls}>
        <Download className="w-3.5 h-3.5" />
        <span>{t.settings.installApp || "تثبيت التطبيق"}</span>
      </button>
    );
  }

  if (isIOS || showFallbackGuide) {
    return (
      <>
        <button type="button" onClick={() => setShowGuide(true)} className={baseCls}>
          <Smartphone className="w-3.5 h-3.5" />
          <span>{isIOS ? t.settings.installIOS : "طريقة تثبيت التطبيق"}</span>
        </button>

        {showGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 no-print"
            onClick={() => setShowGuide(false)}
          >
            <div
              className="w-full max-w-sm bg-white rounded-xl border border-[#dde2e8] p-5 shadow-xl space-y-3 text-right"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b pb-2">
                <h3 className="text-sm font-bold text-[#123a63]">تثبيت التطبيق على الهاتف</h3>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  className="p-1 rounded-lg text-slate-500 hover:bg-slate-100"
                  aria-label="إغلاق"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="text-xs text-[#374151] space-y-2 leading-relaxed">
                <p>
                  <strong>آيفون (Safari):</strong> اضغط زر المشاركة ثم اختر{" "}
                  <strong>«إضافة إلى الشاشة الرئيسية»</strong>.
                </p>
                <p>
                  <strong>أندرويد (Chrome):</strong> افتح القائمة (⋮) ثم اختر{" "}
                  <strong>«تثبيت التطبيق»</strong> أو <strong>«إضافة إلى الشاشة الرئيسية»</strong>.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="w-full py-2 rounded-lg bg-[#123a63] text-white text-xs font-semibold hover:bg-[#0c2845]"
              >
                {t.settings.close || "إغلاق"}
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
