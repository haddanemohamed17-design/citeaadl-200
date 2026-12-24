import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  CalendarClock,
  CreditCard,
  Phone,
  Search,
  ShieldAlert,
} from "lucide-react";
import { Dictionary } from "./i18n";
import { getBuildingDisplayName } from "./useAppStore";
import { BuildingData, GlobalSettings, Lang } from "./types";
import { computeBuildingArrears } from "./finance";
import { formatCurrency, formatMonthLabel } from "./months";

interface ArrearsViewProps {
  t: Dictionary;
  lang: Lang;
  building: BuildingData;
  settings: GlobalSettings;
  onPayNow: (apartmentNumber: number) => void;
  onSwitchToStartMonth: (month: string) => void;
}

export const ArrearsView: React.FC<ArrearsViewProps> = ({
  t,
  lang,
  building,
  settings,
  onPayNow,
  onSwitchToStartMonth,
}) => {
  const [search, setSearch] = useState("");
  const [onlyAlerts, setOnlyAlerts] = useState(false);

  const arrears = useMemo(
    () => computeBuildingArrears(building, settings.activeMonth, settings),
    [building, settings]
  );

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return arrears.items.filter((item) => {
      const isAlert = item.consecutiveUnpaidMonths >= settings.elevatorAlertThreshold;
      if (onlyAlerts && !isAlert) return false;
      if (!q) return true;
      return (
        String(item.apartment.number).includes(q) ||
        item.apartment.residentName.toLowerCase().includes(q) ||
        item.apartment.phone.toLowerCase().includes(q)
      );
    });
  }, [arrears.items, onlyAlerts, search, settings.elevatorAlertThreshold]);

  const totalEstimatedArrears = useMemo(
    () => filteredItems.reduce((sum, item) => sum + (item.estimatedAmount || 0), 0),
    [filteredItems]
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
              {formatMonthLabel(settings.activeMonth, lang)}
            </span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            {t.nav.arrears}
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {lang === "ar"
              ? `عتبة تنبيه المصعد: ${settings.elevatorAlertThreshold} أشهر متتالية`
              : `Elevator alert threshold: ${settings.elevatorAlertThreshold} months`}
          </p>
        </div>

        {settings.startMonth && settings.startMonth !== settings.activeMonth && (
          <button
            type="button"
            onClick={() => onSwitchToStartMonth(settings.startMonth)}
            className="h-10 px-3.5 rounded-xl border border-slate-200/80 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-2 self-start sm:self-auto transition-colors"
          >
            <CalendarClock className="w-4 h-4 text-indigo-600" />
            <span className="font-mono tabular-nums">{settings.startMonth}</span>
          </button>
        )}
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="bg-white/95 border border-slate-200/80 rounded-2xl p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <div className="text-xs font-medium text-slate-500">
            {lang === "ar" ? "الشقق المتأخرة" : "Units in Arrears"}
          </div>
          <div className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {arrears.items.length}
          </div>
        </div>
        <div className="bg-white/95 border border-slate-200/80 rounded-2xl p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <div className="text-xs font-medium text-slate-500">
            {lang === "ar" ? "تنبيهات العتبة" : "Threshold Alerts"}
          </div>
          <div className="text-xl font-bold font-mono tabular-nums text-amber-700 mt-1">
            {arrears.alertCount}
          </div>
        </div>
        <div className="bg-white/95 border border-slate-200/80 rounded-2xl p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <div className="text-xs font-medium text-slate-500">
            {lang === "ar" ? "المتأخرات المقدّرة" : "Estimated Arrears"}
          </div>
          <div className="text-xl font-bold font-mono tabular-nums text-indigo-700 mt-1">
            {formatCurrency(totalEstimatedArrears, lang)}
          </div>
        </div>
      </div>

      {/* Toolbar */}
      <div className="bg-white border border-slate-200/80 rounded-2xl p-3 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.residents.searchPlaceholder}
            className="w-full h-10 ps-10 pe-3 rounded-xl border border-slate-200/80 bg-slate-50/70 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 focus:bg-white transition-all"
          />
        </div>

        <button
          type="button"
          onClick={() => setOnlyAlerts((v) => !v)}
          className={`h-10 px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap transition-colors ${
            onlyAlerts
              ? "bg-amber-500/15 text-amber-800 border-amber-300/80"
              : "bg-white text-slate-700 border-slate-200/80 hover:bg-slate-50"
          }`}
        >
          <ShieldAlert className="w-4 h-4" />
          <span>{lang === "ar" ? "العتبة فقط" : "Alerts only"}</span>
        </button>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200/80 rounded-2xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">
        {filteredItems.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-500">
            {lang === "ar" ? "لا توجد متأخرات مطابقة للتصفية الحالية." : "No arrears match this filter."}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse min-w-[640px]">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4 text-start">{t.common.apartment}</th>
                  <th className="py-3 px-4 text-start">{t.residents.residentName}</th>
                  <th className="py-3 px-4 text-start">{t.residents.phone}</th>
                  <th className="py-3 px-4 text-start">
                    {lang === "ar" ? "أشهر متتالية" : "Streak"}
                  </th>
                  <th className="py-3 px-4 text-start">
                    {lang === "ar" ? "التقدير" : "Estimated"}
                  </th>
                  <th className="py-3 px-4 text-end">{t.common.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredItems.map((item) => {
                  const isAlert =
                    item.consecutiveUnpaidMonths >= settings.elevatorAlertThreshold;
                  return (
                    <tr key={item.apartment.number} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4 font-mono tabular-nums font-bold text-slate-900 whitespace-nowrap">
                        {t.residents.aptLabel} {item.apartment.number}
                      </td>
                      <td className="py-3 px-4 text-slate-800 font-medium">
                        {item.apartment.residentName || (
                          <span className="text-slate-400 text-xs">—</span>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-500" dir="ltr">
                        {item.apartment.phone ? (
                          <a
                            href={`tel:${item.apartment.phone}`}
                            className="inline-flex items-center gap-1 hover:text-indigo-600"
                          >
                            <Phone className="w-3 h-3" />
                            {item.apartment.phone}
                          </a>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-mono tabular-nums font-semibold px-2.5 py-0.5 rounded-full ${
                            isAlert
                              ? "bg-rose-500/10 text-rose-700 border border-rose-200/80"
                              : "bg-amber-500/10 text-amber-700 border border-amber-200/80"
                          }`}
                        >
                          {isAlert && <AlertTriangle className="w-3 h-3" />}
                          {item.consecutiveUnpaidMonths}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                        {formatCurrency(item.estimatedAmount || 0, lang)}
                      </td>
                      <td className="py-3 px-4 text-end whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onPayNow(item.apartment.number)}
                          className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors shadow-2xs"
                        >
                          <CreditCard className="w-3.5 h-3.5" />
                          <span>{t.residents.recordPayment}</span>
                        </button>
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
