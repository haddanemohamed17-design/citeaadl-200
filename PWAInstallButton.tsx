import React, { useState } from "react";
import { Download } from "lucide-react";
import { Dictionary } from "../i18n";
import { usePWAInstall } from "../hooks/usePWAInstall";

interface PWAInstallButtonProps {
  t: Dictionary;
  variant?: "dark" | "light";
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ t, variant = "dark" }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  const baseCls =
    variant === "dark"
      ? "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0"
      : "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#dde2e8] hover:border-[#123a63] text-[#123a63] text-xs font-medium transition-colors whitespace-nowrap shrink-0";

  if (isInstallable) {
    return (
      <button type="button" onClick={install} className={baseCls}>
        <Download className="w-3.5 h-3.5" />
        <span>{t.settings.installApp}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button type="button" onClick={() => setShowIOSGuide(true)} className={baseCls}>
          <Download className="w-3.5 h-3.5" />
          <span>{t.settings.installIOS}</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 no-print">
            <div className="w-full max-w-sm bg-white rounded-xl border border-[#dde2e8] p-5 shadow-xl space-y-3">
              <h3 className="text-base font-bold text-[#123a63]">{t.settings.installIOS}</h3>
              <p className="text-sm text-[#374151] leading-relaxed">
                {t.settings.installIOSBody1}
                <br />
                {t.settings.installIOSBody2}
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full py-2 rounded-lg bg-[#123a63] text-white text-xs font-semibold hover:bg-[#0c2845]"
              >
                {t.settings.close}
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
