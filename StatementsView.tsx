import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  Building2,
  Check,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Filter,
  MessageCircle,
  Minus,
  Printer,
  RefreshCw,
  Save,
  ShieldCheck,
  Upload,
  UserCheck,
  X,
} from "lucide-react";
import { Dictionary } from "./i18n";
import {
  ApartmentStatus,
  AppDatabase,
  BuildingData,
  BuildingId,
  GlobalSettings,
  Lang,
  PeriodKind,
} from "./types";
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
  canEditExemptions?: boolean;
  onUpdateApartment?: (
    apartmentNumber: number,
    patch: { status?: ApartmentStatus; exemptReason?: string }
  ) => void;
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

type ApartmentFilterTab = "all" | "paid" | "unpaid" | "exempt" | "vacant";
type ExemptionReasonKind =
  | "vacant_unit"
  | "non_payment"
  | "personal_circumstances"
  | "other_case";

const EXEMPTION_REASON_LABELS: Record<ExemptionReasonKind, string> = {
  vacant_unit: "شغور مؤقت للشقة",
  non_payment: "تعذّر المساهمة الحالية",
  personal_circumstances: "ظروف اجتماعية أو صحية مبرّرة",
  other_case: "حالة استثنائية بقرار المكتب",
};

const PERIOD_OPTIONS: { id: PeriodKind; label: string }[] = [
  { id: "month", label: "الحصيلة الشهرية" },
  { id: "q1", label: "الثلاثي 1" },
  { id: "q2", label: "الثلاثي 2" },
  { id: "q3", label: "الثلاثي 3" },
  { id: "q4", label: "الثلاثي 4" },
  { id: "year", label: "السنوي" },
];

function classifyExemptionReason(reason?: string): ExemptionReasonKind {
  const raw = (reason || "").toLowerCase();
  if (
    raw.includes("شغور") ||
    raw.includes("فارغ") ||
    raw.includes("شاغر") ||
    raw.includes("مأهول") ||
    raw.includes("vacant")
  ) {
    return "vacant_unit";
  }
  if (raw.includes("تعذر") || raw.includes("ممتنع") || raw.includes("التزام") || raw.includes("دفع")) {
    return "non_payment";
  }
  if (
    raw.includes("ظروف") ||
    raw.includes("اجتماع") ||
    raw.includes("صح") ||
    raw.includes("شخص")
  ) {
    return "personal_circumstances";
  }
  return "other_case";
}

export const StatementsView: React.FC<StatementsViewProps> = ({
  t,
  lang,
  db,
  building,
  settings,
  queueCount,
  canEditExemptions = true,
  onUpdateApartment,
  onPrintStatement,
  onPrintNoticeboard,
  onExportBackup,
  onImportBackup,
  onSyncBackup,
  onToast,
}) => {
  const [periodKind, setPeriodKind] = useState<PeriodKind>("month");
  const [scope, setScope] = useState<"building" | "all">("building");
  const [hideNames, setHideNames] = useState(true);
  const [apartmentFilter, setApartmentFilter] = useState<ApartmentFilterTab>("all");
  const [exemptionKindFilter, setExemptionKindFilter] = useState<"all" | ExemptionReasonKind>("all");
  const [apercuOpen, setApercuOpen] = useState(false);
  const [exemptionModalOpen, setExemptionModalOpen] = useState(false);
  const [selectedAptNumbers, setSelectedAptNumbers] = useState<number[]>([]);
  const [selectedReasonKind, setSelectedReasonKind] =
    useState<ExemptionReasonKind>("personal_circumstances");
  const [customNote, setCustomNote] = useState("");
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    if (!apercuOpen && !exemptionModalOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setApercuOpen(false);
        setExemptionModalOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [apercuOpen, exemptionModalOpen]);

  const buildingsList = useMemo(
    () => BUILDING_IDS.map((id) => db.buildings[id]).filter(Boolean),
    [db.buildings]
  );

  const activeMonth = settings.activeMonth || "2026-12";
  const scopeBuildingId: BuildingId | "all" = scope === "all" ? "all" : building.id;

  const report = useMemo(
    () =>
      computePeriodReport(buildingsList, scopeBuildingId, periodKind, activeMonth, settings),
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

  const enrichedExemptApartments = useMemo(
    () =>
      report.exemptApartments.map((apt) => {
        const kind = classifyExemptionReason(apt.reason);
        return {
          ...apt,
          kind,
          kindLabel: EXEMPTION_REASON_LABELS[kind],
        };
      }),
    [report.exemptApartments]
  );

  const filteredExemptApartments = useMemo(() => {
    if (exemptionKindFilter === "all") return enrichedExemptApartments;
    return enrichedExemptApartments.filter((a) => a.kind === exemptionKindFilter);
  }, [enrichedExemptApartments, exemptionKindFilter]);

  const openExemptionEditor = () => {
    const currentExemptNums = (building.apartments || [])
      .filter((a) => a.status === "exempt")
      .map((a) => a.number);
    setSelectedAptNumbers(currentExemptNums);
    setExemptionModalOpen(true);
  };

  const toggleAptSelection = (aptNo: number) => {
    setSelectedAptNumbers((prev) =>
      prev.includes(aptNo) ? prev.filter((n) => n !== aptNo) : [...prev, aptNo]
    );
  };

  const handleSaveExemptions = () => {
    if (!onUpdateApartment || !canEditExemptions) {
      onToast("لا يتوفر ربط التعديل لهذه العمارة");
      return;
    }

    const reasonText = customNote.trim()
      ? `${EXEMPTION_REASON_LABELS[selectedReasonKind]} — ${customNote.trim()}`
      : EXEMPTION_REASON_LABELS[selectedReasonKind];

    const selectedSet = new Set(selectedAptNumbers);
    for (const apt of building.apartments || []) {
      const wasExempt = apt.status === "exempt";
      const nowExempt = selectedSet.has(apt.number);

      if (nowExempt) {
        onUpdateApartment(apt.number, {
          status: "exempt",
          exemptReason: reasonText,
        });
      } else if (wasExempt) {
        onUpdateApartment(apt.number, {
          status: "active",
          exemptReason: "",
        });
      }
    }

    setExemptionModalOpen(false);
    setCustomNote("");
    onToast(`تم تحديث قرارات الإعفاء المؤقت في العمارة ${building.id}`);
  };

  const formatAptLabel = (num: number, name: string) =>
    hideNames || !name?.trim() ? `شقة ${num}` : `شقة ${num} (${name.trim()})`;

  const whatsappMonthlyMessage = useMemo(() => {
    const paidList = report.paidApartmentNumbers.length
      ? report.paidApartmentNumbers.map((n) => `شقة ${n}`).join("، ")
      : "لا يوجد";
    const unpaidList = report.unpaidApartments.length
      ? report.unpaidApartments.map((a) => formatAptLabel(a.number, a.name)).join("، ")
      : "لا يوجد";
    const exemptList = enrichedExemptApartments.length
      ? enrichedExemptApartments
          .map((a) => `${formatAptLabel(a.number, a.name)} — ${a.kindLabel}`)
          .join("، ")
      : "لا يوجد";
    const vacantList = report.vacantApartments.length
      ? report.vacantApartments
          .map((a) => `شقة ${a.number} — شغور مؤقت للشقة`)
          .join("، ")
      : "لا يوجد";

    const expenseLines =
      report.expensesByCategory.length > 0
        ? report.expensesByCategory
            .map(
              (row) =>
                `  - ${getExpenseCategoryLabel(row.category, "ar")}: ${formatCurrency(
                  row.amount,
                  "ar"
                )} (${row.shareOfExpensesPercent}% من المصاريف / ${row.shareOfIncomePercent}% من المداخيل)`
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
      hideNames ? "🔒 وضع الخصوصية: الأسماء محجوبة" : "👥 وضع العرض: الأسماء ظاهرة",
      "------------------------",
      `✅ الشقق المساهمة (${report.paidCount}/${report.eligibleCount} · ${report.collectionRatePercent}%): ${paidList}`,
      `⚠️ الشقق غير المساهمة (${report.unpaidApartments.length}): ${unpaidList}`,
      `🕊️ الشقق ذات الإعفاء المؤقت (${enrichedExemptApartments.length}): ${exemptList}`,
      `🏚️ الشقق في شغور مؤقت (${report.vacantApartments.length}): ${vacantList}`,
      "------------------------",
      `• الرصيد السابق: ${formatCurrency(report.openingBalance, "ar")}`,
      `• إجمالي الشهر/الفترة: ${formatCurrency(report.totalSubscriptions, "ar")}`,
      `• المصاريف (${report.expenseRatioOfIncomePercent}% من المداخيل): ${formatCurrency(
        report.totalExpenses,
        "ar"
      )}`,
      expenseLines,
      `• الباقي في الخزينة: ${formatCurrency(
        report.closingBalance,
        "ar"
      )} (${report.remainingShareOfTotalFundsPercent}% من إجمالي السيولة)`,
    ].join("\n");
  }, [report, enrichedExemptApartments, hideNames]);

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

  const buildPrintableHtml = () => {
    const expensesRows =
      report.expensesByCategory.length > 0
        ? report.expensesByCategory
            .map(
              (row) =>
                `<tr><td>${getExpenseCategoryLabel(row.category, "ar")}</td><td>${formatCurrency(
                  row.amount,
                  "ar"
                )}</td><td>${row.shareOfExpensesPercent}%</td><td>${row.shareOfIncomePercent}%</td></tr>`
            )
            .join("")
        : `<tr><td colspan="4">لا توجد مصاريف مسجلة</td></tr>`;

    return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8" />
  <title>لوحة الإعلانات - ${report.scopeLabel}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; margin: 24px; color: #0f172a; }
    .header { border-bottom: 2px solid #0f172a; padding-bottom: 12px; margin-bottom: 16px; display: flex; justify-content: space-between; }
    .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 16px; }
    .card { border: 1px solid #cbd5e1; border-radius: 8px; padding: 10px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 16px; font-size: 13px; }
    th, td { border: 1px solid #cbd5e1; padding: 8px; text-align: right; }
    th { background: #f1f5f9; }
    .box { border: 1px solid #cbd5e1; border-radius: 8px; padding: 10px; margin-bottom: 10px; font-size: 13px; }
    @media print { body { margin: 8mm; } }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <strong>${settings.fundName || t.appName}</strong>
      <h2 style="margin:4px 0;">لوحة إعلانات الأجزاء المشتركة — ${report.scopeLabel}</h2>
      <div>${report.label} · ${report.periodKey}</div>
    </div>
    <div>${hideNames ? "الأسماء محجوبة" : "الأسماء ظاهرة"}</div>
  </div>
  <div class="grid">
    <div class="card"><div>الرصيد السابق</div><strong>${formatCurrency(report.openingBalance, "ar")}</strong></div>
    <div class="card"><div>إجمالي المساهمات</div><strong>${formatCurrency(report.totalSubscriptions, "ar")}</strong></div>
    <div class="card"><div>المصاريف</div><strong>${formatCurrency(report.totalExpenses, "ar")}</strong></div>
    <div class="card"><div>الباقي في الخزينة</div><strong>${formatCurrency(report.closingBalance, "ar")}</strong></div>
  </div>
  <table>
    <thead><tr><th>نوع المصروف</th><th>المبلغ</th><th>من المصاريف</th><th>من المداخيل</th></tr></thead>
    <tbody>${expensesRows}</tbody>
  </table>
  <div class="box"><strong>الشقق المساهمة (${report.paidCount}/${report.eligibleCount}):</strong> ${
      report.paidApartmentNumbers.map((n) => `شقة ${n}`).join("، ") || "لا يوجد"
    }</div>
  <div class="box"><strong>الشقق ذات الإعفاء المؤقت (${enrichedExemptApartments.length}):</strong> ${
      enrichedExemptApartments
        .map((a) => `${formatAptLabel(a.number, a.name)} (${a.kindLabel})`)
        .join("، ") || "لا يوجد"
    }</div>
  <div class="box"><strong>الشقق في شغور مؤقت (${report.vacantApartments.length}):</strong> ${
      report.vacantApartments.map((a) => `شقة ${a.number}`).join("، ") || "لا يوجد"
    }</div>
</body>
</html>`;
  };

  const triggerPrint = () => {
    if (onPrintNoticeboard) {
      onPrintNoticeboard({
        scopeBuildingId,
        periodKind,
        hideNames,
      });
    } else {
      onPrintStatement(scope === "all");
    }

    const popup = window.open("", "_blank", "width=900,height=700");
    if (popup) {
      popup.document.write(buildPrintableHtml());
      popup.document.close();
      popup.focus();
      window.setTimeout(() => {
        popup.print();
      }, 250);
      return;
    }

    window.setTimeout(() => {
      try {
        window.print();
      } catch {
        setApercuOpen(true);
        onToast("تم فتح Aperçu للطباعة");
      }
    }, 150);
  };

  const filterChips: { id: ApartmentFilterTab; label: string; count: number }[] = [
    {
      id: "all",
      label: "الكل",
      count: report.eligibleCount + enrichedExemptApartments.length + report.vacantApartments.length,
    },
    { id: "exempt", label: "الإعفاء المؤقت (عزل)", count: enrichedExemptApartments.length },
    { id: "paid", label: "المساهمة", count: report.paidApartmentNumbers.length },
    { id: "unpaid", label: "غير المساهمة", count: report.unpaidApartments.length },
    { id: "vacant", label: "شغور مؤقت", count: report.vacantApartments.length },
  ];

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
                scope === "building" ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700"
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
            <button
              type="button"
              onClick={() => setHideNames((prev) => !prev)}
              className={`h-9 px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 ${
                hideNames
                  ? "border-amber-300 bg-amber-50 text-amber-900"
                  : "border-slate-200 bg-white text-slate-700"
              }`}
            >
              <EyeOff className="w-3.5 h-3.5" />
              <span>{hideNames ? "حجب الأسماء مفعّل" : "إظهار الأسماء"}</span>
            </button>

            <button
              type="button"
              onClick={() => setApercuOpen(true)}
              className="h-9 px-3.5 rounded-xl border border-indigo-300 bg-indigo-50 hover:bg-indigo-100 text-indigo-900 text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Aperçu</span>
            </button>

            <button
              type="button"
              onClick={triggerPrint}
              className="h-9 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>طباعة لوحة الإعلانات</span>
            </button>
          </div>
        </div>
      </div>

      {/* Dedicated Exemption Management & Isolation Section */}
      <div className="bg-white border-2 border-emerald-200/90 rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-bold text-emerald-950">
            <ShieldCheck className="w-4 h-4 text-emerald-700" />
            <span>الإعفاء المؤقت من المساهمة ({filteredExemptApartments.length})</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {canEditExemptions && onUpdateApartment && (
              <button
                type="button"
                onClick={openExemptionEditor}
                className="h-8 px-3.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <UserCheck className="w-3.5 h-3.5" />
                <span>تنقيط المعفيين وسبب الإعفاء</span>
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                setApartmentFilter((prev) => (prev === "exempt" ? "all" : "exempt"))
              }
              className={`h-8 px-3 rounded-xl text-xs font-semibold ${
                apartmentFilter === "exempt"
                  ? "bg-slate-900 text-white"
                  : "bg-emerald-50 text-emerald-900 border border-emerald-200"
              }`}
            >
              {apartmentFilter === "exempt" ? "إظهار جميع الفئات" : "عزل المعفيين فقط"}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-slate-500 font-semibold ml-1">تصنيف الإعفاء:</span>
          <button
            type="button"
            onClick={() => setExemptionKindFilter("all")}
            className={`px-2.5 py-1 rounded-lg font-semibold ${
              exemptionKindFilter === "all"
                ? "bg-emerald-700 text-white"
                : "bg-emerald-50 text-emerald-900 border border-emerald-200"
            }`}
          >
            الكل
          </button>
          {(Object.keys(EXEMPTION_REASON_LABELS) as ExemptionReasonKind[]).map((kind) => (
            <button
              key={kind}
              type="button"
              onClick={() => setExemptionKindFilter(kind)}
              className={`px-2.5 py-1 rounded-lg font-semibold ${
                exemptionKindFilter === kind
                  ? "bg-emerald-700 text-white"
                  : "bg-emerald-50 text-emerald-900 border border-emerald-200"
              }`}
            >
              {EXEMPTION_REASON_LABELS[kind]}
            </button>
          ))}
        </div>

        {filteredExemptApartments.length === 0 ? (
          <div className="rounded-xl bg-emerald-50/50 border border-emerald-100 px-4 py-3 text-xs text-emerald-900/80">
            لا توجد شقق مسجّلة ضمن الإعفاء المؤقت للتصنيف المحدد. اضغط «تنقيط المعفيين وسبب الإعفاء» لتحديدها.
          </div>
        ) : (
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            {filteredExemptApartments.map((a) => (
              <li
                key={a.number}
                className="rounded-xl bg-emerald-50/60 border border-emerald-200 px-3.5 py-2.5 flex items-center justify-between gap-2"
              >
                <span className="font-semibold text-emerald-950">
                  {formatAptLabel(a.number, a.name)}
                </span>
                <span className="text-[11px] bg-white px-2 py-0.5 rounded border border-emerald-200 text-emerald-800">
                  {a.reason || a.kindLabel}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Apartment Isolation Chips */}
      <div className="bg-white border border-slate-200/80 rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Filter className="w-4 h-4 text-indigo-600" />
            <span>عزل الشقق حسب الحالة</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {filterChips.map((chip) => (
              <button
                key={chip.id}
                type="button"
                onClick={() => setApartmentFilter(chip.id)}
                className={`h-8 px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 ${
                  apartmentFilter === chip.id
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                <span>{chip.label}</span>
                <span className="font-mono opacity-80">({chip.count})</span>
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          {(apartmentFilter === "all" || apartmentFilter === "paid") && (
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-3.5 space-y-1.5">
              <div className="font-bold text-indigo-900 flex items-center gap-1.5">
                <Check className="w-4 h-4" />
                <span>الشقق المساهمة ({report.paidApartmentNumbers.length})</span>
              </div>
              <div className="text-indigo-950 font-mono">
                {report.paidApartmentNumbers.length
                  ? report.paidApartmentNumbers.map((n) => `شقة ${n}`).join("، ")
                  : "لا يوجد"}
              </div>
            </div>
          )}

          {(apartmentFilter === "all" || apartmentFilter === "unpaid") && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-3.5 space-y-1.5">
              <div className="font-bold text-amber-900">
                الشقق غير المساهمة ({report.unpaidApartments.length})
              </div>
              <div className="text-amber-950">
                {report.unpaidApartments.length
                  ? report.unpaidApartments.map((a) => formatAptLabel(a.number, a.name)).join("، ")
                  : "لا يوجد"}
              </div>
            </div>
          )}

          {(apartmentFilter === "all" || apartmentFilter === "vacant") && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-1.5">
              <div className="font-bold text-slate-800">
                شغور مؤقت للشقة ({report.vacantApartments.length})
              </div>
              <div className="text-slate-700 font-mono">
                {report.vacantApartments.length
                  ? report.vacantApartments.map((a) => `شقة ${a.number}`).join("، ")
                  : "لا يوجد"}
              </div>
            </div>
          )}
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
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setHideNames((prev) => !prev)}
              className={`h-9 px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 ${
                hideNames
                  ? "border-amber-300 bg-amber-50 text-amber-900"
                  : "border-slate-200 bg-white text-slate-700"
              }`}
            >
              {hideNames ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              <span>{hideNames ? "الأسماء محجوبة" : "إظهار الأسماء"}</span>
            </button>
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
          النسخ الاحتياطي والمزامنة · العمليات المعلقة:{" "}
          <strong className="font-mono">{queueCount}</strong>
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
            <input
              type="file"
              accept="application/json"
              onChange={handleImportFile}
              className="hidden"
            />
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

      {/* Exemption Marking Modal */}
      {exemptionModalOpen && (
        <div
          className="fixed inset-0 z-[100] bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4 no-print"
          onClick={() => setExemptionModalOpen(false)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="bg-white rounded-2xl border border-slate-200 w-full max-w-2xl max-h-[88vh] flex flex-col overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-2">
              <div className="text-sm font-bold text-slate-900">
                تنقيط الشقق ذات الإعفاء المؤقت — العمارة {building.id}
              </div>
              <button
                type="button"
                onClick={() => setExemptionModalOpen(false)}
                className="p-1.5 rounded-lg border border-slate-200 text-slate-600"
                aria-label="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    سبب الإعفاء المعتمد
                  </label>
                  <select
                    value={selectedReasonKind}
                    onChange={(e) => setSelectedReasonKind(e.target.value as ExemptionReasonKind)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white text-slate-900"
                  >
                    {(Object.keys(EXEMPTION_REASON_LABELS) as ExemptionReasonKind[]).map((k) => (
                      <option key={k} value={k}>
                        {EXEMPTION_REASON_LABELS[k]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    مرجع أو ملاحظة إدارية (اختياري)
                  </label>
                  <input
                    type="text"
                    value={customNote}
                    onChange={(e) => setCustomNote(e.target.value)}
                    placeholder="مثال: محضر اجتماع المكتب رقم 04"
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white text-slate-900"
                  />
                </div>
              </div>

              <div>
                <div className="font-semibold text-slate-700 mb-2">
                  اختر الشقق ({selectedAptNumbers.length} محددة):
                </div>
                <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
                  {(building.apartments || []).map((apt) => {
                    const active = selectedAptNumbers.includes(apt.number);
                    return (
                      <button
                        key={apt.number}
                        type="button"
                        onClick={() => toggleAptSelection(apt.number)}
                        className={`h-9 rounded-lg font-mono font-bold border transition-colors ${
                          active
                            ? "bg-emerald-700 text-white border-emerald-700"
                            : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                        }`}
                      >
                        {apt.number}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="px-5 py-3.5 border-t border-slate-200 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setExemptionModalOpen(false)}
                className="h-9 px-4 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handleSaveExemptions}
                className="h-9 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Save className="w-3.5 h-3.5" />
                <span>اعتماد الإعفاء</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Aperçu Modal */}
      {apercuOpen && (
        <div
          className="fixed inset-0 z-[100] bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4 no-print"
          onClick={() => setApercuOpen(false)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="bg-white rounded-2xl border border-slate-200 w-full max-w-3xl max-h-[88vh] flex flex-col overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-2">
              <div className="text-sm font-bold text-slate-900">
                Aperçu — لوحة الإعلانات ({report.scopeLabel})
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={triggerPrint}
                  className="h-9 px-4 rounded-xl bg-slate-900 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>طباعة</span>
                </button>
                <button
                  type="button"
                  onClick={() => setApercuOpen(false)}
                  className="h-9 px-3 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-semibold inline-flex items-center gap-1"
                  aria-label="إغلاق Aperçu"
                >
                  <X className="w-4 h-4" />
                  <span>إغلاق</span>
                </button>
              </div>
            </div>

            <div className="p-6 overflow-y-auto space-y-4 bg-slate-100/70 text-xs">
              <div className="bg-white border border-slate-300 rounded-xl p-5 space-y-4">
                <div className="border-b-2 border-slate-900 pb-3 flex items-start justify-between gap-3">
                  <div>
                    <div className="font-bold text-slate-600">{settings.fundName || t.appName}</div>
                    <h2 className="text-lg font-extrabold text-slate-900 mt-0.5">
                      لوحة إعلانات الأجزاء المشتركة — {report.scopeLabel}
                    </h2>
                    <div className="text-slate-600 mt-0.5">
                      {report.label} · {report.periodKey} ·{" "}
                      {hideNames ? "الأسماء محجوبة" : "الأسماء ظاهرة"}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div className="border border-slate-200 rounded-lg p-3">
                    <div className="text-slate-500">الرصيد السابق</div>
                    <div className="font-bold font-mono mt-0.5">
                      {formatCurrency(report.openingBalance, lang)}
                    </div>
                  </div>
                  <div className="border border-slate-200 rounded-lg p-3">
                    <div className="text-slate-500">إجمالي المساهمات</div>
                    <div className="font-bold font-mono text-emerald-700 mt-0.5">
                      {formatCurrency(report.totalSubscriptions, lang)}
                    </div>
                  </div>
                  <div className="border border-slate-200 rounded-lg p-3">
                    <div className="text-slate-500">المصاريف</div>
                    <div className="font-bold font-mono text-amber-700 mt-0.5">
                      {formatCurrency(report.totalExpenses, lang)}
                    </div>
                  </div>
                  <div className="border border-slate-900 bg-slate-50 rounded-lg p-3">
                    <div className="text-slate-600">الباقي في الخزينة</div>
                    <div className="font-extrabold font-mono mt-0.5">
                      {formatCurrency(report.closingBalance, lang)}
                    </div>
                  </div>
                </div>

                <div className="border border-emerald-200 bg-emerald-50/50 rounded-lg p-3">
                  <div className="font-bold text-emerald-950 mb-1">
                    الشقق ذات الإعفاء المؤقت ({enrichedExemptApartments.length})
                  </div>
                  <div className="text-emerald-900">
                    {enrichedExemptApartments.length
                      ? enrichedExemptApartments
                          .map((a) => `${formatAptLabel(a.number, a.name)} — ${a.kindLabel}`)
                          .join("، ")
                      : "لا يوجد"}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
