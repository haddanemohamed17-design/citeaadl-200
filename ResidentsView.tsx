import React, { useMemo, useState } from "react";
import { CalendarDays, Check, CreditCard, Edit3, Search, X } from "lucide-react";
import { Dictionary } from "./i18n";
import { getBuildingDisplayName } from "./useAppStore";
import {
  Apartment,
  BuildingData,
  BuildingId,
  GlobalSettings,
  Lang,
  ReceiptRecord,
} from "./types";
import {
  buildPaidMonthsIndex,
  buildPaymentAllocation,
  computeBuildingArrears,
} from "./finance";
import {
  formatCurrency,
  formatMonthLabel,
  listYearMonths,
  parseYearMonth,
} from "./months";

interface ResidentsViewProps {
  t: Dictionary;
  lang: Lang;
  building: BuildingData;
  settings: GlobalSettings;
  canEditResidents?: boolean;
  canRecordPayments?: boolean;
  preselectedAptForPayment?: number | null;
  onClearPreselectedApt?: () => void;
  onToggleShowAllMonths: (val: boolean) => void;
  onUpdateApartment: (buildingId: BuildingId, aptNumber: number, patch: Partial<Apartment>) => void;
  onRecordPayment: (params: {
    buildingId: BuildingId;
    apartmentNumber: number;
    fromMonth: string;
    toMonth: string;
    paymentMethod: "cash" | "baridimob" | "transfer";
    note: string;
  }) => ReceiptRecord | null;
  onReceiptIssued: (receipt: ReceiptRecord) => void;
  onToast: (msg: string) => void;
}

type ResidentFilter = "all" | "paid" | "unpaid" | "arrears";

export const ResidentsView: React.FC<ResidentsViewProps> = ({
  t,
  lang,
  building,
  settings,
  canEditResidents = true,
  canRecordPayments = true,
  preselectedAptForPayment,
  onClearPreselectedApt,
  onToggleShowAllMonths,
  onUpdateApartment,
  onRecordPayment,
  onReceiptIssued,
  onToast,
}) => {
  const apartments = Array.isArray(building?.apartments) ? building.apartments : [];

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<ResidentFilter>("all");
  const [editingApt, setEditingApt] = useState<Apartment | null>(null);
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editNotes, setEditNotes] = useState("");

  const [payingApt, setPayingApt] = useState<Apartment | null>(() =>
    preselectedAptForPayment
      ? apartments.find((a) => a.number === preselectedAptForPayment) || null
      : null
  );
  const [fromMonth, setFromMonth] = useState(settings.activeMonth);
  const [toMonth, setToMonth] = useState(settings.activeMonth);
  const [paymentMethod, setPaymentMethod] = useState<"cash" | "baridimob" | "transfer">("cash");
  const [note, setNote] = useState("");

  React.useEffect(() => {
    if (preselectedAptForPayment) {
      const target = apartments.find((a) => a.number === preselectedAptForPayment);
      if (target && canRecordPayments) {
        setPayingApt(target);
        setFromMonth(settings.activeMonth);
        setToMonth(settings.activeMonth);
        setNote("");
      }
      onClearPreselectedApt?.();
    }
  }, [
    preselectedAptForPayment,
    apartments,
    settings.activeMonth,
    onClearPreselectedApt,
    canRecordPayments,
  ]);

  const paidIndex = useMemo(() => buildPaidMonthsIndex(building), [building]);
  const arrearsMap = useMemo(() => {
    const res = computeBuildingArrears(building, settings.activeMonth, settings);
    const map = new Map<number, number>();
    res.items.forEach((x) => map.set(x.apartment.number, x.consecutiveUnpaidMonths));
    return map;
  }, [building, settings]);

  const activeYear = parseYearMonth(settings.activeMonth).year;
  const yearMonths = useMemo(() => listYearMonths(activeYear), [activeYear]);

  const filteredApartments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return apartments.filter((apt) => {
      const paidSet = paidIndex.get(apt.number) || new Set<string>();
      const isPaid = paidSet.has(settings.activeMonth);
      const streak = arrearsMap.get(apt.number) || 0;

      if (filter === "paid" && !isPaid) return false;
      if (filter === "unpaid" && isPaid) return false;
      if (filter === "arrears" && streak < settings.elevatorAlertThreshold) return false;

      if (!q) return true;
      return (
        String(apt.number).includes(q) ||
        apt.residentName.toLowerCase().includes(q) ||
        apt.phone.toLowerCase().includes(q)
      );
    });
  }, [
    apartments,
    paidIndex,
    arrearsMap,
    search,
    filter,
    settings.activeMonth,
    settings.elevatorAlertThreshold,
  ]);

  const openEdit = (apt: Apartment) => {
    if (!canEditResidents) return;
    setEditingApt(apt);
    setEditName(apt.residentName);
    setEditPhone(apt.phone);
    setEditNotes(apt.notes || "");
  };

  const handleSaveResident = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingApt || !canEditResidents) return;
    onUpdateApartment(building.id, editingApt.number, {
      residentName: editName.trim(),
      phone: editPhone.trim(),
      notes: editNotes.trim(),
    });
    setEditingApt(null);
    onToast(t.settings.savedToast);
  };

  const openPayment = (apt: Apartment) => {
    if (!canRecordPayments) return;
    setPayingApt(apt);
    setFromMonth(settings.activeMonth);
    setToMonth(settings.activeMonth);
    setPaymentMethod("cash");
    setNote("");
  };

  const allocationPreview = useMemo(() => {
    if (!payingApt) return null;
    return buildPaymentAllocation(
      building,
      payingApt.number,
      fromMonth,
      toMonth,
      settings.activeMonth,
      settings
    );
  }, [payingApt, building, fromMonth, toMonth, settings]);

  const handleConfirmPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingApt || !canRecordPayments || !allocationPreview || allocationPreview.items.length === 0) {
      return;
    }
    const receipt = onRecordPayment({
      buildingId: building.id,
      apartmentNumber: payingApt.number,
      fromMonth,
      toMonth,
      paymentMethod,
      note,
    });
    if (receipt) {
      setPayingApt(null);
      onToast(t.residents.paymentSavedMsg);
      onReceiptIssued(receipt);
    }
  };

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-2 text-[11px] font-semibold text-indigo-700 bg-indigo-500/10 px-2.5 py-1 rounded-full mb-2">
            <span>{getBuildingDisplayName(building.id, lang)}</span>
            <span className="text-indigo-300">·</span>
            <span className="font-mono tabular-nums">
              {formatMonthLabel(settings.activeMonth, lang)}
            </span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            {t.residents.title}
          </h1>
        </div>

        <button
          type="button"
          onClick={() => onToggleShowAllMonths(!settings.showAllMonths)}
          className={`h-10 px-4 rounded-xl border text-xs font-semibold inline-flex items-center gap-2 transition-all self-start sm:self-auto whitespace-nowrap ${
            settings.showAllMonths
              ? "bg-indigo-600 text-white border-indigo-600 shadow-xs shadow-indigo-600/20"
              : "bg-white text-slate-700 border-slate-200/80 hover:bg-slate-50"
          }`}
        >
          <CalendarDays className="w-4 h-4" />
          <span>
            {settings.showAllMonths ? t.residents.activeMonthOnly : t.residents.showAllMonths}
          </span>
        </button>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="bg-white border border-slate-200/80 rounded-2xl p-3 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex flex-col md:flex-row items-stretch md:items-center gap-3">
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

        <div className="flex items-center justify-between md:justify-end gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl overflow-x-auto">
            {(
              [
                ["all", t.residents.filterAll],
                ["paid", t.residents.filterPaid],
                ["unpaid", t.residents.filterUnpaid],
                ["arrears", t.residents.filterArrears],
              ] as [ResidentFilter, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                  filter === key
                    ? "bg-white text-indigo-700 shadow-2xs ring-1 ring-indigo-500/15"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <span className="hidden sm:inline-flex items-center text-[11px] font-mono tabular-nums font-semibold text-slate-600 bg-slate-100 px-2.5 py-1.5 rounded-xl shrink-0">
            {filteredApartments.length}/{apartments.length}
          </span>
        </div>
      </div>

      {/* 40 Apartments Table */}
      <div className="bg-white border border-slate-200/80 rounded-2xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">
        {filteredApartments.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-500">
            {t.residents.emptyFilter}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table
              className={`w-full text-sm border-collapse ${
                settings.showAllMonths ? "min-w-[1050px]" : "min-w-[640px]"
              }`}
            >
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4 text-start sticky start-0 bg-slate-50 z-10">
                    {t.common.apartment}
                  </th>
                  <th className="py-3 px-4 text-start">{t.residents.residentName}</th>
                  {!settings.showAllMonths && (
                    <>
                      <th className="py-3 px-4 text-start">{t.residents.phone}</th>
                      <th className="py-3 px-4 text-start">{t.common.status}</th>
                    </>
                  )}
                  {settings.showAllMonths &&
                    yearMonths.map((ym) => (
                      <th
                        key={ym}
                        className={`py-2.5 px-1.5 text-center font-mono text-[11px] ${
                          ym === settings.activeMonth
                            ? "bg-indigo-500/10 text-indigo-700"
                            : ""
                        }`}
                      >
                        {ym.slice(5)}
                      </th>
                    ))}
                  <th className="py-3 px-4 text-end">{t.common.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredApartments.map((apt) => {
                  const paidSet = paidIndex.get(apt.number) || new Set<string>();
                  const isPaidActive = paidSet.has(settings.activeMonth);
                  const streak = arrearsMap.get(apt.number) || 0;
                  const isArrears = streak >= settings.elevatorAlertThreshold;

                  return (
                    <tr
                      key={apt.number}
                      className="group hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="py-2.5 px-4 font-mono tabular-nums font-bold text-slate-900 whitespace-nowrap sticky start-0 bg-white group-hover:bg-slate-50/80 transition-colors">
                        {t.residents.aptLabel} {apt.number}
                      </td>
                      <td className="py-2.5 px-4 text-slate-800 font-medium">
                        {apt.residentName || <span className="text-slate-400 text-xs">—</span>}
                      </td>

                      {!settings.showAllMonths && (
                        <>
                          <td
                            className="py-2.5 px-4 font-mono tabular-nums text-xs text-slate-500"
                            dir="ltr"
                          >
                            {apt.phone || "—"}
                          </td>
                          <td className="py-2.5 px-4 text-xs font-semibold whitespace-nowrap">
                            {isPaidActive ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 border border-emerald-200/80">
                                <Check className="w-3.5 h-3.5" />
                                {t.residents.statusPaid}
                              </span>
                            ) : isArrears ? (
                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-rose-500/10 text-rose-700 border border-rose-200/80">
                                {t.residents.statusArrears} ({streak})
                              </span>
                            ) : (
                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600">
                                {t.residents.statusUnpaid}
                              </span>
                            )}
                          </td>
                        </>
                      )}

                      {settings.showAllMonths &&
                        yearMonths.map((ym) => {
                          const ok = paidSet.has(ym);
                          return (
                            <td
                              key={ym}
                              className={`py-2 px-1 text-center ${
                                ym === settings.activeMonth ? "bg-indigo-500/[0.04]" : ""
                              }`}
                            >
                              <span
                                className={`inline-block w-6 h-6 leading-6 rounded-md text-[11px] font-bold ${
                                  ok
                                    ? "bg-emerald-500/10 text-emerald-700 border border-emerald-200/70"
                                    : "bg-slate-100 text-slate-400"
                                }`}
                                title={formatMonthLabel(ym, lang)}
                              >
                                {ok ? "✓" : "–"}
                              </span>
                            </td>
                          );
                        })}

                      <td className="py-2.5 px-4 text-end whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {canEditResidents && (
                            <button
                              type="button"
                              onClick={() => openEdit(apt)}
                              title={t.residents.editResident}
                              className="p-2 rounded-xl border border-slate-200/80 text-slate-600 hover:text-indigo-700 hover:border-indigo-200 hover:bg-indigo-50/50 bg-white transition-colors"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {canRecordPayments && (
                            <button
                              type="button"
                              onClick={() => openPayment(apt)}
                              className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors shadow-2xs shadow-indigo-600/20"
                            >
                              <CreditCard className="w-3.5 h-3.5" />
                              <span>{t.residents.recordPayment}</span>
                            </button>
                          )}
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

      {/* Edit Resident Modal */}
      {editingApt && canEditResidents && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-[2px] p-4 no-print">
          <div className="w-full max-w-md bg-white border border-slate-200/80 rounded-2xl shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900">
                {t.residents.editResident} · {t.residents.aptLabel} {editingApt.number}
              </h3>
              <button
                type="button"
                onClick={() => setEditingApt(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveResident} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {t.residents.residentName}
                </label>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full h-10 px-3.5 rounded-xl border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {t.residents.phone}
                </label>
                <input
                  type="tel"
                  dir="ltr"
                  placeholder="0550123456"
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  className="w-full h-10 px-3.5 rounded-xl border border-slate-200 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {t.residents.noteLabel}
                </label>
                <textarea
                  rows={2}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingApt(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  {t.common.cancel}
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-2xs shadow-indigo-600/20"
                >
                  {t.residents.saveResident}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Period Payment Modal */}
      {payingApt && canRecordPayments && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-[2px] p-4 no-print">
          <div className="w-full max-w-lg bg-white border border-slate-200/80 rounded-2xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 shrink-0">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {t.residents.recordPayment} · {t.residents.aptLabel} {payingApt.number}
                </h3>
                <p className="text-xs text-slate-500">
                  {getBuildingDisplayName(building.id, lang)}
                  {payingApt.residentName ? ` · ${payingApt.residentName}` : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPayingApt(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmPayment} className="p-6 space-y-4 overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {t.residents.fromMonth}
                  </label>
                  <input
                    type="month"
                    value={fromMonth}
                    onChange={(e) => {
                      const val = e.target.value;
                      setFromMonth(val);
                      if (val > toMonth) setToMonth(val);
                    }}
                    required
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 font-mono tabular-nums text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {t.residents.toMonth}
                  </label>
                  <input
                    type="month"
                    value={toMonth}
                    min={fromMonth}
                    onChange={(e) => setToMonth(e.target.value)}
                    required
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 font-mono tabular-nums text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {t.residents.paymentMethod}
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(e) =>
                      setPaymentMethod(e.target.value as "cash" | "baridimob" | "transfer")
                    }
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  >
                    <option value="cash">{t.residents.methodCash}</option>
                    <option value="baridimob">{t.residents.methodBaridimob}</option>
                    <option value="transfer">{t.residents.methodTransfer}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {t.residents.noteLabel}
                  </label>
                  <input
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  />
                </div>
              </div>

              {allocationPreview && (
                <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 space-y-2.5">
                  <div className="text-xs text-slate-500">{t.residents.alreadyPaidHint}</div>
                  {allocationPreview.items.length === 0 ? (
                    <div className="text-xs font-semibold text-amber-700">
                      {t.residents.noMonthsSelected}
                    </div>
                  ) : (
                    <>
                      <div className="max-h-40 overflow-y-auto divide-y divide-slate-200/70">
                        {allocationPreview.items.map((item) => (
                          <div
                            key={item.month}
                            className="py-1.5 flex items-center justify-between text-xs"
                          >
                            <span className="font-mono tabular-nums font-medium text-slate-900">
                              {formatMonthLabel(item.month, lang)}
                            </span>
                            <span
                              className={`font-semibold ${
                                item.category === "arrears"
                                  ? "text-rose-700"
                                  : item.category === "advance"
                                    ? "text-indigo-700"
                                    : "text-emerald-700"
                              }`}
                            >
                              {item.category === "arrears"
                                ? t.residents.catArrears
                                : item.category === "advance"
                                  ? t.residents.catAdvance
                                  : t.residents.catCurrent}
                            </span>
                            <span className="font-mono tabular-nums font-semibold text-slate-900">
                              {formatCurrency(item.amount, lang)}
                            </span>
                          </div>
                        ))}
                      </div>

                      <div className="pt-2.5 border-t border-slate-200 flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-600">
                          {t.residents.totalDue} ({allocationPreview.items.length}{" "}
                          {t.residents.monthsCount})
                        </span>
                        <span className="text-lg font-bold font-mono tabular-nums text-indigo-700">
                          {formatCurrency(allocationPreview.totalAmount, lang)}
                        </span>
                      </div>
                    </>
                  )}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPayingApt(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  {t.common.cancel}
                </button>
                <button
                  type="submit"
                  disabled={!allocationPreview || allocationPreview.items.length === 0}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-semibold shadow-2xs shadow-indigo-600/20"
                >
                  {t.residents.submitPayment}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
