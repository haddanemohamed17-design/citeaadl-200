import React from "react";
import { Dictionary } from "../i18n";
import {
  BuildingMonthSummary,
  ExpenseRecord,
  Lang,
  ReceiptRecord,
} from "../types";
import { getReceiptCategoryBreakdown } from "../utils/finance";
import { formatCurrency, formatDateTime, formatMonthLabel } from "../utils/months";

export type PrintPayload =
  | {
      kind: "receipt";
      receipt: ReceiptRecord;
      buildingName: string;
    }
  | {
      kind: "statement";
      summary: BuildingMonthSummary;
      buildingName: string;
      allBuildings: boolean;
      expenses: ExpenseRecord[];
      receipts: ReceiptRecord[];
    }
  | null;

interface PrintDocumentProps {
  t: Dictionary;
  lang: Lang;
  payload: PrintPayload;
}

export const PrintDocument: React.FC<PrintDocumentProps> = ({ t, lang, payload }) => {
  if (!payload) return <div id="print-root" />;

  const isRTL = lang === "ar";

  return (
    <div id="print-root" dir={isRTL ? "rtl" : "ltr"} className="font-sans text-[#111827] bg-white p-4">
      {/* Official Header */}
      <div className="border-b-2 border-[#123a63] pb-4 mb-6 flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#123a63]">{t.appName}</h1>
          <p className="text-xs text-[#4b5563] mt-1">{t.appSubtitle}</p>
        </div>
        <div className="text-end text-xs text-[#4b5563] font-mono tabular-nums">
          <div>{payload.buildingName}</div>
          <div>{formatDateTime(new Date().toISOString(), lang)}</div>
        </div>
      </div>

      {payload.kind === "receipt" ? (
        (() => {
          const r = payload.receipt;
          const b = getReceiptCategoryBreakdown(r);
          return (
            <div className="border border-[#123a63] rounded-lg p-6 space-y-5 relative">
              <div className="flex items-center justify-between border-b border-[#d1d7df] pb-3">
                <div>
                  <h2 className="text-xl font-bold text-[#123a63]">{t.receipts.officialReceiptTitle}</h2>
                  <div className="text-xs text-[#4b5563] mt-0.5 font-mono">
                    {t.receipts.receiptNo}: {r.receiptNo}
                  </div>
                </div>
                <div
                  className={`text-sm font-bold ${
                    r.status === "cancelled" ? "text-[#b91c1c]" : "text-[#15803d]"
                  }`}
                >
                  {r.status === "cancelled" ? t.receipts.statusCancelled : t.receipts.statusActive}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <div className="text-xs text-[#6b7280]">{t.common.building} / {t.common.apartment}</div>
                  <div className="font-semibold">
                    {payload.buildingName} · {t.residents.aptLabel} {r.apartmentNumber}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[#6b7280]">{t.residents.residentName}</div>
                  <div className="font-semibold">{r.residentName || `${t.residents.aptLabel} ${r.apartmentNumber}`}</div>
                </div>
                <div>
                  <div className="text-xs text-[#6b7280]">{t.receipts.dateTime}</div>
                  <div className="font-mono tabular-nums">{formatDateTime(r.createdAt, lang)}</div>
                </div>
                <div>
                  <div className="text-xs text-[#6b7280]">{t.receipts.periodLabel}</div>
                  <div>
                    {r.fromMonth === r.toMonth
                      ? formatMonthLabel(r.fromMonth, lang)
                      : `${formatMonthLabel(r.fromMonth, lang)} → ${formatMonthLabel(r.toMonth, lang)}`}
                  </div>
                </div>
              </div>

              <table className="w-full text-sm border-collapse border border-[#d1d7df]">
                <thead>
                  <tr className="bg-[#f2f3f5]">
                    <th className="border border-[#d1d7df] py-2 px-3 text-start">{t.common.month}</th>
                    <th className="border border-[#d1d7df] py-2 px-3 text-start">{t.common.status}</th>
                    <th className="border border-[#d1d7df] py-2 px-3 text-end">{t.expenses.amountLabel}</th>
                  </tr>
                </thead>
                <tbody>
                  {r.items.map((item) => (
                    <tr key={item.month}>
                      <td className="border border-[#d1d7df] py-1.5 px-3 font-mono tabular-nums">
                        {formatMonthLabel(item.month, lang)}
                      </td>
                      <td className="border border-[#d1d7df] py-1.5 px-3">
                        {item.category === "arrears"
                          ? t.residents.catArrears
                          : item.category === "advance"
                            ? t.residents.catAdvance
                            : t.residents.catCurrent}
                      </td>
                      <td className="border border-[#d1d7df] py-1.5 px-3 text-end font-mono tabular-nums">
                        {formatCurrency(item.amount, lang)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="flex flex-wrap justify-between items-center gap-3 bg-[#f2f3f5] border border-[#123a63] rounded p-4">
                <div className="text-xs text-[#374151] space-x-3 rtl:space-x-reverse">
                  {b.arrears.length > 0 && <span>{t.residents.catArrears}: {formatCurrency(b.arrearsTotal, lang)}</span>}
                  {b.current.length > 0 && <span>{t.residents.catCurrent}: {formatCurrency(b.currentTotal, lang)}</span>}
                  {b.advance.length > 0 && <span>{t.residents.catAdvance}: {formatCurrency(b.advanceTotal, lang)}</span>}
                </div>
                <div className="text-xl font-bold font-mono tabular-nums text-[#123a63]">
                  {t.receipts.amountLabel}: {formatCurrency(r.totalAmount, lang)}
                </div>
              </div>

              {r.status === "cancelled" && (
                <div className="border border-[#dc2626] bg-[#fef2f2] text-[#b91c1c] p-3 text-xs font-semibold">
                  {t.receipts.cancelledNotice} {r.cancelReason ? `(${r.cancelReason})` : ""}
                </div>
              )}

              <div className="pt-8 flex justify-between text-xs text-[#4b5563]">
                <div>{t.receipts.stampLabel}</div>
                <div>{t.appName}</div>
              </div>
            </div>
          );
        })()
      ) : (
        <div className="space-y-6">
          <div>
            <h2 className="text-xl font-bold text-[#123a63]">
              {t.statements.monthlyStatementTitle} · {formatMonthLabel(payload.summary.month, lang)}
            </h2>
            <p className="text-xs text-[#4b5563] mt-0.5">
              {payload.allBuildings ? t.buildingsTotalRow : payload.buildingName} — {t.statements.sequentialNote}
            </p>
          </div>

          <table className="w-full text-sm border-collapse border border-[#d1d7df]">
            <tbody>
              <tr>
                <td className="border border-[#d1d7df] py-2.5 px-4 font-medium bg-[#f8fafc]">{t.metrics.previousBalance}</td>
                <td className="border border-[#d1d7df] py-2.5 px-4 text-end font-mono tabular-nums font-semibold">
                  {formatCurrency(payload.summary.previousBalance, lang)}
                </td>
              </tr>
              <tr>
                <td className="border border-[#d1d7df] py-2.5 px-4 font-medium">{t.metrics.currentCollected}</td>
                <td className="border border-[#d1d7df] py-2.5 px-4 text-end font-mono tabular-nums">
                  {formatCurrency(payload.summary.currentMonthCollected, lang)}
                </td>
              </tr>
              <tr>
                <td className="border border-[#d1d7df] py-2.5 px-4 font-medium">{t.metrics.arrearsCollected}</td>
                <td className="border border-[#d1d7df] py-2.5 px-4 text-end font-mono tabular-nums">
                  {formatCurrency(payload.summary.arrearsCollected, lang)}
                </td>
              </tr>
              <tr>
                <td className="border border-[#d1d7df] py-2.5 px-4 font-medium">{t.metrics.advanceCollected}</td>
                <td className="border border-[#d1d7df] py-2.5 px-4 text-end font-mono tabular-nums">
                  {formatCurrency(payload.summary.advanceCollected, lang)}
                </td>
              </tr>
              <tr>
                <td className="border border-[#d1d7df] py-2.5 px-4 font-bold bg-[#f8fafc]">{t.metrics.subscriptions}</td>
                <td className="border border-[#d1d7df] py-2.5 px-4 text-end font-mono tabular-nums font-bold text-[#15803d]">
                  {formatCurrency(payload.summary.totalSubscriptionsCollected, lang)}
                </td>
              </tr>
              <tr>
                <td className="border border-[#d1d7df] py-2.5 px-4 font-bold bg-[#f8fafc]">{t.metrics.expenses}</td>
                <td className="border border-[#d1d7df] py-2.5 px-4 text-end font-mono tabular-nums font-bold text-[#b91c1c]">
                  {formatCurrency(payload.summary.totalExpenses, lang)}
                </td>
              </tr>
              <tr className="bg-[#edf2f7]">
                <td className="border border-[#123a63] py-3 px-4 font-bold text-[#123a63] text-base">
                  {t.metrics.remainingBalance}
                </td>
                <td className="border border-[#123a63] py-3 px-4 text-end font-mono tabular-nums font-bold text-[#123a63] text-lg">
                  {formatCurrency(payload.summary.remainingBalance, lang)}
                </td>
              </tr>
              <tr>
                <td className="border border-[#d1d7df] py-2 px-4">{t.metrics.subscribersRatio}</td>
                <td className="border border-[#d1d7df] py-2 px-4 text-end font-mono tabular-nums">
                  {payload.summary.paidApartmentsCount}/{payload.summary.totalApartments} ({payload.summary.collectionRatePercent}%)
                </td>
              </tr>
            </tbody>
          </table>

          {payload.expenses.filter((e) => e.status === "active").length > 0 && (
            <div>
              <h3 className="text-sm font-bold text-[#123a63] mb-2">{t.expenses.title}</h3>
              <table className="w-full text-xs border-collapse border border-[#d1d7df]">
                <thead>
                  <tr className="bg-[#f8fafc]">
                    <th className="border border-[#d1d7df] py-1.5 px-2 text-start">{t.expenses.dateLabel}</th>
                    <th className="border border-[#d1d7df] py-1.5 px-2 text-start">{t.expenses.descriptionLabel}</th>
                    <th className="border border-[#d1d7df] py-1.5 px-2 text-start">{t.expenses.beneficiaryLabel}</th>
                    <th className="border border-[#d1d7df] py-1.5 px-2 text-end">{t.expenses.amountLabel}</th>
                  </tr>
                </thead>
                <tbody>
                  {payload.expenses
                    .filter((e) => e.status === "active")
                    .map((e) => (
                      <tr key={e.id}>
                        <td className="border border-[#d1d7df] py-1.5 px-2 font-mono">{e.date}</td>
                        <td className="border border-[#d1d7df] py-1.5 px-2">{e.description}</td>
                        <td className="border border-[#d1d7df] py-1.5 px-2">{e.beneficiary || "—"}</td>
                        <td className="border border-[#d1d7df] py-1.5 px-2 text-end font-mono tabular-nums">
                          {formatCurrency(e.amount, lang)}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="pt-8 flex justify-between text-xs text-[#4b5563]">
            <div>{t.receipts.stampLabel}</div>
            <div>{formatMonthLabel(payload.summary.month, lang)}</div>
          </div>
        </div>
      )}
    </div>
  );
};
