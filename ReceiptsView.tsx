import React, { useMemo, useState } from "react";
import {
  Ban,
  Calendar,
  CheckCircle2,
  Eye,
  Printer,
  Receipt,
  Search,
} from "lucide-react";
import { Dictionary } from "./i18n";
import { getBuildingDisplayName } from "./useAppStore";
import { BuildingData, Lang, ReceiptRecord } from "./types";
import { formatCurrency, formatMonthLabel } from "./months";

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
  const [search, setSearch] = useState("");
  const [monthOnly, setMonthOnly] = useState(true);
  const [hideCancelled, setHideCancelled] = useState(false);

  const receipts = Array.isArray(building?.receipts) ? building.receipts : [];

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return receipts.filter((r) => {
      const isCancelled = Boolean(r.cancelledAt || r.status === "cancelled");
      if (hideCancelled && isCancelled) return false;
      if (monthOnly && r.recordedMonth !== activeMonth) return false;
      if (!q) return true;
      return (
        String(r.receiptNumber || r.id).toLowerCase().includes(q) ||
        String(r.apartmentNumber).includes(q)
      );
    });
  }, [receipts, search, monthOnly, hideCancelled, activeMonth]);

  const activeTotal = useMemo(
    () =>
      filtered
        .filter((r) => !r.cancelledAt && r.status !== "cancelled")
        .reduce((sum, r) => sum + (r.totalAmount || 0), 0),
    [filtered]
  );

  const buildingName = getBuildingDisplayName(building.id, lang);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-2 text-[11px] font-semibold text-indigo-700 bg-indigo-500/10 px-2.5 py-1 rounded-full mb-2">
            <span>{buildingName}</span>
            <span className="text-indigo-300">·</span>
            <span className="font-mono tabular-nums">
              {formatMonthLabel(activeMonth, lang)}
            </span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            {t.nav.receipts}
          </h1>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-2xl px-4 py-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <div className="text-[10px] font-medium text-slate-500">
            {lang === "ar" ? "إجمالي الوصلات السارية" : "Active Receipts Total"}
          </div>
          <div className="text-base font-bold font-mono tabular-nums text-emerald-700">
            {formatCurrency(activeTotal, lang)}
          </div>
        </div>
      </div>

      {/* Toolbar */}
      <div className="bg-white border border-slate-200/80 rounded-2xl p-3 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex flex-col md:flex-row items-stretch md:items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              lang === "ar" ? "بحث برقم الوصل أو الشقة..." : "Search by receipt or unit..."
            }
            className="w-full h-10 ps-10 pe-3 rounded-xl border border-slate-200/80 bg-slate-50/70 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 focus:bg-white transition-all"
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setMonthOnly((v) => !v)}
            className={`h-10 px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-2 transition-colors ${
              monthOnly
                ? "bg-indigo-600 text-white border-indigo-600"
                : "bg-white text-slate-700 border-slate-200/80 hover:bg-slate-50"
            }`}
          >
            <Calendar className="w-4 h-4" />
            <span>
              {monthOnly
                ? lang === "ar"
                  ? "الشهر النشط"
                  : "Active month"
                : lang === "ar"
                  ? "كل الأشهر"
                  : "All months"}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setHideCancelled((v) => !v)}
            className={`h-10 px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-2 transition-colors ${
              hideCancelled
                ? "bg-slate-900 text-white border-slate-900"
                : "bg-white text-slate-700 border-slate-200/80 hover:bg-slate-50"
            }`}
          >
            <Ban className="w-4 h-4" />
            <span>
              {lang === "ar" ? "إخفاء الملغاة" : "Hide cancelled"}
            </span>
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200/80 rounded-2xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-500 flex flex-col items-center gap-2">
            <Receipt className="w-5 h-5 text-slate-400" />
            <span>
              {lang === "ar" ? "لا توجد وصلات مطابقة." : "No matching receipts found."}
            </span>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse min-w-[680px]">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4 text-start">{t.receipts?.number ?? "N°"}</th>
                  <th className="py-3 px-4 text-start">{t.common.apartment}</th>
                  <th className="py-3 px-4 text-start">
                    {lang === "ar" ? "الفترة" : "Period"}
                  </th>
                  <th className="py-3 px-4 text-start">{t.common.status}</th>
                  <th className="py-3 px-4 text-start">
                    {lang === "ar" ? "المبلغ" : "Amount"}
                  </th>
                  <th className="py-3 px-4 text-end">{t.common.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((r) => {
                  const isCancelled = Boolean(r.cancelledAt || r.status === "cancelled");
                  const period =
                    r.fromMonth && r.toMonth && r.fromMonth !== r.toMonth
                      ? `${r.fromMonth} → ${r.toMonth}`
                      : r.fromMonth || r.recordedMonth;

                  return (
                    <tr
                      key={r.id}
                      className={`transition-colors ${
                        isCancelled ? "bg-slate-50/60" : "hover:bg-slate-50/80"
                      }`}
                    >
                      <td className="py-3 px-4 font-mono tabular-nums font-bold text-slate-900 whitespace-nowrap">
                        {r.receiptNumber || r.id}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-slate-800 whitespace-nowrap">
                        {t.residents.aptLabel} {r.apartmentNumber}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap">
                        {period}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${
                            isCancelled
                              ? "bg-rose-500/10 text-rose-700 border border-rose-200/80"
                              : "bg-emerald-500/10 text-emerald-700 border border-emerald-200/80"
                          }`}
                        >
                          {isCancelled ? (
                            <Ban className="w-3 h-3" />
                          ) : (
                            <CheckCircle2 className="w-3 h-3" />
                          )}
                          {isCancelled
                            ? t.receipts.statusCancelled
                            : lang === "ar"
                              ? "ساري"
                              : "Active"}
                        </span>
                      </td>
                      <td
                        className={`py-3 px-4 font-mono tabular-nums font-semibold whitespace-nowrap ${
                          isCancelled ? "line-through text-slate-400" : "text-slate-900"
                        }`}
                      >
                        {formatCurrency(r.totalAmount, lang)}
                      </td>
                      <td className="py-3 px-4 text-end whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onOpenReceipt(r)}
                            className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center gap-1 transition-colors"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>{lang === "ar" ? "عرض" : "View"}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onPrintReceipt(r)}
                            title={lang === "ar" ? "طباعة" : "Print"}
                            className="p-2 rounded-xl border border-slate-200/80 bg-white hover:bg-slate-50 text-slate-700 transition-colors"
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
