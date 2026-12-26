import React, { useEffect, useMemo, useState } from "react";
import { CreditCard, Search, UserCheck, X, CheckCircle2 } from "lucide-react";
import { Dictionary } from "./i18n";
import {
  ApartmentRecord,
  BuildingData,
  GlobalSettings,
  Lang,
  PaymentMethod,
  ReceiptRecord,
} from "./types";
import { formatCurrency } from "./months";

interface ResidentsViewProps {
  t: Dictionary;
  lang: Lang;
  building: BuildingData;
  settings: GlobalSettings;
  canEditResidents: boolean;
  canRecordPayments: boolean;
  preselectedAptForPayment: number | null;
  onClearPreselectedApt: () => void;
  onToggleShowAllMonths: (val: boolean) => void;
  onUpdateApartment: (
    aptNumber: number,
    patch: Partial<Pick<ApartmentRecord, "residentName" | "phone">>
  ) => void;
  onRecordPayment: (input: {
    apartmentNumber: number;
    months: string[];
    amount: number;
    method: PaymentMethod;
    note?: string;
  }) => { ok: boolean; error?: string; receipt?: ReceiptRecord };
  onReceiptIssued: (receipt: ReceiptRecord) => void;
  onToast: (msg: string) => void;
}

const MONTH_NAMES_AR = [
  "جانفي", "فيفري", "مارس", "أفريل", "ماي", "جوان",
  "جويلية", "أوت", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر",
];

function getMonthLabelLocal(monthKey: string, lang: Lang): string {
  const [year = "2026", mm = "01"] = monthKey.split("-");
  const idx = Math.max(0, Math.min(11, Number(mm) - 1));
  return lang === "ar" ? `${MONTH_NAMES_AR[idx]} ${year}` : monthKey;
}

function getMonthsForYearLocal(year: string): string[] {
  const safeYear = /^\d{4}$/.test(year) ? year : "2026";
  return Array.from({ length: 12 }, (_, i) => `${safeYear}-${String(i + 1).padStart(2, "0")}`);
}

export const ResidentsView: React.FC<ResidentsViewProps> = ({
  t,
  lang,
  building,
  settings,
  canEditResidents,
  canRecordPayments,
  preselectedAptForPayment,
  onClearPreselectedApt,
  onToggleShowAllMonths,
  onUpdateApartment,
  onRecordPayment,
  onReceiptIssued,
  onToast,
}) => {
  const [search, setSearch] = useState("");
  const [editingApt, setEditingApt] = useState<ApartmentRecord | null>(null);
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");

  const [payApt, setPayApt] = useState<ApartmentRecord | null>(null);
  const [selectedMonths, setSelectedMonths] = useState<string[]>([]);
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [note, setNote] = useState("");

  const year = (settings.activeMonth || "2026-12").slice(0, 4) || "2026";
  const allYearMonths = useMemo(() => getMonthsForYearLocal(year), [year]);
  const visibleMonths = useMemo(() => {
    if (settings.showAllMonths) return allYearMonths;
    const start = settings.startMonth || `${year}-01`;
    const active = settings.activeMonth || `${year}-12`;
    const scoped = allYearMonths.filter((m) => m >= start && m <= active);
    return scoped.length ? scoped : allYearMonths.slice(0, 6);
  }, [allYearMonths, settings.showAllMonths, settings.startMonth, settings.activeMonth, year]);

  const openPayModal = (apt: ApartmentRecord, initial?: string[]) => {
    const unpaid = visibleMonths.filter((m) => !apt.payments?.[m]);
    setPayApt(apt);
    setSelectedMonths(
      initial?.length ? initial : unpaid.length ? [unpaid[0]] : [settings.activeMonth]
    );
    setMethod("cash");
    setNote("");
  };

  useEffect(() => {
    if (!preselectedAptForPayment) return;
    const found = building.apartments.find((a) => a.number === preselectedAptForPayment);
    if (found) openPayModal(found);
    onClearPreselectedApt();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preselectedAptForPayment, building.apartments]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return building.apartments;
    return building.apartments.filter(
      (a) =>
        String(a.number).includes(q) ||
        (a.residentName || "").toLowerCase().includes(q) ||
        (a.phone || "").toLowerCase().includes(q)
    );
  }, [building.apartments, search]);

  const saveResident = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingApt || !canEditResidents) return;
    onUpdateApartment(editingApt.number, {
      residentName: editName.trim(),
      phone: editPhone.trim(),
    });
    onToast(`تم حفظ بيانات الشقة ${editingApt.number}`);
    setEditingApt(null);
  };

  const toggleMonth = (m: string) => {
    setSelectedMonths((prev) =>
      prev.includes(m) ? prev.filter((x) => x !== m) : [...prev, m]
    );
  };

  const confirmPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payApt || !canRecordPayments || selectedMonths.length === 0) return;
    const res = onRecordPayment({
      apartmentNumber: payApt.number,
      months: selectedMonths,
      amount: selectedMonths.length * settings.monthlyFee,
      method,
      note: note.trim() || undefined,
    });
    if (!res.ok) {
      onToast(res.error || t.common.error);
      return;
    }
    onToast(t.residents.paymentSaved);
    setPayApt(null);
    if (res.receipt) onReceiptIssued(res.receipt);
  };

  return (
    <div className="space-y-4">
      <div className="bg-white border border-[#dde2e8] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute top-2.5 start-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث برقم الشقة أو الاسم أو الهاتف..."
            className="w-full h-9 ps-9 pe-3 rounded-lg border border-[#d1d7df] text-xs"
          />
        </div>
        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#dde2e8] text-xs cursor-pointer">
          <input
            type="checkbox"
            checked={settings.showAllMonths}
            onChange={(e) => onToggleShowAllMonths(e.target.checked)}
          />
          <span>إظهار كل الأشهر</span>
        </label>
      </div>

      <div className="space-y-2.5">
        {filtered.map((apt) => {
          const unpaidCount = visibleMonths.filter((m) => !apt.payments?.[m]).length;
          const isExempt = apt.status === "exempt";

          return (
            <div
              key={apt.number}
              className="bg-white border border-[#dde2e8] rounded-xl p-3.5 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-sm text-[#0f2942]">
                      الشقة {apt.number}
                    </span>
                    {isExempt && (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 font-semibold">
                        معفى (من الإعدادات)
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-[#334155] truncate">
                    {apt.residentName || "غير مسمّى"}
                    {apt.phone ? ` · ${apt.phone}` : ""}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {canEditResidents && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingApt(apt);
                        setEditName(apt.residentName || "");
                        setEditPhone(apt.phone || "");
                      }}
                      className="h-8 px-2.5 rounded-lg border border-[#d1d7df] text-xs font-semibold text-[#0f2942] inline-flex items-center gap-1"
                    >
                      <UserCheck className="w-3.5 h-3.5" />
                      <span>تعديل</span>
                    </button>
                  )}
                  {canRecordPayments && (
                    <button
                      type="button"
                      onClick={() => openPayModal(apt)}
                      className="h-8 px-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center gap-1"
                    >
                      <CreditCard className="w-3.5 h-3.5" />
                      <span>دفع</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-12 gap-1">
                {visibleMonths.map((m) => {
                  const paid = Boolean(apt.payments?.[m]);
                  return (
                    <button
                      key={m}
                      type="button"
                      disabled={!canRecordPayments || paid}
                      onClick={() => !paid && openPayModal(apt, [m])}
                      className={`py-1 rounded border text-[10px] font-mono text-center ${
                        paid
                          ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                          : "bg-rose-50 text-rose-800 border-rose-200 hover:bg-rose-100"
                      }`}
                    >
                      {m.slice(5)} · {paid ? "✓" : "×"}
                    </button>
                  );
                })}
              </div>

              <div className="text-[11px] text-[#64748b] flex justify-between">
                <span>غير مدفوع: {unpaidCount} شهر</span>
                <span>{formatCurrency(unpaidCount * settings.monthlyFee, lang)}</span>
              </div>
            </div>
          );
        })}
      </div>

      {editingApt && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={() => setEditingApt(null)}
        >
          <form
            onSubmit={saveResident}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl border border-slate-200 w-full max-w-sm p-5 space-y-3"
          >
            <div className="flex items-center justify-between border-b pb-2">
              <h2 className="text-sm font-bold text-[#0f2942]">تعديل الشقة {editingApt.number}</h2>
              <button type="button" onClick={() => setEditingApt(null)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              placeholder="اسم الساكن"
              className="w-full h-9 px-3 rounded-lg border border-slate-300 text-xs"
            />
            <input
              type="text"
              value={editPhone}
              onChange={(e) => setEditPhone(e.target.value)}
              placeholder="رقم الهاتف"
              className="w-full h-9 px-3 rounded-lg border border-slate-300 text-xs"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingApt(null)}
                className="h-9 px-3 rounded-lg border text-xs"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="h-9 px-4 rounded-lg bg-[#0f2942] text-white text-xs font-semibold inline-flex items-center gap-1"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>حفظ</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {payApt && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={() => setPayApt(null)}
        >
          <form
            onSubmit={confirmPayment}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl border border-slate-200 w-full max-w-md p-5 space-y-4"
          >
            <div className="flex items-center justify-between border-b pb-2">
              <h2 className="text-sm font-bold text-[#0f2942]">تسجيل دفعة · الشقة {payApt.number}</h2>
              <button type="button" onClick={() => setPayApt(null)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-1.5 text-xs">
              {allYearMonths.map((m) => {
                const paid = Boolean(payApt.payments?.[m]);
                const active = selectedMonths.includes(m);
                return (
                  <button
                    key={m}
                    type="button"
                    disabled={paid}
                    onClick={() => toggleMonth(m)}
                    className={`h-8 rounded-lg font-mono border ${
                      paid
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200 opacity-60"
                        : active
                          ? "bg-emerald-700 text-white border-emerald-700"
                          : "bg-slate-50 text-slate-700 border-slate-200"
                    }`}
                  >
                    {getMonthLabelLocal(m, lang)}
                  </button>
                );
              })}
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <select
                value={method}
                onChange={(e) => setMethod(e.target.value as PaymentMethod)}
                className="h-9 px-2.5 rounded-lg border border-slate-300 bg-white"
              >
                <option value="cash">نقداً</option>
                <option value="baridimob">BaridiMob</option>
                <option value="transfer">تحويل</option>
              </select>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="ملاحظة (اختياري)"
                className="h-9 px-2.5 rounded-lg border border-slate-300"
              />
            </div>
            <div className="flex items-center justify-between pt-2 border-t text-xs">
              <span className="font-bold text-[#0f2942]">
                المبلغ: {formatCurrency(selectedMonths.length * settings.monthlyFee, lang)}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setPayApt(null)}
                  className="h-9 px-3 rounded-lg border"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={selectedMonths.length === 0}
                  className="h-9 px-4 rounded-lg bg-emerald-700 text-white font-semibold disabled:opacity-50"
                >
                  تأكيد الدفع
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
