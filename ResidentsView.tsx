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

  // Sync external preselected apartment (e.g. from Arrears view "Pay Now")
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
          <h1 className="text-2xl font-bold text-[#123a63]">{t.residents.title}</h1>
          <p className="text-xs text-[#5c6877] mt-1">
            {getBuildingDisplayName(building.id, lang)} · {formatMonthLabel(settings.activeMonth, lang)}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onToggleShowAllMonths(!settings.showAllMonths)}
          className={`h-10 px-3.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-2 transition-colors self-start sm:self-auto whitespace-nowrap ${
            settings.showAllMonths
              ? "bg-[#123a63] text-white border-[#123a63]"
              : "bg-white text-[#123a63] border-[#d1d7df] hover:border-[#123a63]"
          }`}
        >
          <CalendarDays className="w-4 h-4" />
          <span>{settings.showAllMonths ? t.residents.activeMonthOnly : t.residents.showAllMonths}</span>
        </button>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="bg-white border border-[#dde2e8] rounded-xl p-3.5 flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#6b7280] absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.residents.searchPlaceholder}
            className="w-full h-10 ps-9 pe-3 rounded-lg border border-[#d1d7df] bg-[#f8fafc] text-sm focus:outline-none focus:border-[#123a63] focus:bg-white"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#f2f3f5] rounded-lg overflow-x-auto">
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
              className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap transition-colors ${
                filter === key
                  ? "bg-white text-[#123a63] shadow-sm"
                  : "text-[#4b5563] hover:text-[#111827]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* 40 Apartments Table */}
      <div className="bg-white border border-[#dde2e8] rounded-xl overflow-hidden">
        {filteredApartments.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#5c6877]">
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
                <tr className="bg-[#f8fafc] border-b border-[#eaedf2] text-xs font-semibold text-[#4b5563]">
                  <th className="py-3 px-3 text-start sticky start-0 bg-[#f8fafc] z-10">
                    {t.common.apartment}
                  </th>
                  <th className="py-3 px-3 text-start">{t.residents.residentName}</th>
                  {!settings.showAllMonths && (
                    <>
                      <th className="py-3 px-3 text-start">{t.residents.phone}</th>
                      <th className="py-3 px-3 text-start">{t.common.status}</th>
                    </>
                  )}
                  {settings.showAllMonths &&
                    yearMonths.map((ym) => (
                      <th
                        key={ym}
                        className={`py-2.5 px-1.5 text-center font-mono text-[11px] ${
                          ym === settings.activeMonth ? "bg-[#e8eff7] text-[#123a63]" : ""
                        }`}
                      >
                        {ym.slice(5)}
                      </th>
                    ))}
                  <th className="py-3 px-3 text-end">{t.common.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eef1f5]">
                {filteredApartments.map((apt) => {
                  const paidSet = paidIndex.get(apt.number) || new Set<string>();
                  const isPaidActive = paidSet.has(settings.activeMonth);
                  const streak = arrearsMap.get(apt.number) || 0;
                  const isArrears = streak >= settings.elevatorAlertThreshold;

                  return (
                    <tr key={apt.number} className="hover:bg-[#f8fafc] transition-colors">
                      <td className="py-2.5 px-3 font-mono tabular-nums font-bold text-[#123a63] whitespace-nowrap sticky start-0 bg-white">
                        {t.residents.aptLabel} {apt.number}
                      </td>
                      <td className="py-2.5 px-3 text-[#111827]">
                        {apt.residentName || <span className="text-[#9ca3af] text-xs">—</span>}
                      </td>

                      {!settings.showAllMonths && (
                        <>
                          <td
                            className="py-2.5 px-3 font-mono tabular-nums text-xs text-[#4b5563]"
                            dir="ltr"
                          >
                            {apt.phone || "—"}
                          </td>
                          <td className="py-2.5 px-3 text-xs font-semibold whitespace-nowrap">
                            {isPaidActive ? (
                              <span className="text-[#15803d] inline-flex items-center gap-1">
                                <Check className="w-3.5 h-3.5" />
                                {t.residents.statusPaid}
                              </span>
                            ) : isArrears ? (
                              <span className="text-[#b91c1c]">
                                {t.residents.statusArrears} ({streak})
                              </span>
                            ) : (
                              <span className="text-[#6b7280]">{t.residents.statusUnpaid}</span>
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
                                ym === settings.activeMonth ? "bg-[#f0f5fb]" : ""
                              }`}
                            >
                              <span
                                className={`inline-block w-6 h-6 leading-6 rounded text-[11px] font-bold ${
                                  ok
                                    ? "bg-[#dcfce7] text-[#15803d]"
                                    : "bg-[#f2f3f5] text-[#9ca3af]"
                                }`}
                                title={formatMonthLabel(ym, lang)}
                              >
                                {ok ? "✓" : "–"}
                              </span>
                            </td>
                          );
                        })}

                      <td className="py-2.5 px-3 text-end whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {canEditResidents && (
                            <button
                              type="button"
                              onClick={() => openEdit(apt)}
                              title={t.residents.editResident}
                              className="p-2 rounded-lg border border-[#d1d7df] text-[#4b5563] hover:text-[#123a63] hover:border-[#123a63] bg-white transition-colors"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {canRecordPayments && (
                            <button
                              type="button"
                              onClick={() => openPayment(apt)}
                              className="px-3 py-1.5 rounded-lg bg-[#123a63] hover:bg-[#0c2845] text-white text-xs font-semibold inline-flex items-center gap-1 transition-colors"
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 no-print">
          <div className="w-full max-w-md bg-white border border-[#dde2e8] rounded-xl shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#eaedf2]">
              <h3 className="text-base font-bold text-[#123a63]">
                {t.residents.editResident} · {t.residents.aptLabel} {editingApt.number}
              </h3>
              <button
                type="button"
                onClick={() => setEditingApt(null)}
                className="p-1.5 rounded-lg text-[#6b7280] hover:bg-[#f2f3f5]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveResident} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#374151] mb-1.5">
                  {t.residents.residentName}
                </label>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-[#d1d7df] text-sm focus:outline-none focus:border-[#123a63]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#374151] mb-1.5">
                  {t.residents.phone}
                </label>
                <input
                  type="tel"
                  dir="ltr"
                  placeholder="0550123456"
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-[#d1d7df] text-sm font-mono focus:outline-none focus:border-[#123a63]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#374151] mb-1.5">
                  {t.residents.noteLabel}
                </label>
                <textarea
                  rows={2}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#d1d7df] text-sm focus:outline-none focus:border-[#123a63]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingApt(null)}
                  className="px-4 py-2 rounded-lg border border-[#d1d7df] text-xs font-semibold text-[#374151]"
                >
                  {t.common.cancel}
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#123a63] hover:bg-[#0c2845] text-white text-xs font-semibold"
                >
                  {t.residents.saveResident}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Period Payment Modal with arrears / current / advance breakdown */}
      {payingApt && canRecordPayments && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 no-print">
          <div className="w-full max-w-lg bg-white border border-[#dde2e8] rounded-xl shadow-xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#eaedf2] shrink-0">
              <div>
                <h3 className="text-base font-bold text-[#123a63]">
                  {t.residents.recordPayment} · {t.residents.aptLabel} {payingApt.number}
                </h3>
                <p className="text-xs text-[#5c6877]">
                  {getBuildingDisplayName(building.id, lang)}
                  {payingApt.residentName ? ` · ${payingApt.residentName}` : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPayingApt(null)}
                className="p-1.5 rounded-lg text-[#6b7280] hover:bg-[#f2f3f5]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmPayment} className="p-5 space-y-4 overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#374151] mb-1.5">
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
                    className="w-full h-10 px-3 rounded-lg border border-[#d1d7df] font-mono tabular-nums text-sm focus:outline-none focus:border-[#123a63]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#374151] mb-1.5">
                    {t.residents.toMonth}
                  </label>
                  <input
                    type="month"
                    value={toMonth}
                    min={fromMonth}
                    onChange={(e) => setToMonth(e.target.value)}
                    required
                    className="w-full h-10 px-3 rounded-lg border border-[#d1d7df] font-mono tabular-nums text-sm focus:outline-none focus:border-[#123a63]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#374151] mb-1.5">
                    {t.residents.paymentMethod}
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(e) =>
                      setPaymentMethod(e.target.value as "cash" | "baridimob" | "transfer")
                    }
                    className="w-full h-10 px-3 rounded-lg border border-[#d1d7df] text-sm bg-white focus:outline-none focus:border-[#123a63]"
                  >
                    <option value="cash">{t.residents.methodCash}</option>
                    <option value="baridimob">{t.residents.methodBaridimob}</option>
                    <option value="transfer">{t.residents.methodTransfer}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#374151] mb-1.5">
                    {t.residents.noteLabel}
                  </label>
                  <input
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-[#d1d7df] text-sm focus:outline-none focus:border-[#123a63]"
                  />
                </div>
              </div>

              {/* Allocation breakdown preview */}
              {allocationPreview && (
                <div className="bg-[#f8fafc] border border-[#dde2e8] rounded-lg p-3.5 space-y-2.5">
                  <div className="text-xs text-[#5c6877]">{t.residents.alreadyPaidHint}</div>
                  {allocationPreview.items.length === 0 ? (
                    <div className="text-xs font-semibold text-[#b45309]">
                      {t.residents.noMonthsSelected}
                    </div>
                  ) : (
                    <>
                      <div className="max-h-40 overflow-y-auto divide-y divide-[#e5e9ef]">
                        {allocationPreview.items.map((item) => (
                          <div
                            key={item.month}
                            className="py-1.5 flex items-center justify-between text-xs"
                          >
                            <span className="font-mono tabular-nums font-medium text-[#111827]">
                              {formatMonthLabel(item.month, lang)}
                            </span>
                            <span
                              className={`font-semibold ${
                                item.category === "arrears"
                                  ? "text-[#b91c1c]"
                                  : item.category === "advance"
                                    ? "text-[#1d4ed8]"
                                    : "text-[#15803d]"
                              }`}
                            >
                              {item.category === "arrears"
                                ? t.residents.catArrears
                                : item.category === "advance"
                                  ? t.residents.catAdvance
                                  : t.residents.catCurrent}
                            </span>
                            <span className="font-mono tabular-nums font-semibold text-[#111827]">
                              {formatCurrency(item.amount, lang)}
                            </span>
                          </div>
                        ))}
                      </div>

                      <div className="pt-2 border-t border-[#d1d7df] flex items-center justify-between">
                        <span className="text-xs font-semibold text-[#374151]">
                          {t.residents.totalDue} ({allocationPreview.items.length}{" "}
                          {t.residents.monthsCount})
                        </span>
                        <span className="text-lg font-bold font-mono tabular-nums text-[#123a63]">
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
                  className="px-4 py-2 rounded-lg border border-[#d1d7df] text-xs font-semibold text-[#374151]"
                >
                  {t.common.cancel}
                </button>
                <button
                  type="submit"
                  disabled={!allocationPreview || allocationPreview.items.length === 0}
                  className="px-4 py-2 rounded-lg bg-[#123a63] hover:bg-[#0c2845] disabled:opacity-50 text-white text-xs font-semibold"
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
