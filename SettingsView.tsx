import React, { useEffect, useState } from "react";
import { Cloud, Globe, KeyRound, LogOut, RefreshCw, RotateCcw, Save } from "lucide-react";
import { Dictionary } from "../i18n";
import { getBuildingDisplayName } from "../store/useAppStore";
import { BuildingData, BuildingId, GlobalSettings, Lang } from "../types";
import { formatDateTime } from "../utils/months";

interface SettingsViewProps {
  t: Dictionary;
  lang: Lang;
  building: BuildingData;
  settings: GlobalSettings;
  lastCloudSyncAt?: string;
  queueCount: number;
  isOnline: boolean;
  onChangeLang: (lang: Lang) => void;
  onUpdateSettings: (patch: Partial<GlobalSettings>) => void;
  onUpdateBuildingMonthConfig: (
    buildingId: BuildingId,
    month: string,
    monthlyFee: number,
    openingBalanceOverride?: number | null,
    baseOpeningBalance?: number
  ) => void;
  onOpenChangePassword: () => void;
  onSignOut: () => void;
  onSyncNow: () => Promise<{ ok: boolean; queued: boolean; synced: number; remaining: number }>;
  onToast: (msg: string) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  t,
  lang,
  building,
  settings,
  lastCloudSyncAt,
  queueCount,
  isOnline,
  onChangeLang,
  onUpdateSettings,
  onUpdateBuildingMonthConfig,
  onOpenChangePassword,
  onSignOut,
  onSyncNow,
  onToast,
}) => {
  const [activeMonth, setActiveMonth] = useState(settings.activeMonth);
  const [defaultFee, setDefaultFee] = useState(String(settings.defaultMonthlyFee));
  const [baseOpening, setBaseOpening] = useState(String(building.baseOpeningBalance));
  const [monthOverride, setMonthOverride] = useState(
    building.monthConfigs[settings.activeMonth]?.openingBalanceOverride != null
      ? String(building.monthConfigs[settings.activeMonth]?.openingBalanceOverride)
      : ""
  );
  const [autoOpenReceipt, setAutoOpenReceipt] = useState(settings.autoOpenReceiptModal);
  const [delinquencyStart, setDelinquencyStart] = useState(settings.delinquencyStartMonth);
  const [threshold, setThreshold] = useState(String(settings.elevatorAlertThreshold));
  const [showAllMonths, setShowAllMonths] = useState(settings.showAllMonths);
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    setActiveMonth(settings.activeMonth);
    setDefaultFee(String(settings.defaultMonthlyFee));
    setBaseOpening(String(building.baseOpeningBalance));
    const ov = building.monthConfigs[settings.activeMonth]?.openingBalanceOverride;
    setMonthOverride(ov !== undefined && ov !== null ? String(ov) : "");
    setAutoOpenReceipt(settings.autoOpenReceiptModal);
    setDelinquencyStart(settings.delinquencyStartMonth);
    setThreshold(String(settings.elevatorAlertThreshold));
    setShowAllMonths(settings.showAllMonths);
  }, [building, settings]);

  const cfg = window.CloudSync?.getConfig() || { apiKey: "", projectId: "citeaadl-200", authDomain: "" };
  const cloudConfigured = Boolean(window.CloudSync?.isConfigured());
  const samplePaths = window.CloudSync?.getPaths();

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const feeVal = Math.max(0, Number(defaultFee) || 0);
    const openVal = Number(baseOpening) || 0;
    const threshVal = Math.max(1, Number(threshold) || 3);
    const overrideVal = monthOverride.trim() === "" ? null : Number(monthOverride);

    onUpdateSettings({
      activeMonth: activeMonth || "2026-12",
      defaultMonthlyFee: feeVal,
      defaultOpeningBalance: openVal,
      autoOpenReceiptModal: autoOpenReceipt,
      delinquencyStartMonth: delinquencyStart || "2027-01",
      elevatorAlertThreshold: threshVal,
      showAllMonths,
    });
    onUpdateBuildingMonthConfig(
      building.id,
      activeMonth || "2026-12",
      feeVal,
      overrideVal !== null && Number.isFinite(overrideVal) ? overrideVal : null,
      openVal
    );
    onToast(t.settings.savedToast);
  };

  const handleSync = async () => {
    setSyncing(true);
    try {
      const res = await onSyncNow();
      onToast(res.ok ? t.settings.syncSuccess : t.settings.syncQueued);
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#123a63]">{t.settings.title}</h1>
        <p className="text-xs text-[#5c6877] mt-1">
          {getBuildingDisplayName(building.id, lang)} · {settings.activeMonth}
        </p>
      </div>

      {/* Month Settings Form */}
      <form
        onSubmit={handleSave}
        className="bg-white border border-[#dde2e8] rounded-xl p-5 sm:p-6 space-y-5"
      >
        <h2 className="text-base font-bold text-[#111827] pb-3 border-b border-[#eaedf2]">
          {t.settings.monthSettingsTitle}
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#374151] mb-1.5">
              {t.settings.selectedMonth}
            </label>
            <input
              type="month"
              value={activeMonth}
              onChange={(e) => setActiveMonth(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-[#d1d7df] font-mono tabular-nums text-sm focus:outline-none focus:border-[#123a63]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#374151] mb-1.5">
              {t.settings.monthlyFee}
            </label>
            <input
              type="number"
              min="0"
              step="50"
              value={defaultFee}
              onChange={(e) => setDefaultFee(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-[#d1d7df] font-mono tabular-nums text-sm focus:outline-none focus:border-[#123a63]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#374151] mb-1.5">
              {t.settings.buildingOpeningBalance}
            </label>
            <input
              type="number"
              step="100"
              value={baseOpening}
              onChange={(e) => setBaseOpening(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-[#d1d7df] font-mono tabular-nums text-sm focus:outline-none focus:border-[#123a63]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#374151] mb-1.5">
              {t.settings.delinquencyStart}
            </label>
            <input
              type="month"
              value={delinquencyStart}
              onChange={(e) => setDelinquencyStart(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-[#d1d7df] font-mono tabular-nums text-sm focus:outline-none focus:border-[#123a63]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#374151] mb-1.5">
              {t.settings.elevatorThreshold}
            </label>
            <input
              type="number"
              min="1"
              max="12"
              value={threshold}
              onChange={(e) => setThreshold(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-[#d1d7df] font-mono tabular-nums text-sm focus:outline-none focus:border-[#123a63]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#374151] mb-1.5">
              {t.settings.monthOverrideLabel}
            </label>
            <div className="flex items-center gap-2">
              <input
                type="number"
                value={monthOverride}
                onChange={(e) => setMonthOverride(e.target.value)}
                placeholder="—"
                className="flex-1 h-10 px-3 rounded-lg border border-[#d1d7df] font-mono tabular-nums text-sm focus:outline-none focus:border-[#123a63]"
              />
              {monthOverride.trim() !== "" && (
                <button
                  type="button"
                  title={t.settings.resetOverride}
                  onClick={() => setMonthOverride("")}
                  className="h-10 px-2.5 rounded-lg border border-[#d1d7df] text-[#4b5563] hover:text-[#123a63] hover:bg-[#f8fafc]"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              )}
            </div>
            <p className="text-[11px] text-[#6b7280] mt-1">{t.settings.monthOverrideHint}</p>
          </div>
        </div>

        <div className="pt-2 space-y-3 border-t border-[#eaedf2]">
          <label className="flex items-center gap-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={autoOpenReceipt}
              onChange={(e) => setAutoOpenReceipt(e.target.checked)}
              className="w-4 h-4 rounded border-[#cbd5e1] text-[#123a63] focus:ring-[#123a63]"
            />
            <span className="text-sm text-[#1f2937]">{t.settings.autoOpenReceipt}</span>
          </label>

          <label className="flex items-center gap-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={showAllMonths}
              onChange={(e) => setShowAllMonths(e.target.checked)}
              className="w-4 h-4 rounded border-[#cbd5e1] text-[#123a63] focus:ring-[#123a63]"
            />
            <span className="text-sm text-[#1f2937]">{t.settings.showAllMonths}</span>
          </label>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            className="px-5 py-2.5 rounded-lg bg-[#123a63] hover:bg-[#0c2845] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors"
          >
            <Save className="w-4 h-4" />
            <span>{t.settings.saveSettings}</span>
          </button>
        </div>
      </form>

      {/* Language & Security Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white border border-[#dde2e8] rounded-xl p-5 space-y-4">
          <div className="flex items-center gap-2 text-[#123a63]">
            <Globe className="w-4 h-4" />
            <h2 className="text-base font-bold">{t.settings.languageTitle}</h2>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {(["ar", "fr", "en"] as Lang[]).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => onChangeLang(code)}
                className={`py-2.5 px-3 rounded-lg text-sm font-semibold border transition-colors ${
                  lang === code
                    ? "bg-[#123a63] text-white border-[#123a63]"
                    : "bg-[#f8fafc] text-[#374151] border-[#d1d7df] hover:border-[#123a63]"
                }`}
              >
                {code === "ar" ? "العربية" : code === "fr" ? "Français" : "English"}
              </button>
            ))}
          </div>
        </div>

        <div className="bg-white border border-[#dde2e8] rounded-xl p-5 space-y-4">
          <div className="flex items-center gap-2 text-[#123a63]">
            <KeyRound className="w-4 h-4" />
            <h2 className="text-base font-bold">{t.settings.securityTitle}</h2>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onOpenChangePassword}
              className="px-4 py-2.5 rounded-lg bg-[#123a63] hover:bg-[#0c2845] text-white text-xs font-semibold inline-flex items-center gap-2"
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>{t.changePasswordBtn}</span>
            </button>
            <button
              type="button"
              onClick={onSignOut}
              className="px-4 py-2.5 rounded-lg border border-[#d1d7df] hover:bg-[#fef2f2] hover:text-[#b91c1c] hover:border-[#fecaca] text-[#374151] text-xs font-semibold inline-flex items-center gap-2 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{t.signOutBtn}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Firebase Auth / Firestore Cloud Sync Panel */}
      <div className="bg-white border border-[#dde2e8] rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#eaedf2]">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2 text-[#123a63]">
              <Cloud className="w-4 h-4" />
              <h2 className="text-base font-bold">{t.settings.cloudTitle}</h2>
            </div>
            <p className="text-xs text-[#5c6877]">{t.settings.cloudSubtitle}</p>
          </div>

          <button
            type="button"
            onClick={handleSync}
            disabled={syncing}
            className="px-4 py-2 rounded-lg bg-[#123a63] hover:bg-[#0c2845] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 self-start sm:self-center whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? "animate-spin" : ""}`} />
            <span>{t.settings.syncNow}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <div>
            <div className="text-[#6b7280]">{t.settings.cloudProject}</div>
            <div className="mt-1 font-mono font-semibold text-[#111827]">{cfg.projectId}</div>
          </div>
          <div>
            <div className="text-[#6b7280]">{t.common.status}</div>
            <div className={`mt-1 font-semibold ${cloudConfigured ? "text-[#15803d]" : "text-[#b45309]"}`}>
              {cloudConfigured ? t.settings.cloudConfigured : t.settings.cloudLocalOnly}
            </div>
          </div>
          <div>
            <div className="text-[#6b7280]">{t.settings.cloudQueueCount}</div>
            <div className="mt-1 font-mono tabular-nums font-semibold text-[#111827]">{queueCount}</div>
          </div>
          <div>
            <div className="text-[#6b7280]">{t.settings.lastSync}</div>
            <div className="mt-1 font-mono tabular-nums text-[#111827]">
              {lastCloudSyncAt ? formatDateTime(lastCloudSyncAt, lang) : isOnline ? t.settings.onlineLabel : t.settings.offlineLabel}
            </div>
          </div>
        </div>

        {samplePaths && (
          <div className="bg-[#f8fafc] border border-[#eaedf2] rounded-lg p-3.5 space-y-1.5">
            <div className="text-xs font-semibold text-[#374151]">{t.settings.cloudPathsTitle}</div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-1 font-mono text-[11px] text-[#4b5563]" dir="ltr">
              <div>{samplePaths.monthConfig(building.id, activeMonth)}</div>
              <div>{samplePaths.payment(building.id, activeMonth, "{id}")}</div>
              <div>{samplePaths.expense(building.id, activeMonth, "{id}")}</div>
              <div>{samplePaths.receipt(building.id, activeMonth, "{id}")}</div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
