import React, { useMemo, useState } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  Building2,
  Copy,
  Download,
  ExternalLink,
  EyeOff,
  FileSpreadsheet,
  MessageCircle,
  Minus,
  Printer,
  RefreshCw,
  Upload,
} from "lucide-react";
import { Dictionary } from "./i18n";
import { AppDatabase, BuildingData, GlobalSettings, Lang, PeriodKind } from "./types";
import { formatCurrency } from "./months";
import {
  BUILDING_IDS,
  computePeriodReport,
  getExpenseCategoryLabel,
} from "./finance";

interface StatementsViewProps {
  t: Dictionary;
  lang: Lang;
  db: AppDatabase;
  building: BuildingData;
  settings: GlobalSettings;
  queueCount: number;
  onPrintStatement: (allBuildings: boolean) => void;
  onPrintNoticeboard?: (payload: {
    scopeBuildingId: BuildingId | "all";
    periodKind: PeriodKind;
    hideNames: boolean;
  }) => void;
  onExportBackup: () => string;
  onImportBackup: (raw: string) => { ok: boolean; error?: string };
  onSyncBackup: () => Promise<void> | void;
  onToast: (msg: string) => void;
}

type BuildingId = 1 | 2 | 3 | 4 | 5;

const PERIOD_OPTIONS: { id: PeriodKind; label: string }[] = [
  { id: "month", label: "الحصيلة الشهرية" },
  { id: "q1", label: "الثلاثي 1" },
  { id: "q2", label: "الثلاثي 2" },
  { id: "q3", label: "الثلاثي 3" },
  { id: "q4", label: "الثلاثي 4" },
  { id: "year", label: "السنوي" },
];

export const StatementsView: React.FC<StatementsViewProps> = ({
  t,
  lang,
  db,
  building,
  settings,
  queueCount,
  onPrintStatement,
  onPrintNoticeboard,
  onExportBackup,
  onImportBackup,
  onSyncBackup,
  onToast,
}) => {
  const [periodKind, setPeriodKind] = useState<PeriodKind>("month");
  const [scope, setScope] = useState<"building" | "all">("building");
  const [hideNamesForPrint, setHideNamesForPrint] = useState(true);
  const [syncing, setSyncing] = useState(false);

  const buildingsList = useMemo(
    () => BUILDING_IDS.map((id) => db.buildings[id]).filter(Boolean),
    [db.buildings]
  );

  const activeMonth = settings.activeMonth || "2026-12";
  const scopeBuildingId: BuildingId | "all" = scope === "all" ? "all" : building.id;

  const report = useMemo(
    () =>
      computePeriodReport(
        buildingsList,
        scopeBuildingId,
        periodKind,
        activeMonth,
        settings
      ),
    [buildingsList, scopeBuildingId, periodKind, activeMonth, settings]
  );

  const allBuildingsComparison = useMemo(
    () =>
      BUILDING_IDS.map((id) => ({
        id,
        rep: computePeriodReport(buildingsList, id, periodKind, activeMonth, settings),
      })),
    [buildingsList, periodKind, activeMonth, settings]
  );

  const whatsappMonthlyMessage = useMemo(() => {
    const paidList = report.paidApartmentNumbers.length
      ? report.paidApartmentNumbers.join("، ")
      : "لا يوجد";
    const unpaidList = report.unpaidApartments.length
      ? report.unpaidApartments.map((a) => `${a.number} (${a.name})`).join("، ")
      : "لا يوجد";
    const exemptList = report.exemptApartments.length
      ? report.exemptApartments.map((a) => `${a.number} (${a.name})`).join("، ")
      : "لا يوجد";
    const vacantList = report.vacantApartments.length
      ? report.vacantApartments.map((a) => `شقة ${a.number}`).join("، ")
      : "لا يوجد";

    const expenseLines =
      report.expensesByCategory.length > 0
        ? report.expensesByCategory
            .map(
              (row) =>
                `  - ${getExpenseCategoryLabel(row.category, "ar")}: ${formatCurrency(row.amount, "ar")} (${row.shareOfExpensesPercent}% من المصاريف / ${row.shareOfIncomePercent}% من المداخيل)`
            )
            .join("\n")
        : "  - لا توجد مصاريف مسجلة";

    const trendLine =
      report.trendDirection === "up"
        ? `تحسّن (+${formatCurrency(report.trendDelta, "ar")} / +${report.trendPercent}%)`
        : report.trendDirection === "down"
          ? `تراجع (${formatCurrency(report.trendDelta, "ar")} / ${report.trendPercent}%)`
          : "مستقر (0%)";

    return [
      `📊 تقرير نهاية الفترة — ${report.scopeLabel}`,
      `الفترة: ${report.label}`,
      `مؤشر الخزينة: ${trendLine}`,
      "------------------------",
      `✅ الشقق المساهمة (${report.paidCount}/${report.eligibleCount} · ${report.collectionRatePercent}%): ${paidList}`,
      `⚠️ الشقق الممتنعة (${report.unpaidApartments.length}): ${unpaidList}`,
      `🕊️ الشقق المعفاة (${report.exemptApartments.length}): ${exemptList}`,
      `🏚️ الشقق الشاغرة (${report.vacantApartments.length}): ${vacantList}`,
      "------------------------",
      `• الرصيد السابق: ${formatCurrency(report.openingBalance, "ar")}`,
      `• إجمالي الشهر/الفترة: ${formatCurrency(report.totalSubscriptions, "ar")}`,
      `• المصاريف (${report.expenseRatioOfIncomePercent}% من المداخيل): ${formatCurrency(report.totalExpenses, "ar")}`,
      expenseLines,
      `• الباقي في الخزينة: ${formatCurrency(report.closingBalance, "ar")} (${report.remainingShareOfTotalFundsPercent}% من إجمالي السيولة)`,
    ].join("\n");
  }, [report]);

  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(whatsappMonthlyMessage)}`;

  const handleCopyWhatsApp = async () => {
    try {
      await navigator.clipboard.writeText(whatsappMonthlyMessage);
      onToast("تم نسخ تقرير نهاية الشهر");
    } catch {
      onToast("تعذر النسخ تلقائياً");
    }
  };

  const handleExport = () => {
    const json = onExportBackup();
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `sandouk-aadl-${activeMonth}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onToast("تم تصدير النسخة الاحتياطية");
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = onImportBackup(text);
    onToast(res.ok ? "تم استيراد النسخة الاحتياطية" : res.error || "فشل الاستيراد");
    e.target.value = "";
  };

  const handleSync = async () => {
    if (syncing) return;
    setSyncing(true);
    try {
      await onSyncBackup();
      onToast("تمت المزامنة");
    } finally {
      setSyncing(false);
    }
  };

  const handlePrintBoard = () => {
    if (onPrintNoticeboard) {
      onPrintNoticeboard({
        scopeBuildingId,
        periodKind,
        hideNames: hideNamesForPrint,
      });
      return;
    }
    onPrintStatement(scope === "all");
  };

  return (
    <div className="space-y-6">
      {/* Period & Scope Controls */}
      <div className="bg-white border border-slate-200/80 rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-slate-900">الكشوفات والحصيلة الدورية</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              {report.scopeLabel} · {report.label}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setScope("building")}
              className={`h-9 px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 ${
                scope === "building"
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-700"
              }`}
            >
              <Building2 className="w-3.5 h-3.5" />
              <span>العمارة {building.id}</span>
            </button>
            <button
              type="button"
              onClick={() => setScope("all")}
              className={`h-9 px-3 rounded-xl text-xs font-semibold ${
                scope === "all" ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700"
              }`}
            >
              إجمالي الحي
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {PERIOD_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setPeriodKind(opt.id)}
              className={`h-9 px-3.5 rounded-xl text-xs font-semibold transition-colors ${
                periodKind === opt.id
                  ? "bg-indigo-600 text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {/* Trend & Print Board */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
          <div className="inline-flex items-center gap-2 text-xs font-semibold px-3 py-1.5 rounded-full bg-slate-100">
            {report.trendDirection === "up" && (
              <>
                <ArrowUpRight className="w-4 h-4 text-emerald-600" />
                <span className="text-emerald-700">
                  الخزينة في تحسّن (+{formatCurrency(report.trendDelta, lang)} / +{report.trendPercent}%)
                </span>
              </>
            )}
            {report.trendDirection === "down" && (
              <>
                <ArrowDownRight className="w-4 h-4 text-rose-600" />
                <span className="text-rose-700">
                  الخزينة في تراجع ({formatCurrency(report.trendDelta, lang)} / {report.trendPercent}%)
                </span>
              </>
            )}
            {report.trendDirection === "flat" && (
              <>
                <Minus className="w-4 h-4 text-slate-600" />
                <span className="text-slate-700">الخزينة مستقرة (0%)</span>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                checked={hideNamesForPrint}
                onChange={(e) => setHideNamesForPrint(e.target.checked)}
                className="rounded border-slate-300"
              />
              <EyeOff className="w-3.5 h-3.5" />
              <span>إخفاء الأسماء في ملصق المدخل</span>
            </label>

            <button
              type="button"
              onClick={handlePrintBoard}
              className="h-9 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>طباعة ملصق المدخل</span>
            </button>
          </div>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-slate-200/80 rounded-2xl p-4">
          <div className="text-xs text-slate-500">الرصيد السابق</div>
          <div className="text-lg font-bold font-mono mt-1">
            {formatCurrency(report.openingBalance, lang)}
          </div>
        </div>
        <div className="bg-white border border-slate-200/80 rounded-2xl p-4">
          <div className="text-xs text-slate-500">إجمالي المساهمات</div>
          <div className="text-lg font-bold font-mono text-emerald-700 mt-1">
            {formatCurrency(report.totalSubscriptions, lang)}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            نسبة التحصيل: {report.collectionRatePercent}%
          </div>
        </div>
        <div className="bg-white border border-slate-200/80 rounded-2xl p-4">
          <div className="text-xs text-slate-500">المصاريف</div>
          <div className="text-lg font-bold font-mono text-amber-700 mt-1">
            {formatCurrency(report.totalExpenses, lang)}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {report.expenseRatioOfIncomePercent}% من المداخيل
          </div>
        </div>
        <div className="bg-white border border-slate-200/80 rounded-2xl p-4">
          <div className="text-xs text-slate-500">الباقي في الخزينة</div>
          <div className="text-lg font-bold font-mono text-slate-900 mt-1">
            {formatCurrency(report.closingBalance, lang)}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {report.remainingShareOfTotalFundsPercent}% من السيولة
          </div>
        </div>
      </div>

      {/* Comparison Table Across Buildings 1..5 */}
      <div className="bg-white border border-slate-200/80 rounded-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center gap-2 text-sm font-bold text-slate-900">
          <FileSpreadsheet className="w-4 h-4 text-indigo-600" />
          <span>مقارنة العمارات (1 إلى 5) — {report.label}</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="text-start px-4 py-2.5">العمارة</th>
                <th className="text-end px-4 py-2.5">المساهمات</th>
                <th className="text-end px-4 py-2.5">المصاريف</th>
                <th className="text-end px-4 py-2.5">الصافي</th>
                <th className="text-end px-4 py-2.5">الباقي</th>
                <th className="text-center px-4 py-2.5">الاتجاه</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {allBuildingsComparison.map(({ id, rep }) => (
                <tr key={id}>
                  <td className="px-4 py-2.5 font-semibold">العمارة {id}</td>
                  <td className="px-4 py-2.5 text-end font-mono">
                    {formatCurrency(rep.totalSubscriptions, lang)}
                  </td>
                  <td className="px-4 py-2.5 text-end font-mono">
                    {formatCurrency(rep.totalExpenses, lang)}
                  </td>
                  <td className="px-4 py-2.5 text-end font-mono font-semibold">
                    {formatCurrency(rep.netResult, lang)}
                  </td>
                  <td className="px-4 py-2.5 text-end font-mono font-bold">
                    {formatCurrency(rep.closingBalance, lang)}
                  </td>
                  <td className="px-4 py-2.5 text-center font-semibold">
                    {rep.trendDirection === "up"
                      ? `تحسّن +${rep.trendPercent}%`
                      : rep.trendDirection === "down"
                        ? `تراجع ${rep.trendPercent}%`
                        : "مستقر"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* End-of-Month WhatsApp Group Report */}
      <div className="bg-white border border-slate-200/80 rounded-2xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-sm font-bold text-slate-900">
            تقرير نهاية الشهر لمجموعة واتساب العمارة
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyWhatsApp}
              className="h-9 px-3 rounded-xl border border-slate-200 text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>نسخ</span>
            </button>
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="h-9 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>إرسال واتساب</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>
        <pre className="rounded-xl bg-slate-50 border border-slate-200/80 p-4 text-xs text-slate-700 whitespace-pre-wrap font-sans leading-relaxed">
          {whatsappMonthlyMessage}
        </pre>
      </div>

      {/* Backup & Sync */}
      <div className="bg-white border border-slate-200/80 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs text-slate-600">
          النسخ الاحتياطي والمزامنة · العمليات المعلقة: <strong className="font-mono">{queueCount}</strong>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExport}
            className="h-9 px-3 rounded-xl border border-slate-200 text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            <span>تصدير JSON</span>
          </button>
          <label className="h-9 px-3 rounded-xl border border-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            <span>استيراد JSON</span>
            <input type="file" accept="application/json" onChange={handleImportFile} className="hidden" />
          </label>
          <button
            type="button"
            onClick={handleSync}
            disabled={syncing}
            className="h-9 px-3.5 rounded-xl bg-indigo-600 text-white text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? "animate-spin" : ""}`} />
            <span>{syncing ? "جاري المزامنة..." : "مزامنة"}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
