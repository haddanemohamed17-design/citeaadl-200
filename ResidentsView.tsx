import React, { useEffect, useMemo, useState } from "react";
import {
  Ban,
  CheckCircle2,
  CreditCard,
  Plus,
  RotateCcw,
  Search,
  ShieldOff,
  UserCheck,
  X,
} from "lucide-react";
import { Dictionary } from "./i18n";
import {
  Apartment,
  ApartmentStatus,
  BuildingData,
  GlobalSettings,
  Lang,
  PaymentMethod,
  ReceiptRecord,
} from "./types";
import { buildPaidMonthsIndex, getApartmentStatus, getMonthFee } from "./finance";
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
  onUpdateApartment: (aptNumber: number, patch: Partial<Apartment>) => void;
  onRecordPayment: (input: {
    apartmentNumber: number;
    months: string[];
    amount: number;
    method: PaymentMethod;
    note?: string;
  }) => { ok: boolean; error?: string; receipt?: ReceiptRecord };
  onCancelPayment?: (input: { apartmentNumber: number; months: string[] }) => void;
  onReceiptIssued: (receipt: ReceiptRecord) => void;
  onToast: (msg: string) => void;
}

type StatusFilter = "all" | "paid" | "unpaid" | "exempt";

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
  onCancelPayment,
  onReceiptIssued,
  onToast,
}) => {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [editingApt, setEditingApt] = useState<Apartment | null>(null);
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editStatus, setEditStatus] = useState<ApartmentStatus>("active");

  const [payApt, setPayApt] = useState<Apartment | null>(null);
  const [addMonthsMode, setAddMonthsMode] = useState(false);
  const [fromMonth, setFromMonth] = useState("2026-12");
  const [toMonth, setToMonth] = useState("2026-12");
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [note, setNote] = useState("");

  const year = (settings.activeMonth || "2026-12").slice(0, 4) || "2026";
  const activeMonth = settings.activeMonth || `${year}-12`;
  const allYearMonths = useMemo(() => getMonthsForYearLocal(year), [year]);

  const visibleMonths = useMemo(() => {
    if (settings.showAllMonths) return allYearMonths;
    const start = settings.delinquencyStartMonth || `${year}-01`;
    const scoped = allYearMonths.filter((m) => m >= start && m <= activeMonth);
    return scoped.length ? scoped : [activeMonth];
  }, [allYearMonths, settings.showAllMonths, settings.delinquencyStartMonth, activeMonth, year]);

  const effectiveFee = useMemo(
    () => getMonthFee(building, activeMonth, settings),
    [building, activeMonth, settings]
  );

  const paidIndex = useMemo(() => buildPaidMonthsIndex(building), [building]);

  const statusCounts = useMemo(() => {
    let paid = 0;
    let exempt = 0;
    let unpaid = 0;
    for (const a of building.apartments) {
      const st = getApartmentStatus(a);
      if (st === "exempt" || st === "vacant") {
        exempt += 1;
      } else if (paidIndex.get(a.number)?.has(activeMonth)) {
        paid += 1;
      } else {
        unpaid += 1;
      }
    }
    return { paid, exempt, unpaid };
  }, [building.apartments, paidIndex, activeMonth]);

  const openPayModal = (apt: Apartment) => {
    if (!canRecordPayments) {
      onToast("وضع القراءة فقط: لا تملك صلاحية تسجيل الدفعات.");
      return;
    }
    setPayApt(apt);
    setAddMonthsMode(false);
    setFromMonth(activeMonth);
    setToMonth(activeMonth);
    setMethod("cash");
    setNote("");
  };

  useEffect(() => {
    if (!preselectedAptForPayment) return;
    if (canRecordPayments) {
      const found = building.apartments.find((a) => a.number === preselectedAptForPayment);
      if (found) openPayModal(found);
    }
    onClearPreselectedApt();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preselectedAptForPayment, building.apartments, canRecordPayments]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return building.apartments.filter((a) => {
      const st = getApartmentStatus(a);
      const isExempt = st === "exempt" || st === "vacant";
      const isPaid = !isExempt && Boolean(paidIndex.get(a.number)?.has(activeMonth));
      const isUnpaid = !isExempt && !isPaid;

      if (statusFilter === "paid" && !isPaid) return false;
      if (statusFilter === "unpaid" && !isUnpaid) return false;
      if (statusFilter === "exempt" && !isExempt) return false;

      if (!q) return true;
      return (
        String(a.number).includes(q) ||
        (a.residentName || "").toLowerCase().includes(q) ||
        (a.phone || "").toLowerCase().includes(q)
      );
    });
  }, [building.apartments, search, statusFilter, activeMonth, paidIndex]);

  const handleCancelPaymentInModal = () => {
    if (!payApt) return;
    if (!canRecordPayments || !canEditResidents) {
      onToast("لا تملك صلاحية إلغاء الدفع");
      return;
    }
    const aptPaid = paidIndex.get(payApt.number) || new Set<string>();
    const candidateMonths = addMonthsMode
      ? expandMonthRange(fromMonth, toMonth).filter((m) => aptPaid.has(m))
      : aptPaid.has(activeMonth)
        ? [activeMonth]
        : [];

    if (candidateMonths.length === 0) {
      onToast("لا توجد أشهر مسددة ضمن التحديد لإلغائها");
      return;
    }

    const labels = candidateMonths.map((m) => getMonthLabelLocal(m, lang)).join("، ");
    const ok = window.confirm(
      `تأكيد إلغاء الدفع لشقة ${payApt.number} عن (${labels})؟`
    );
    if (!ok) return;

    onCancelPayment?.({ apartmentNumber: payApt.number, months: candidateMonths });
    onToast(`تم تحديث طلب إلغاء الدفع لشقة ${payApt.number}`);
    setPayApt(null);
  };

  const handleExemptInModal = () => {
    if (!payApt) return;
    if (!canEditResidents) {
      onToast("لا تملك صلاحية تعديل حالة الإعفاء");
      return;
    }

    const currentStatus = getApartmentStatus(payApt);
    const currentlyExempt = currentStatus === "exempt";
    const ok = window.confirm(
      currentlyExempt
        ? `تأكيد إلغاء الإعفاء عن شقة ${payApt.number}؟`
        : `تأكيد إعفاء شقة ${payApt.number} من الدفع؟`
    );
    if (!ok) return;

    onUpdateApartment(payApt.number, {
      status: currentlyExempt ? "active" : "exempt",
    });
    onToast(
      currentlyExempt
        ? `تم إلغاء الإعفاء عن شقة ${payApt.number}`
        : `تم إعفاء شقة ${payApt.number} من الدفع`
    );
    setPayApt(null);
  };

  const handleResetPaidActiveMonth = () => {
    if (!canRecordPayments || !canEditResidents) {
      onToast("لا تملك صلاحية تعديل حالة الدفع");
      return;
    }
    const paidApts = building.apartments.filter(
      (a) => getApartmentStatus(a) === "active" && Boolean(paidIndex.get(a.number)?.has(activeMonth))
    );
    if (paidApts.length === 0) return;

    const ok = window.confirm(
      `إلغاء دفعات ${paidApts.length} شقة في شهر ${getMonthLabelLocal(activeMonth, lang)}؟`
    );
    if (!ok) return;

    for (const apt of paidApts) {
      onCancelPayment?.({ apartmentNumber: apt.number, months: [activeMonth] });
    }
    onToast(`تم إرسال طلب إلغاء دفعات ${paidApts.length} شقة`);
  };

  const saveResident = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingApt) return;
    if (!canEditResidents) {
      onToast("لا تملك صلاحية تعديل بيانات السكان");
      return;
    }
    onUpdateApartment(editingApt.number, {
      residentName: editName.trim(),
      phone: editPhone.trim(),
      status: editStatus,
    });
    onToast(`تم حفظ بيانات شقة ${editingApt.number}`);
    setEditingApt(null);
  };

  const payAptPaidSet = useMemo(() => {
    if (!payApt) return new Set<string>();
    return paidIndex.get(payApt.number) || new Set<string>();
  }, [payApt, paidIndex]);

  const selectedMonths = useMemo(() => {
    if (!payApt) return [];
    if (!addMonthsMode) {
      return payAptPaidSet.has(activeMonth) ? [] : [activeMonth];
    }
    const range = expandMonthRange(fromMonth, toMonth);
    return range.filter((m) => !payAptPaidSet.has(m));
  }, [payApt, payAptPaidSet, addMonthsMode, activeMonth, fromMonth, toMonth]);

  const paidInModalRange = useMemo(() => {
    if (!payApt) return [];
    if (!addMonthsMode) {
      return payAptPaidSet.has(activeMonth) ? [activeMonth] : [];
    }
    return expandMonthRange(fromMonth, toMonth).filter((m) => payAptPaidSet.has(m));
  }, [payApt, payAptPaidSet, addMonthsMode, activeMonth, fromMonth, toMonth]);

  const totalSelectedAmount = useMemo(
    () =>
      selectedMonths.reduce(
        (sum, m) => sum + getMonthFee(building, m, settings),
        0
      ),
    [selectedMonths, building, settings]
  );

  const confirmPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payApt || selectedMonths.length === 0) return;
    if (!canRecordPayments) {
      onToast("لا تملك صلاحية تسجيل الدفعات");
      return;
    }

    const sortedMonths = [...selectedMonths].sort();
    const amount = sortedMonths.reduce(
      (sum, m) => sum + getMonthFee(building, m, settings),
      0
    );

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

    if (res.receipt) {
      onReceiptIssued(res.receipt);
    } else {
      const fallbackReceipt: ReceiptRecord = {
        id: `rcp_${building.id}_${completedApt.number}_${Date.now()}`,
        receiptNo: `SND-B${String(building.id).padStart(2, "0")}-${activeMonth.replace("-", "")}-0001`,
        buildingId: building.id,
        apartmentNumber: completedApt.number,
        residentName: completedApt.residentName,
        phone: completedApt.phone,
        recordedMonth: activeMonth,
        fromMonth: sortedMonths[0],
        toMonth: sortedMonths[sortedMonths.length - 1],
        monthlyRate: effectiveFee,
        totalAmount: amount,
        items: sortedMonths.map((m) => ({
          month: m,
          amount: getMonthFee(building, m, settings),
          category: m < activeMonth ? "arrears" : m > activeMonth ? "advance" : "current",
        })),
        paymentMethod: method,
        note: note.trim(),
        createdAt: new Date().toISOString(),
        status: "active",
      };
      onReceiptIssued(fallbackReceipt);
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white border border-[#dde2e8] rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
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
              checked={Boolean(settings.showAllMonths)}
              onChange={(e) => onToggleShowAllMonths(e.target.checked)}
            />
            <span>إظهار كل الأشهر</span>
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="inline-flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setStatusFilter("all")}
              className={`h-8 px-3 rounded-lg border font-semibold ${
                statusFilter === "all"
                  ? "bg-[#0f2942] text-white border-[#0f2942]"
                  : "bg-white text-[#334155] border-[#dde2e8]"
              }`}
            >
              الكل ({building.apartments.length})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter("paid")}
              className={`h-8 px-3 rounded-lg border font-semibold ${
                statusFilter === "paid"
                  ? "bg-emerald-600 text-white border-emerald-600"
                  : "bg-white text-[#334155] border-[#dde2e8]"
              }`}
            >
              مسدّد ({statusCounts.paid})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter("unpaid")}
              className={`h-8 px-3 rounded-lg border font-semibold ${
                statusFilter === "unpaid"
                  ? "bg-amber-600 text-white border-amber-600"
                  : "bg-white text-[#334155] border-[#dde2e8]"
              }`}
            >
              غير مسدّد ({statusCounts.unpaid})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter("exempt")}
              className={`h-8 px-3 rounded-lg border font-semibold ${
                statusFilter === "exempt"
                  ? "bg-sky-700 text-white border-sky-700"
                  : "bg-white text-[#334155] border-[#dde2e8]"
              }`}
            >
              معفى ({statusCounts.exempt})
            </button>
          </div>

          {canRecordPayments && canEditResidents && statusCounts.paid > 0 && onCancelPayment && (
            <button
              type="button"
              onClick={handleResetPaidActiveMonth}
              className="h-8 px-3 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 font-semibold inline-flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>إلغاء دفعات الشهر النشط</span>
            </button>
          )}
        </div>
      </div>

      <div className="bg-white border border-[#dde2e8] rounded-2xl overflow-x-auto">
        <table dir="ltr" className="w-full text-xs border-collapse">
          <thead>
            <tr className="border-b border-[#e2e8f0] text-[#64748b] bg-[#f8fafc]">
              <th className="py-3 px-4 text-left font-semibold">إجراءات</th>
              <th className="py-3 px-4 text-center font-semibold">الحالة</th>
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
              const st = getApartmentStatus(apt);
              const exempt = st === "exempt" || st === "vacant";
              const aptPaidSet = paidIndex.get(apt.number) || new Set<string>();
              const isPaidActive = !exempt && aptPaidSet.has(activeMonth);
              const unpaidMonths = visibleMonths.filter((m) => !aptPaidSet.has(m));
              const unpaidCount = unpaidMonths.length;
              const estimatedDebt = unpaidMonths.reduce(
                (sum, m) => sum + getMonthFee(building, m, settings),
                0
              );

              return (
                <tr key={apt.number} className="group hover:bg-[#f8fafc] transition-colors">
                  <td className="py-3 px-4 whitespace-nowrap">
                    <div className="flex items-center gap-1.5">
                      {canRecordPayments && !exempt && (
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
                            setEditStatus(st);
                          }}
                          title="تعديل"
                          className="h-8 px-2.5 rounded-lg border border-[#d1d7df] bg-white hover:bg-slate-50 text-[#0f2942] text-xs font-semibold inline-flex items-center gap-1"
                        >
                          <UserCheck className="w-3.5 h-3.5" />
                          <span>تعديل</span>
                        </button>
                      )}
                      {!canRecordPayments && !canEditResidents && (
                        <span className="text-[11px] text-slate-400 font-medium">قراءة فقط</span>
                      )}
                    </div>
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap text-center">
                    {st === "exempt" ? (
                      <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-sky-50 text-sky-800 border border-sky-200 font-semibold">
                        معفى
                      </span>
                    ) : st === "vacant" ? (
                      <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 border border-slate-200 font-semibold">
                        شاغر
                      </span>
                    ) : isPaidActive ? (
                      <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold">
                        ✓ مسدّد
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 font-medium">
                        غير مسدّد
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap font-mono tabular-nums text-[#334155]">
                    {exempt ? "—" : formatCurrency(estimatedDebt, lang)}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap text-center">
                    <span
                      className={`inline-flex items-center justify-center min-w-[28px] h-6 px-2 rounded-full font-mono tabular-nums font-bold ${
                        exempt
                          ? "bg-sky-50 text-sky-800"
                          : unpaidCount === 0
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-amber-50 text-amber-800"
                      }`}
                    >
                      {exempt ? "—" : unpaidCount}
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

      {editingApt && canEditResidents && (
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
            <select
              value={editStatus}
              onChange={(e) => setEditStatus(e.target.value as ApartmentStatus)}
              className="w-full h-9 px-3 rounded-lg border border-slate-300 text-xs bg-white"
            >
              <option value="active">نشط (خاضع للمساهمة)</option>
              <option value="exempt">معفى من المساهمة</option>
              <option value="vacant">شاغر</option>
            </select>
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

      {payApt && canRecordPayments && (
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
                  {payAptPaidSet.has(activeMonth) ? " (مدفوع)" : ""}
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

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t text-xs">
              <div className="flex flex-wrap items-center gap-1.5">
                {canRecordPayments && canEditResidents && paidInModalRange.length > 0 && onCancelPayment && (
                  <button
                    type="button"
                    onClick={handleCancelPaymentInModal}
                    className="h-8 px-2.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 font-semibold inline-flex items-center gap-1"
                  >
                    <Ban className="w-3.5 h-3.5" />
                    <span>إلغاء الدفع</span>
                  </button>
                )}
                {canEditResidents && (
                  <button
                    type="button"
                    onClick={handleExemptInModal}
                    className="h-8 px-2.5 rounded-lg border border-sky-200 bg-sky-50 hover:bg-sky-100 text-sky-800 font-semibold inline-flex items-center gap-1"
                  >
                    <ShieldOff className="w-3.5 h-3.5" />
                    <span>
                      {getApartmentStatus(payApt) === "exempt" ? "إلغاء الإعفاء" : "إعفاء من الدفع"}
                    </span>
                  </button>
                )}
              </div>

              <span className="font-bold text-[#0f2942]">
                المبلغ: {formatCurrency(totalSelectedAmount, lang)}
              </span>
            </div>

            <div className="flex items-center justify-end gap-2">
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
                تأكيد وتسجيل الدفعة
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
