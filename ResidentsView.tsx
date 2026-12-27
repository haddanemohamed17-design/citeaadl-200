import React, { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  CreditCard,
  MessageCircle,
  Plus,
  Printer,
  Search,
  UserCheck,
  X,
} from "lucide-react";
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
  onUpdateApartment: (aptNumber: number, patch: Partial<ApartmentRecord>) => void;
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
  "جانفي",
  "فيفري",
  "مارس",
  "أفريل",
  "ماي",
  "جوان",
  "جويلية",
  "أوت",
  "سبتمبر",
  "أكتوبر",
  "نوفمبر",
  "ديسمبر",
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

function expandMonthRange(fromMonth: string, toMonth: string): string[] {
  if (!fromMonth || !toMonth) return [];
  const start = fromMonth <= toMonth ? fromMonth : toMonth;
  const end = fromMonth <= toMonth ? toMonth : fromMonth;
  const [sy, sm] = start.split("-").map(Number);
  const [ey, em] = end.split("-").map(Number);
  if (!sy || !sm || !ey || !em) return [start];

  const out: string[] = [];
  let y = sy;
  let m = sm;
  let guard = 0;
  while ((y < ey || (y === ey && m <= em)) && guard < 48) {
    out.push(`${y}-${String(m).padStart(2, "0")}`);
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
    guard += 1;
  }
  return out;
}

function normalizeWhatsAppPhone(raw?: string): string {
  if (!raw) return "";
  const digits = raw.replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("00")) return digits.slice(2);
  if (digits.startsWith("0") && digits.length === 10) return `213${digits.slice(1)}`;
  return digits;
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
  const [addMonthsMode, setAddMonthsMode] = useState(false);
  const [fromMonth, setFromMonth] = useState("2026-12");
  const [toMonth, setToMonth] = useState("2026-12");
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [note, setNote] = useState("");

  const [quickShare, setQuickShare] = useState<{
    apt: ApartmentRecord;
    receipt: ReceiptRecord;
  } | null>(null);

  const year = (settings.activeMonth || "2026-12").slice(0, 4) || "2026";
  const activeMonth = settings.activeMonth || `${year}-12`;
  const allYearMonths = useMemo(() => getMonthsForYearLocal(year), [year]);
  const visibleMonths = useMemo(() => {
    if (settings.showAllMonths) return allYearMonths;
    const start = settings.startMonth || `${year}-01`;
    const scoped = allYearMonths.filter((m) => m >= start && m <= activeMonth);
    return scoped.length ? scoped : allYearMonths;
  }, [allYearMonths, settings.showAllMonths, settings.startMonth, activeMonth, year]);

  const effectiveFee = Number(settings.monthlyFee) || 0;

  const openPayModal = (apt: ApartmentRecord) => {
    setPayApt(apt);
    setAddMonthsMode(false);
    setFromMonth(activeMonth);
    setToMonth(activeMonth);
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
      ...editingApt,
      residentName: editName.trim(),
      phone: editPhone.trim(),
    });
    onToast(`تم حفظ بيانات شقة ${editingApt.number}`);
    setEditingApt(null);
  };

  const selectedMonths = useMemo(() => {
    if (!payApt) return [];
    if (!addMonthsMode) {
      return payApt.payments?.[activeMonth] ? [] : [activeMonth];
    }
    const range = expandMonthRange(fromMonth, toMonth);
    return range.filter((m) => !payApt.payments?.[m]);
  }, [payApt, addMonthsMode, activeMonth, fromMonth, toMonth]);

  const totalSelectedAmount = selectedMonths.length * effectiveFee;

  const confirmPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payApt || !canRecordPayments || selectedMonths.length === 0) return;

    const sortedMonths = [...selectedMonths].sort();
    const amount = sortedMonths.length * effectiveFee;

    const res = onRecordPayment({
      apartmentNumber: payApt.number,
      months: sortedMonths,
      amount,
      method,
      note: note.trim() || undefined,
    });

    if (!res.ok) {
      onToast(res.error || t.common.error);
      return;
    }

    onToast(t.residents.paymentSaved);
    const completedApt = payApt;
    setPayApt(null);

    const receiptToShow: ReceiptRecord = res.receipt || {
      id: `RCP-${building.id}-${completedApt.number}-${Date.now()}`,
      buildingId: building.id,
      apartmentNumber: completedApt.number,
      months: sortedMonths,
      amount,
      method,
      recordedMonth: activeMonth,
      issuedAt: new Date().toISOString(),
      note: note.trim() || undefined,
    };

    onReceiptIssued(receiptToShow);
    setQuickShare({ apt: completedApt, receipt: receiptToShow });
  };

  const handleWhatsAppShare = () => {
    if (!quickShare) return;
    const { apt, receipt } = quickShare;
    const monthsText = receipt.months.map((m) => getMonthLabelLocal(m, lang)).join("، ");
    const methodLabel =
      receipt.method === "cash"
        ? "نقداً"
        : receipt.method === "baridimob"
          ? "BaridiMob"
          : "تحويل";
    const lines = [
      `وصل دفع مساهمة · ${building.nameAr}`,
      `الشقة: ${apt.number}${apt.residentName ? ` (${apt.residentName})` : ""}`,
      `الأشهر: ${monthsText}`,
      `المبلغ: ${formatCurrency(receipt.amount, lang)}`,
      `طريقة الدفع: ${methodLabel}`,
      `رقم الوصل: ${receipt.id}`,
    ];
    const phone = normalizeWhatsAppPhone(apt.phone);
    const url = phone
      ? `https://wa.me/${phone}?text=${encodeURIComponent(lines.join("\n"))}`
      : `https://wa.me/?text=${encodeURIComponent(lines.join("\n"))}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="space-y-4">
      <div className="bg-white border border-[#dde2e8] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute top-2.5 start-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ابحث برقم الشقة أو اسم الساكن أو الهاتف..."
            className="w-full h-9 ps-9 pe-3 rounded-xl border border-[#d1d7df] text-xs"
          />
        </div>
        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#dde2e8] text-xs cursor-pointer">
          <input
            type="checkbox"
            checked={settings.showAllMonths}
            onChange={(e) => onToggleShowAllMonths(e.target.checked)}
          />
          <span>إظهار كل الأشهر</span>
        </label>
      </div>

      <div className="bg-white border border-[#dde2e8] rounded-2xl overflow-x-auto">
        <table dir="ltr" className="w-full text-xs border-collapse">
          <thead>
            <tr className="border-b border-[#e2e8f0] text-[#64748b] bg-[#f8fafc]">
              <th className="py-3 px-4 text-left font-semibold">إجراءات</th>
              <th className="py-3 px-4 text-left font-semibold">التقدير</th>
              <th className="py-3 px-4 text-center font-semibold">أشهر غير مدفوعة</th>
              <th className="py-3 px-4 text-left font-semibold">رقم الهاتف (واتساب)</th>
              <th className="py-3 px-4 text-right font-semibold">اسم الساكن</th>
              <th className="sticky right-0 z-10 py-3 px-4 text-right font-semibold bg-[#f8fafc] border-l border-[#e2e8f0] shadow-[-4px_0_8px_-4px_rgba(15,41,66,0.12)]">
                الشقة
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#eef2f6]">
            {filtered.map((apt) => {
              const unpaidCount = visibleMonths.filter((m) => !apt.payments?.[m]).length;

              return (
                <tr key={apt.number} className="group hover:bg-[#f8fafc] transition-colors">
                  <td className="py-3 px-4 whitespace-nowrap">
                    <div className="flex items-center gap-1.5">
                      {canRecordPayments && (
                        <button
                          type="button"
                          onClick={() => openPayModal(apt)}
                          className="h-8 px-3 rounded-lg bg-[#4f46e5] hover:bg-[#4338ca] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                        >
                          <CreditCard className="w-3.5 h-3.5" />
                          <span>تسجيل دفعة</span>
                        </button>
                      )}
                      {canEditResidents && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingApt(apt);
                            setEditName(apt.residentName || "");
                            setEditPhone(apt.phone || "");
                          }}
                          title="تعديل"
                          className="h-8 px-2.5 rounded-lg border border-[#d1d7df] bg-white hover:bg-slate-50 text-[#0f2942] text-xs font-semibold inline-flex items-center gap-1"
                        >
                          <UserCheck className="w-3.5 h-3.5" />
                          <span>تعديل</span>
                        </button>
                      )}
                    </div>
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap font-mono tabular-nums text-[#334155]">
                    {formatCurrency(unpaidCount * effectiveFee, lang)}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap text-center">
                    <span
                      className={`inline-flex items-center justify-center min-w-[28px] h-6 px-2 rounded-full font-mono tabular-nums font-bold ${
                        unpaidCount === 0
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-amber-50 text-amber-800"
                      }`}
                    >
                      {unpaidCount}
                    </span>
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap font-mono text-[#475569]">
                    {apt.phone || "—"}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap text-right text-[#0f2942] font-medium">
                    {apt.residentName || "غير مسمّى"}
                  </td>
                  <td className="sticky right-0 z-10 py-3 px-4 whitespace-nowrap text-right font-bold text-[#0f2942] bg-white group-hover:bg-[#f8fafc] border-l border-[#eef2f6] shadow-[-4px_0_8px_-4px_rgba(15,41,66,0.12)]">
                    شقة {apt.number}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Edit Resident Modal */}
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
              <h2 className="text-sm font-bold text-[#0f2942]">تعديل شقة {editingApt.number}</h2>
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

      {/* Original Payment Modal: Current month only + From/To range when adding months */}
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
            <div className="flex items-center justify-between border-b pb-2.5">
              <div>
                <h2 className="text-sm font-bold text-[#0f2942]">
                  تسجيل دفعة · شقة {payApt.number}
                </h2>
                <p className="text-[11px] text-[#64748b]">
                  الشهر الحالي: {getMonthLabelLocal(activeMonth, lang)}
                  {payApt.payments?.[activeMonth] ? " (مدفوع)" : ""}
                </p>
              </div>
              <button type="button" onClick={() => setPayApt(null)}>
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center justify-between rounded-xl bg-[#f8fafc] border border-[#e2e8f0] px-3.5 py-2.5 text-xs">
              <div>
                <div className="text-[#64748b]">الشهر المحدد للدفع</div>
                <div className="font-bold text-[#0f2942] mt-0.5">
                  {selectedMonths.length > 0
                    ? selectedMonths.map((m) => getMonthLabelLocal(m, lang)).join("، ")
                    : "لا توجد أشهر غير مدفوعة ضمن التحديد"}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setAddMonthsMode((prev) => {
                    const next = !prev;
                    if (next) {
                      setFromMonth(activeMonth);
                      setToMonth(activeMonth);
                    }
                    return next;
                  });
                }}
                className="h-8 px-3 rounded-lg border border-[#cbd5e1] bg-white hover:bg-slate-50 text-[#0f2942] font-semibold inline-flex items-center gap-1 shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{addMonthsMode ? "إخفاء الأشهر" : "إضافة أشهر"}</span>
              </button>
            </div>

            {addMonthsMode && (
              <div className="space-y-2.5 rounded-xl border border-[#e2e8f0] p-3 text-xs">
                <div>
                  <label className="block font-semibold text-[#334155] mb-1">من الشهر</label>
                  <select
                    value={fromMonth}
                    onChange={(e) => {
                      const val = e.target.value;
                      setFromMonth(val);
                      if (val > toMonth) setToMonth(val);
                    }}
                    className="w-full h-9 px-3 rounded-lg border border-slate-300 bg-white"
                  >
                    {allYearMonths.map((m) => (
                      <option key={m} value={m}>
                        {getMonthLabelLocal(m, lang)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-[#334155] mb-1">إلى الشهر</label>
                  <select
                    value={toMonth}
                    onChange={(e) => setToMonth(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg border border-slate-300 bg-white"
                  >
                    {allYearMonths.map((m) => (
                      <option key={m} value={m}>
                        {getMonthLabelLocal(m, lang)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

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

            {effectiveFee === 0 && (
              <div className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-1.5">
                المساهمة الشهرية الحالية 0 دج — راجع «الإعدادات» لضبط المبلغ الشهري إذا لزم.
              </div>
            )}

            <div className="flex items-center justify-between pt-2 border-t text-xs">
              <span className="font-bold text-[#0f2942]">
                المبلغ: {formatCurrency(totalSelectedAmount, lang)}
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
                  className="h-9 px-4 rounded-lg bg-[#4f46e5] text-white font-semibold disabled:opacity-50"
                >
                  إتمام الدفع
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Quick Print & WhatsApp Fallback Bar after Payment */}
      {quickShare && (
        <div
          className="fixed inset-0 z-40 pointer-events-none flex items-end justify-center p-4"
        >
          <div className="pointer-events-auto bg-white border border-[#cbd5e1] shadow-2xl rounded-2xl px-4 py-3 flex flex-wrap items-center gap-3 text-xs">
            <div className="font-semibold text-[#0f2942]">
              تم تسجيل الدفع · شقة {quickShare.apt.number} ({formatCurrency(quickShare.receipt.amount, lang)})
            </div>
            <button
              type="button"
              onClick={handleWhatsAppShare}
              className="h-8 px-3 rounded-lg bg-[#16a34a] hover:bg-[#15803d] text-white font-semibold inline-flex items-center gap-1.5"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>واتساب</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="h-8 px-3 rounded-lg bg-[#0f2942] hover:bg-[#1e3a5f] text-white font-semibold inline-flex items-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>طباعة</span>
            </button>
            <button
              type="button"
              onClick={() => onReceiptIssued(quickShare.receipt)}
              className="h-8 px-2.5 rounded-lg border border-slate-300 text-[#0f2942] font-semibold"
            >
              الوصل
            </button>
            <button
              type="button"
              onClick={() => setQuickShare(null)}
              className="p-1 rounded-lg text-slate-500 hover:bg-slate-100"
              aria-label="إغلاق"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
