import React, { useMemo, useState } from "react";
import {
  Cloud,
  Copy,
  Download,
  FileText,
  MessageCircle,
  Printer,
  RefreshCw,
  Upload,
} from "lucide-react";
import { Dictionary } from "../i18n";
import { getBuildingDisplayName } from "../store/useAppStore";
import {
  AppDatabase,
  BuildingData,
  GlobalSettings,
  Lang,
} from "../types";
import {
  BUILDING_IDS,
  computeAnnualSummary,
  computeBuildingMonthSummary,
  computeTotalsSummary,
} from "../utils/finance";
import { formatCurrency, formatMonthLabel } from "../utils/months";
import { buildStatementWhatsAppMessage, buildWhatsAppUrl } from "../utils/whatsapp";

interface StatementsViewProps {
  t: Dictionary;
  lang: Lang;
  db: AppDatabase;
  building: BuildingData;
  settings: GlobalSettings;
  queueCount: number;
  onPrintStatement: (allBuildings: boolean) => void;
  onExportBackup: () => string;
  onImportBackup: (text: string) => { ok: boolean };
  onSyncBackup: () => Promise<{ ok: boolean; queued: boolean; synced: number; remaining: number }>;
  onToast: (msg: string) => void;
}

export const StatementsView: React.FC<StatementsViewProps> = ({
  t,
  lang,
  db,
  building,
  settings,
  queueCount,
  onPrintStatement,
  onExportBackup,
  onImportBackup,
  onSyncBackup,
  onToast,
}) => {
  const [tab, setTab] = useState<"monthly" | "annual" | "backup">("monthly");
  const [allBuildings, setAllBuildings] = useState(false);
  const [selectedYear, setSelectedYear] = useState<number>(2026);
  const [backupText, setBackupText] = useState("");
  const [restoreText, setRestoreText] = useState("");
  const [syncing, setSyncing] = useState(false);

  const bName = getBuildingDisplayName(building.id, lang);

  const monthlySummary = useMemo(() => {
    if (allBuildings) {
      const all = BUILDING_IDS.map((id) =>
        computeBuildingMonthSummary(db.buildings[id], settings.activeMonth, settings)
      );
      return computeTotalsSummary(all, settings.activeMonth);
    }
    return computeBuildingMonthSummary(building, settings.activeMonth, settings);
  }, [allBuildings, db.buildings, building, settings]);

  const waStatementMsg = useMemo(
    () => buildStatementWhatsAppMessage(monthlySummary, bName, lang, allBuildings),
    [monthlySummary, bName, lang, allBuildings]
  );

  const waUrl = useMemo(() => buildWhatsAppUrl(waStatementMsg), [waStatementMsg]);

  const annualRows = useMemo(() => {
    const scopeBuildings = allBuildings ? BUILDING_IDS.map((id) => db.buildings[id]) : [building];
    return computeAnnualSummary(scopeBuildings, selectedYear, settings);
  }, [allBuildings, db.buildings, building, selectedYear, settings]);

  const annualTotals = useMemo(() => {
    const subscriptions = annualRows.reduce((s, r) => s + r.subscriptions, 0);
    const expenses = annualRows.reduce((s, r) => s + r.expenses, 0);
    return {
      opening: annualRows[0]?.previousBalance || 0,
      subscriptions,
      expenses,
      net: subscriptions - expenses,
      closing: annualRows[annualRows.length - 1]?.closingBalance || 0,
    };
  }, [annualRows]);

  const handleCopyStatement = async () => {
    try {
      await navigator.clipboard.writeText(waStatementMsg);
      onToast(t.receipts.textCopied);
    } catch {
      const el = document.createElement("textarea");
      el.value = waStatementMsg;
      document.body.appendChild(el);
      el.select();
      document.execCommand("copy");
      document.body.removeChild(el);
      onToast(t.receipts.textCopied);
    }
  };

  const handleGenerateBackup = () => {
    const text = onExportBackup();
    setBackupText(text);
  };

  const handleCopyBackup = async () => {
    const content = backupText || onExportBackup();
    setBackupText(content);
    try {
      await navigator.clipboard.writeText(content);
      onToast(t.statements.backupCopied);
    } catch {
      const el = document.createElement("textarea");
      el.value = content;
      document.body.appendChild(el);
      el.select();
      document.execCommand("copy");
      document.body.removeChild(el);
      onToast(t.statements.backupCopied);
    }
  };

  const handleDownloadJson = () => {
    const content = backupText || onExportBackup();
    setBackupText(content);
    const blob = new Blob([content], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `sandouk-aadl-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleRestore = () => {
    const res = onImportBackup(restoreText);
    if (res.ok) {
      setRestoreText("");
      onToast(t.statements.restoreSuccess);
    } else {
      onToast(t.statements.restoreError);
    }
  };

  const handleSyncBackup = async () => {
    setSyncing(true);
    try {
      const res = await onSyncBackup();
      onToast(res.ok ? t.settings.syncSuccess : t.settings.syncQueued);
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#123a63]">{t.statements.title}</h1>
          <p className="text-xs text-[#5c6877] mt-1">
            {allBuildings ? t.buildingsTotalRow : bName} · {formatMonthLabel(settings.activeMonth, lang)}
          </p>
        </div>

        {/* Scope switch */}
        {tab !== "backup" && (
          <div className="inline-flex items-center p-1 bg-white border border-[#dde2e8] rounded-lg self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setAllBuildings(false)}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold ${
                !allBuildings ? "bg-[#123a63] text-white" : "text-[#4b5563]"
              }`}
            >
              {bName}
            </button>
            <button
              type="button"
              onClick={() => setAllBuildings(true)}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold ${
                allBuildings ? "bg-[#123a63] text-white" : "text-[#4b5563]"
              }`}
            >
              {t.statements.scopeAll}
            </button>
          </div>
        )}
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex items-center gap-1 p-1 bg-white border border-[#dde2e8] rounded-xl overflow-x-auto w-fit max-w-full">
        <button
          type="button"
          onClick={() => setTab("monthly")}
          className={`px-4 py-2 rounded-lg text-xs font-semibold whitespace-nowrap ${
            tab === "monthly" ? "bg-[#123a63] text-white" : "text-[#4b5563] hover:text-[#111827]"
          }`}
        >
          {t.statements.monthlyTab}
        </button>
        <button
          type="button"
          onClick={() => setTab("annual")}
          className={`px-4 py-2 rounded-lg text-xs font-semibold whitespace-nowrap ${
            tab === "annual" ? "bg-[#123a63] text-white" : "text-[#4b5563] hover:text-[#111827]"
          }`}
        >
          {t.statements.annualTab} {selectedYear}
        </button>
        <button
          type="button"
          onClick={() => setTab("backup")}
          className={`px-4 py-2 rounded-lg text-xs font-semibold whitespace-nowrap ${
            tab === "backup" ? "bg-[#123a63] text-white" : "text-[#4b5563] hover:text-[#111827]"
          }`}
        >
          {t.statements.backupTab}
        </button>
      </div>

      {/* TAB 1: Monthly Statement */}
      {tab === "monthly" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 bg-white border border-[#dde2e8] rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#eaedf2]">
              <h2 className="text-base font-bold text-[#123a63]">
                {t.statements.monthlyStatementTitle} · {formatMonthLabel(settings.activeMonth, lang)}
              </h2>
              <p className="text-xs text-[#5c6877] mt-0.5">{t.statements.sequentialNote}</p>
            </div>

            <div className="divide-y divide-[#eef1f5] text-sm">
              <div className="px-5 py-3.5 flex items-center justify-between bg-[#f8fafc]">
                <span className="font-semibold text-[#374151]">{t.metrics.previousBalance}</span>
                <span className="font-mono tabular-nums font-bold text-[#111827]">
                  {formatCurrency(monthlySummary.previousBalance, lang)}
                </span>
              </div>
              <div className="px-5 py-3 flex items-center justify-between">
                <span className="text-[#4b5563]">{t.metrics.currentCollected}</span>
                <span className="font-mono tabular-nums text-[#15803d]">
                  {formatCurrency(monthlySummary.currentMonthCollected, lang)}
                </span>
              </div>
              <div className="px-5 py-3 flex items-center justify-between">
                <span className="text-[#4b5563]">{t.metrics.arrearsCollected}</span>
                <span className="font-mono tabular-nums text-[#b91c1c]">
                  {formatCurrency(monthlySummary.arrearsCollected, lang)}
                </span>
              </div>
              <div className="px-5 py-3 flex items-center justify-between">
                <span className="text-[#4b5563]">{t.metrics.advanceCollected}</span>
                <span className="font-mono tabular-nums text-[#1d4ed8]">
                  {formatCurrency(monthlySummary.advanceCollected, lang)}
                </span>
              </div>
              <div className="px-5 py-3.5 flex items-center justify-between bg-[#f8fafc] font-bold">
                <span className="text-[#111827]">{t.metrics.subscriptions}</span>
                <span className="font-mono tabular-nums text-[#15803d]">
                  {formatCurrency(monthlySummary.totalSubscriptionsCollected, lang)}
                </span>
              </div>
              <div className="px-5 py-3.5 flex items-center justify-between font-bold">
                <span className="text-[#111827]">{t.metrics.expenses}</span>
                <span className="font-mono tabular-nums text-[#b91c1c]">
                  {formatCurrency(monthlySummary.totalExpenses, lang)}
                </span>
              </div>
              <div className="px-5 py-4 flex items-center justify-between bg-[#edf2f7] text-[#123a63] font-bold text-base">
                <span>{t.metrics.remainingBalance}</span>
                <span className="font-mono tabular-nums text-xl">
                  {formatCurrency(monthlySummary.remainingBalance, lang)}
                </span>
              </div>
              <div className="px-5 py-3 flex items-center justify-between text-xs text-[#4b5563]">
                <span>{t.metrics.subscribersRatio}</span>
                <span className="font-mono tabular-nums font-semibold">
                  {monthlySummary.paidApartmentsCount}/{monthlySummary.totalApartments} ({monthlySummary.collectionRatePercent}%)
                </span>
              </div>
              <div className="px-5 py-3 flex items-center justify-between text-xs text-[#4b5563]">
                <span>{t.metrics.expenseRatio}</span>
                <span className="font-mono tabular-nums font-semibold">
                  {monthlySummary.expenseRatioPercent}%
                </span>
              </div>
            </div>
          </div>

          {/* WhatsApp & PDF Export panel */}
          <div className="lg:col-span-5 bg-white border border-[#dde2e8] rounded-xl p-5 flex flex-col justify-between space-y-4">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#123a63] inline-flex items-center gap-1.5">
                  <FileText className="w-4 h-4" />
                  <span>WhatsApp (*...*)</span>
                </h3>
                <button
                  type="button"
                  onClick={handleCopyStatement}
                  className="text-xs font-semibold text-[#123a63] hover:underline inline-flex items-center gap-1"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>{t.statements.copyStatementText}</span>
                </button>
              </div>
              <textarea
                readOnly
                rows={13}
                value={waStatementMsg}
                className="w-full rounded-lg border border-[#d1d7df] bg-[#f8fafc] p-3 text-xs leading-relaxed text-[#1f2937] focus:outline-none"
              />
            </div>

            <div className="space-y-2">
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-2.5 px-4 rounded-lg bg-[#15803d] hover:bg-[#166534] text-white text-xs font-bold inline-flex items-center justify-center gap-2"
              >
                <MessageCircle className="w-4 h-4" />
                <span>{t.statements.sendStatementWA}</span>
              </a>
              <button
                type="button"
                onClick={() => onPrintStatement(allBuildings)}
                className="w-full py-2.5 px-4 rounded-lg bg-[#123a63] hover:bg-[#0c2845] text-white text-xs font-bold inline-flex items-center justify-center gap-2"
              >
                <Printer className="w-4 h-4" />
                <span>{t.statements.printStatementPDF}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Annual Summary (default 2026) */}
      {tab === "annual" && (
        <div className="bg-white border border-[#dde2e8] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#eaedf2] flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-bold text-[#123a63]">
              {t.statements.annualTitle} {selectedYear}
            </h2>
            <div className="flex items-center gap-2">
              <span className="text-xs text-[#5c6877]">{t.statements.selectYear}:</span>
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(Number(e.target.value))}
                className="h-9 px-3 rounded-lg border border-[#d1d7df] bg-white font-mono text-xs font-semibold text-[#123a63]"
              >
                {[2025, 2026, 2027, 2028].map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs sm:text-sm border-collapse min-w-[780px]">
              <thead>
                <tr className="bg-[#f8fafc] border-b border-[#eaedf2] text-xs font-semibold text-[#4b5563]">
                  <th className="py-3 px-4 text-start">{t.statements.monthCol}</th>
                  <th className="py-3 px-3 text-end">{t.metrics.previousBalance}</th>
                  <th className="py-3 px-3 text-center">{t.metrics.subscribersRatio}</th>
                  <th className="py-3 px-3 text-end">{t.metrics.subscriptions}</th>
                  <th className="py-3 px-3 text-end">{t.metrics.expenses}</th>
                  <th className="py-3 px-3 text-end">{t.metrics.netFlow}</th>
                  <th className="py-3 px-4 text-end">{t.metrics.closingBalance}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eef1f5]">
                {annualRows.map((row) => (
                  <tr
                    key={row.month}
                    className={row.month === settings.activeMonth ? "bg-[#f0f5fb]" : "hover:bg-[#f8fafc]"}
                  >
                    <td className="py-2.5 px-4 font-medium text-[#111827] whitespace-nowrap">
                      {formatMonthLabel(row.month, lang)}
                    </td>
                    <td className="py-2.5 px-3 text-end font-mono tabular-nums text-[#4b5563]">
                      {formatCurrency(row.previousBalance, lang)}
                    </td>
                    <td className="py-2.5 px-3 text-center font-mono tabular-nums">
                      {row.paidCount}/{row.totalApartments}
                    </td>
                    <td className="py-2.5 px-3 text-end font-mono tabular-nums text-[#15803d]">
                      {formatCurrency(row.subscriptions, lang)}
                    </td>
                    <td className="py-2.5 px-3 text-end font-mono tabular-nums text-[#b91c1c]">
                      {formatCurrency(row.expenses, lang)}
                    </td>
                    <td className="py-2.5 px-3 text-end font-mono tabular-nums font-medium">
                      {formatCurrency(row.net, lang)}
                    </td>
                    <td className="py-2.5 px-4 text-end font-mono tabular-nums font-bold text-[#123a63]">
                      {formatCurrency(row.closingBalance, lang)}
                    </td>
                  </tr>
                ))}

                <tr className="bg-[#edf2f7] font-bold text-[#123a63] border-t-2 border-[#123a63]/20">
                  <td className="py-3.5 px-4">{t.common.total} {selectedYear}</td>
                  <td className="py-3.5 px-3 text-end font-mono tabular-nums">
                    {formatCurrency(annualTotals.opening, lang)}
                  </td>
                  <td className="py-3.5 px-3 text-center">—</td>
                  <td className="py-3.5 px-3 text-end font-mono tabular-nums text-[#15803d]">
                    {formatCurrency(annualTotals.subscriptions, lang)}
                  </td>
                  <td className="py-3.5 px-3 text-end font-mono tabular-nums text-[#b91c1c]">
                    {formatCurrency(annualTotals.expenses, lang)}
                  </td>
                  <td className="py-3.5 px-3 text-end font-mono tabular-nums">
                    {formatCurrency(annualTotals.net, lang)}
                  </td>
                  <td className="py-3.5 px-4 text-end font-mono tabular-nums text-base">
                    {formatCurrency(annualTotals.closing, lang)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: Full Neighborhood Backup (Copy/Paste JSON + Cloud Sync) */}
      {tab === "backup" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Export */}
          <div className="bg-white border border-[#dde2e8] rounded-xl p-5 space-y-4">
            <div>
              <h2 className="text-base font-bold text-[#123a63]">{t.statements.backupTitle}</h2>
              <p className="text-xs text-[#5c6877] mt-1">{t.statements.backupSubtitle}</p>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleGenerateBackup}
                className="px-3.5 py-2 rounded-lg bg-[#123a63] hover:bg-[#0c2845] text-white text-xs font-semibold"
              >
                {t.statements.exportBtn}
              </button>
              <button
                type="button"
                onClick={handleCopyBackup}
                className="px-3.5 py-2 rounded-lg border border-[#d1d7df] text-[#123a63] hover:border-[#123a63] text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>{t.statements.copyBackupBtn}</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadJson}
                className="px-3.5 py-2 rounded-lg border border-[#d1d7df] text-[#123a63] hover:border-[#123a63] text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{t.statements.downloadJsonBtn}</span>
              </button>
              <button
                type="button"
                onClick={handleSyncBackup}
                disabled={syncing}
                className="px-3.5 py-2 rounded-lg bg-[#15803d] hover:bg-[#166534] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                {syncing ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Cloud className="w-3.5 h-3.5" />}
                <span>{t.statements.syncBackupBtn}</span>
              </button>
            </div>

            <div className="text-xs text-[#5c6877]">
              {t.settings.cloudQueueCount}:{" "}
              <span className="font-mono tabular-nums font-semibold text-[#111827]">{queueCount}</span>
            </div>

            <textarea
              readOnly
              rows={9}
              value={backupText}
              dir="ltr"
              placeholder="{ ... }"
              className="w-full rounded-lg border border-[#d1d7df] bg-[#f8fafc] p-3 font-mono text-[11px] focus:outline-none"
            />
          </div>

          {/* Restore */}
          <div className="bg-white border border-[#dde2e8] rounded-xl p-5 space-y-4">
            <div>
              <h2 className="text-base font-bold text-[#123a63]">{t.statements.restoreTitle}</h2>
              <p className="text-xs text-[#5c6877] mt-1">{t.statements.restorePlaceholder}</p>
            </div>

            <textarea
              rows={11}
              dir="ltr"
              value={restoreText}
              onChange={(e) => setRestoreText(e.target.value)}
              placeholder={t.statements.restorePlaceholder}
              className="w-full rounded-lg border border-[#d1d7df] bg-[#f8fafc] p-3 font-mono text-[11px] focus:outline-none focus:border-[#123a63]"
            />

            <button
              type="button"
              onClick={handleRestore}
              disabled={!restoreText.trim()}
              className="px-4 py-2.5 rounded-lg bg-[#123a63] hover:bg-[#0c2845] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-2"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{t.statements.restoreBtn}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
