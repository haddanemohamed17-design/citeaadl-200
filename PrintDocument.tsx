import React from "react";
import { Dictionary } from "./i18n";
import { ExpenseRecord, Lang, PeriodReportSummary, ReceiptRecord } from "./types";
import { formatCurrency, formatMonthLabel } from "./months";
import { getExpenseCategoryLabel } from "./finance";

export type PrintPayload =
  | {
      kind: "receipt";
      receipt: ReceiptRecord;
      buildingName: string;
    }
  | {
      kind: "statement";
      summary: {
        month: string;
        previousBalance: number;
        totalSubscriptionsCollected: number;
        totalExpenses: number;
        remainingBalance: number;
        paidApartmentsCount: number;
        totalApartments: number;
        collectionRatePercent: number;
      };
      buildingName: string;
      allBuildings: boolean;
      expenses: ExpenseRecord[];
      receipts: ReceiptRecord[];
    }
  | {
      kind: "noticeboard";
      report: PeriodReportSummary;
      hideNames: boolean;
      fundName: string;
    }
  | null;

interface PrintDocumentProps {
  t: Dictionary;
  lang: Lang;
  payload: PrintPayload;
}

export const PrintDocument: React.FC<PrintDocumentProps> = ({ t, lang, payload }) => {
  if (!payload) return null;

  if (payload.kind === "noticeboard") {
    const { report, hideNames, fundName } = payload;
    const trendText =
      report.trendDirection === "up"
        ? `تحسّن (+${formatCurrency(report.trendDelta, lang)} / +${report.trendPercent}%)`
        : report.trendDirection === "down"
          ? `تراجع (${formatCurrency(report.trendDelta, lang)} / ${report.trendPercent}%)`
          : "مستقر (0%)";

    return (
      <div className="print-only p-8 text-slate-900 bg-white space-y-6" dir={lang === "ar" ? "rtl" : "ltr"}>
        <div className="border-b-2 border-slate-900 pb-4 flex items-start justify-between gap-4">
          <div>
            <div className="text-xs font-bold text-slate-600">{fundName || t.appName}</div>
            <h1 className="text-2xl font-extrabold mt-1">
              لوحة إعلانات الصندوق — {report.scopeLabel}
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              الفترة: <strong>{report.label}</strong> · {report.periodKey}
            </p>
          </div>
          <div className="text-end text-xs text-slate-600 font-mono">
            <div>حالة الخزينة</div>
            <div className="text-sm font-bold text-slate-900 mt-1">{trendText}</div>
          </div>
        </div>

        {/* الأرقام الأساسية */}
        <div className="grid grid-cols-4 gap-3">
          <div className="border border-slate-300 rounded-lg p-3">
            <div className="text-xs text-slate-600">الرصيد السابق</div>
            <div className="text-base font-bold font-mono mt-1">
              {formatCurrency(report.openingBalance, lang)}
            </div>
          </div>
          <div className="border border-slate-300 rounded-lg p-3">
            <div className="text-xs text-slate-600">إجمالي المساهمات</div>
            <div className="text-base font-bold font-mono mt-1">
              {formatCurrency(report.totalSubscriptions, lang)}
            </div>
            <div className="text-[11px] text-slate-600 mt-0.5">
              نسبة التحصيل: {report.collectionRatePercent}%
            </div>
          </div>
          <div className="border border-slate-300 rounded-lg p-3">
            <div className="text-xs text-slate-600">مجموع المصاريف</div>
            <div className="text-base font-bold font-mono mt-1">
              {formatCurrency(report.totalExpenses, lang)}
            </div>
            <div className="text-[11px] text-slate-600 mt-0.5">
              نسبة من المداخيل: {report.expenseRatioOfIncomePercent}%
            </div>
          </div>
          <div className="border border-slate-900 rounded-lg p-3 bg-slate-50">
            <div className="text-xs text-slate-700">الباقي في الخزينة</div>
            <div className="text-base font-extrabold font-mono mt-1">
              {formatCurrency(report.closingBalance, lang)}
            </div>
            <div className="text-[11px] text-slate-600 mt-0.5">
              نسبة المتبقي: {report.remainingShareOfTotalFundsPercent}%
            </div>
          </div>
        </div>

        {/* تفصيل المصاريف */}
        <div className="border border-slate-300 rounded-lg overflow-hidden">
          <div className="bg-slate-100 px-4 py-2 text-xs font-bold border-b border-slate-300">
            تفصيل المصاريف حسب النوع
          </div>
          {report.expensesByCategory.length === 0 ? (
            <div className="px-4 py-3 text-xs text-slate-600">لا توجد مصاريف مسجلة في هذه الفترة.</div>
          ) : (
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50">
                  <th className="text-start px-4 py-2">النوع</th>
                  <th className="text-end px-4 py-2">المبلغ</th>
                  <th className="text-end px-4 py-2">من المصاريف</th>
                  <th className="text-end px-4 py-2">من المداخيل</th>
                </tr>
              </thead>
              <tbody>
                {report.expensesByCategory.map((row) => (
                  <tr key={row.category} className="border-b border-slate-200 last:border-0">
                    <td className="px-4 py-2 font-semibold">
                      {getExpenseCategoryLabel(row.category, lang)}
                    </td>
                    <td className="px-4 py-2 text-end font-mono">
                      {formatCurrency(row.amount, lang)}
                    </td>
                    <td className="px-4 py-2 text-end font-mono">{row.shareOfExpensesPercent}%</td>
                    <td className="px-4 py-2 text-end font-mono">{row.shareOfIncomePercent}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* شفافية الشقق */}
        <div className="grid grid-cols-2 gap-4 text-xs">
          <div className="border border-slate-300 rounded-lg p-3 space-y-1.5">
            <div className="font-bold">
              الشقق المساهمة ({report.paidCount}/{report.eligibleCount})
            </div>
            <div className="font-mono text-slate-700">
              {report.paidApartmentNumbers.length
                ? report.paidApartmentNumbers.join("، ")
                : "لا يوجد"}
            </div>
          </div>
          <div className="border border-slate-300 rounded-lg p-3 space-y-1.5">
            <div className="font-bold">الشقق الممتنعة ({report.unpaidApartments.length})</div>
            <div className="text-slate-700">
              {report.unpaidApartments.length
                ? report.unpaidApartments
                    .map((a) => (hideNames ? `شقة ${a.number}` : `${a.number} (${a.name})`))
                    .join("، ")
                : "لا يوجد"}
            </div>
          </div>
          <div className="border border-slate-300 rounded-lg p-3 space-y-1.5">
            <div className="font-bold">الشقق المعفاة ({report.exemptApartments.length})</div>
            <div className="text-slate-700">
              {report.exemptApartments.length
                ? report.exemptApartments
                    .map((a) => (hideNames ? `شقة ${a.number}` : `${a.number} (${a.name})`))
                    .join("، ")
                : "لا يوجد"}
            </div>
          </div>
          <div className="border border-slate-300 rounded-lg p-3 space-y-1.5">
            <div className="font-bold">الشقق الشاغرة ({report.vacantApartments.length})</div>
            <div className="text-slate-700">
              {report.vacantApartments.length
                ? report.vacantApartments.map((a) => `شقة ${a.number}`).join("، ")
                : "لا يوجد"}
            </div>
          </div>
        </div>

        <p className="text-[11px] text-slate-600 border-t border-slate-300 pt-3">
          تنويه قانوني: المساهمات تضامنية وطوعية لدعم النظافة والصيانة المشتركة (إنارة السلالم، مضخة الماء، الإنترفون، وقفل الباب المشترك) وليست رسماً إجبارياً.
        </p>
      </div>
    );
  }

  if (payload.kind === "receipt") {
    const { receipt, buildingName } = payload;
    return (
      <div className="print-only p-8 text-slate-900 bg-white space-y-4">
        <div className="border-b pb-3 flex justify-between">
          <div>
            <h2 className="text-xl font-bold">{t.appName}</h2>
            <div className="text-sm text-slate-600">
              {buildingName} · {t.common.apartment} {receipt.apartmentNumber}
            </div>
          </div>
          <div className="text-end font-mono text-sm">
            <div>{receipt.receiptNo}</div>
            <div>{formatMonthLabel(receipt.recordedMonth, lang)}</div>
          </div>
        </div>
        <div className="text-lg font-bold font-mono">
          {formatCurrency(receipt.totalAmount, lang)}
        </div>
      </div>
    );
  }

  const { summary, buildingName, allBuildings } = payload;
  return (
    <div className="print-only p-8 text-slate-900 bg-white space-y-4">
      <h2 className="text-xl font-bold">
        {allBuildings ? "كشف إجمالي الحي" : `كشف ${buildingName}`} · {summary.month}
      </h2>
      <div className="grid grid-cols-2 gap-3 text-sm font-mono">
        <div>الرصيد السابق: {formatCurrency(summary.previousBalance, lang)}</div>
        <div>المساهمات: {formatCurrency(summary.totalSubscriptionsCollected, lang)}</div>
        <div>المصاريف: {formatCurrency(summary.totalExpenses, lang)}</div>
        <div>المتبقي: {formatCurrency(summary.remainingBalance, lang)}</div>
      </div>
    </div>
  );
};
