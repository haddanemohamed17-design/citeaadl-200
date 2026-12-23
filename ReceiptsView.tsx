import React, { useMemo, useState } from "react";
import { Eye, MessageCircle, Printer, Receipt } from "lucide-react";
import { Dictionary } from "../i18n";
import { getBuildingDisplayName } from "../store/useAppStore";
import { BuildingData, Lang, ReceiptRecord } from "../types";
import { formatCurrency, formatDateTime, formatMonthLabel } from "../utils/months";

interface ReceiptsViewProps {
  t: Dictionary;
  lang: Lang;
  building: BuildingData;
  activeMonth: string;
  onOpenReceipt: (receipt: ReceiptRecord) => void;
  onPrintReceipt: (receipt: ReceiptRecord) => void;
}

export const ReceiptsView: React.FC<ReceiptsViewProps> = ({
  t,
  lang,
  building,
  activeMonth,
  onOpenReceipt,
  onPrintReceipt,
}) => {
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "cancelled">("all");
  const [scope, setScope] = useState<"month" | "all">("month");

  const list = useMemo(() => {
    return building.receipts.filter((r) => {
      if (scope === "month" && r.recordedMonth !== activeMonth) return false;
      if (statusFilter !== "all" && r.status !== statusFilter) return false;
      return true;
    });
  }, [building.receipts, activeMonth, scope, statusFilter]);

  const activeSum = useMemo(
    () => list.filter((r) => r.status === "active").reduce((s, r) => s + r.totalAmount, 0),
    [list]
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#123a63]">{t.receipts.title}</h1>
          <p className="text-xs text-[#5c6877] mt-1">
            {getBuildingDisplayName(building.id, lang)} · {formatMonthLabel(activeMonth, lang)} ·{" "}
            <span className="font-mono tabular-nums font-semibold text-[#15803d]">
              {formatCurrency(activeSum, lang)}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-white border border-[#dde2e8] rounded-lg">
            <button
              type="button"
              onClick={() => setScope("month")}
              className={`px-3 py-1 rounded-md text-xs font-semibold ${
                scope === "month" ? "bg-[#123a63] text-white" : "text-[#4b5563]"
              }`}
            >
              {activeMonth}
            </button>
            <button
              type="button"
              onClick={() => setScope("all")}
              className={`px-3 py-1 rounded-md text-xs font-semibold ${
                scope === "all" ? "bg-[#123a63] text-white" : "text-[#4b5563]"
              }`}
            >
              {t.receipts.filterAll}
            </button>
          </div>

          <div className="flex items-center gap-1 p-1 bg-white border border-[#dde2e8] rounded-lg">
            {(
              [
                ["all", t.receipts.filterAll],
                ["active", t.receipts.filterActive],
                ["cancelled", t.receipts.filterCancelled],
              ] as ["all" | "active" | "cancelled", string][]
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setStatusFilter(k)}
                className={`px-3 py-1 rounded-md text-xs font-semibold ${
                  statusFilter === k ? "bg-[#123a63] text-white" : "text-[#4b5563]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="bg-white border border-[#dde2e8] rounded-xl overflow-hidden">
        {list.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Receipt className="w-9 h-9 text-[#9ca3af] mx-auto" />
            <div className="text-sm font-bold text-[#111827]">{t.receipts.emptyTitle}</div>
            <p className="text-xs text-[#5c6877] max-w-md mx-auto">{t.receipts.emptySubtitle}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse min-w-[740px]">
              <thead>
                <tr className="bg-[#f8fafc] border-b border-[#eaedf2] text-xs font-semibold text-[#4b5563]">
                  <th className="py-3 px-4 text-start">{t.receipts.receiptNo}</th>
                  <th className="py-3 px-4 text-start">{t.receipts.dateTime}</th>
                  <th className="py-3 px-4 text-start">{t.common.apartment}</th>
                  <th className="py-3 px-4 text-start">{t.receipts.periodLabel}</th>
                  <th className="py-3 px-4 text-end">{t.receipts.amountLabel}</th>
                  <th className="py-3 px-4 text-center">{t.common.status}</th>
                  <th className="py-3 px-4 text-end">{t.common.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eef1f5]">
                {list.map((r) => (
                  <tr
                    key={r.id}
                    className={r.status === "cancelled" ? "bg-[#fef2f2]/40 text-[#6b7280]" : "hover:bg-[#f8fafc]"}
                  >
                    <td className="py-3 px-4 font-mono tabular-nums font-semibold text-[#123a63]">
                      {r.receiptNo}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-xs text-[#4b5563]">
                      {formatDateTime(r.createdAt, lang)}
                    </td>
                    <td className="py-3 px-4">
                      <span className="font-semibold text-[#111827]">
                        {t.residents.aptLabel} {r.apartmentNumber}
                      </span>
                      {r.residentName && (
                        <span className="text-xs text-[#5c6877] block">{r.residentName}</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs font-mono tabular-nums">
                      {r.fromMonth === r.toMonth
                        ? r.fromMonth
                        : `${r.fromMonth} → ${r.toMonth}`}{" "}
                      ({r.items.length})
                    </td>
                    <td
                      className={`py-3 px-4 text-end font-mono tabular-nums font-bold ${
                        r.status === "cancelled" ? "line-through text-[#9ca3af]" : "text-[#111827]"
                      }`}
                    >
                      {formatCurrency(r.totalAmount, lang)}
                    </td>
                    <td className="py-3 px-4 text-center text-xs font-bold">
                      {r.status === "cancelled" ? (
                        <span className="text-[#b91c1c]">{t.receipts.statusCancelled}</span>
                      ) : (
                        <span className="text-[#15803d]">{t.receipts.statusActive}</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-end whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onOpenReceipt(r)}
                          className="px-2.5 py-1.5 rounded-lg bg-[#123a63] hover:bg-[#0c2845] text-white text-xs font-semibold inline-flex items-center gap-1"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <MessageCircle className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onPrintReceipt(r)}
                          title={t.receipts.printPdf}
                          className="p-1.5 rounded-lg border border-[#d1d7df] bg-white text-[#123a63] hover:border-[#123a63]"
                        >
                          <Printer className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
