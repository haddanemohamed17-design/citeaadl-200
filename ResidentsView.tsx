import React, { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  CreditCard,
  Search,
  ShieldCheck,
  UserCheck,
  X,
} from "lucide-react";
import { Dictionary } from "./i18n";
import {
  ApartmentRecord,
  ApartmentStatus,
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
    patch: Partial<Pick<ApartmentRecord, "residentName" | "phone" | "status" | "exemptReason">>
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

type ExemptionReasonKind =
  | "vacant_unit"
  | "non_payment"
  | "personal_circumstances"
  | "other_case";

const EXEMPTION_REASON_LABELS: Record<ExemptionReasonKind, string> = {
  vacant_unit: "شغور مؤقت للشقة",
  non_payment: "تعذّر المساهمة الحالية",
  personal_circumstances: "ظروف اجتماعية أو صحية مبرّرة",
  other_case: "حالة استثنائية بقرار المكتب",
};

const STATUS_LABELS: Record<ApartmentStatus, string> = {
  active: "منتظم / نشط",
  exempt: "إعفاء مؤقت من المساهمة",
  vacant: "شغور مؤقت",
};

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

const MONTH_NAMES_FR = [
  "Jan",
  "Fév",
  "Mar",
  "Avr",
  "Mai",
  "Juin",
  "Juil",
  "Août",
  "Sep",
  "Oct",
  "Nov",
  "Déc",
];

function formatMonthLabel(monthKey: string, lang: Lang): string {
  const [year = "2026", mm = "01"] = monthKey.split("-");
  const idx = Math.max(0, Math.min(11, Number(mm) - 1));
  if (lang === "ar") return `${MONTH_NAMES_AR[idx]} ${year}`;
  if (lang === "fr") return `${MONTH_NAMES_FR[idx]} ${year}`;
  return monthKey;
}

function buildMonthsList(settings: GlobalSettings): string[] {
  const active = settings.activeMonth || "2026-12";
  const year = active.slice(0, 4) || "2026";
  const start = settings.startMonth || `${year}-01`;
  const allYear = Array.from({ length: 12 }, (_, idx) => {
    const mm = String(idx + 1).padStart(2, "0");
    return `${year}-${mm}`;
  });
  if (settings.showAllMonths) return allYear;
  const scoped = allYear.filter((m) => m >= start && m <= active);
  return scoped.length > 0 ? scoped : allYear.slice(0, 6);
}

function getLocalArrears(
  apt: ApartmentRecord,
  activeMonth: string,
  settings: GlobalSettings
): { unpaidMonths: string[]; alertCount: number; totalDue: number } {
  if (apt.status !== "active") {
    return { unpaidMonths: [], alertCount: 0, totalDue: 0 };
  }
  const year = activeMonth.slice(0, 4) || "2026";
  const start = settings.startMonth || `${year}-01`;
  const allYear = Array.from({ length: 12 }, (_, idx) => {
    const mm = String(idx + 1).padStart(2, "0");
    return `${year}-${mm}`;
  });
  const candidateMonths = allYear.filter((m) => m >= start && m <= activeMonth);
  const unpaidMonths = candidateMonths.filter((m) => !apt.payments?.[m]);
  const alertCount = unpaidMonths.length;
  return {
    unpaidMonths,
    alertCount,
    totalDue: alertCount * (settings.monthlyFee || 0),
  };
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
  const [statusFilter, setStatusFilter] = useState<"all" | ApartmentStatus>("all");

  const [editingApt, setEditingApt] = useState<ApartmentRecord | null>(null);
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editStatus, setEditStatus] = useState<ApartmentStatus>("active");
  const [editReasonKind, setEditReasonKind] =
    useState<ExemptionReasonKind>("personal_circumstances");
  const [editReasonNote, setEditReasonNote] = useState("");

  const [payApt, setPayApt] = useState<ApartmentRecord | null>(null);
  const [selectedMonths, setSelectedMonths] = useState<string[]>([]);
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [note, setNote] = useState("");

  const months = useMemo(() => buildMonthsList(settings), [settings]);
  const modalMonths = useMemo(() => {
    const year = (settings.activeMonth || "2026-12").slice(0, 4) || "2026";
    return Array.from({ length: 12 }, (_, idx) => `${year}-${String(idx + 1).padStart(2, "0")}`);
  }, [settings.activeMonth]);

  const openPayModal = (apt: ApartmentRecord, initialMonths?: string[]) => {
    const arrears = getLocalArrears(apt, settings.activeMonth, settings);
    const defaultMonths =
      initialMonths && initialMonths.length > 0
        ? initialMonths
        : arrears.unpaidMonths.length > 0
          ? [arrears.unpaidMonths[0]]
          : [settings.activeMonth];
    setPayApt(apt);
    setSelectedMonths(defaultMonths);
    setMethod("cash");
    setNote("");
  };

  useEffect(() => {
    if (!preselectedAptForPayment) return;
    const found = building.apartments.find((a) => a.number === preselectedAptForPayment);
    if (found && found.status === "active") {
      openPayModal(found);
    }
    onClearPreselectedApt();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preselectedAptForPayment, building.apartments]);

  const filteredApartments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return building.apartments.filter((apt) => {
      if (statusFilter !== "all" && apt.status !== statusFilter) return false;
      if (!q) return true;
      return (
        String(apt.number).includes(q) ||
        (apt.residentName || "").toLowerCase().includes(q) ||
        (apt.phone || "").toLowerCase().includes(q) ||
        (apt.exemptReason || "").toLowerCase().includes(q)
      );
    });
  }, [building.apartments, search, statusFilter]);

  const openEditModal = (apt: ApartmentRecord) => {
    setEditingApt(apt);
    setEditName(apt.residentName || "");
    setEditPhone(apt.phone || "");
    setEditStatus(apt.status);
    setEditReasonNote(apt.exemptReason || "");
  };

  const handleSaveResident = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingApt || !canEditResidents) return;

    const finalExemptReason =
      editStatus === "exempt"
        ? editReasonNote.trim() || EXEMPTION_REASON_LABELS[editReasonKind]
        : "";

    onUpdateApartment(editingApt.number, {
      residentName: editName.trim(),
      phone: editPhone.trim(),
      status: editStatus,
      exemptReason: finalExemptReason,
    });

    onToast(`تم حفظ بيانات الشقة ${editingApt.number}`);
    setEditingApt(null);
  };

  const togglePayMonth = (m: string) => {
    setSelectedMonths((prev) =>
      prev.includes(m) ? prev.filter((x) => x !== m) : [...prev, m]
    );
  };

  const handleConfirmPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payApt || !canRecordPayments || selectedMonths.length === 0) return;

    const amount = selectedMonths.length * settings.monthlyFee;
    const res = onRecordPayment({
      apartmentNumber: payApt.number,
      months: selectedMonths,
      amount,
      method,
      note: note.trim() || undefined,
    });

    if (!res.ok) {
      onToast(res.error || t.common.error);
      return;
    }

    onToast(t.residents.paymentSaved);
    setPayApt(null);
    if (res.receipt) {
      onReceiptIssued(res.receipt);
    }
  };

  const exemptCount = building.apartments.filter((a) => a.status === "exempt").length;
  const vacantCount = building.apartments.filter((a) => a.status === "vacant").length;

  return (
    <div className="space-y-5">
      {/* Header & Filters */}
      <div className="bg-white border border-[#dde2e8] rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg sm:text-xl font-bold text-[#0f2942]">
              {t.nav.residents} · {building.nameAr}
            </h1>
            <p className="text-xs text-[#64748b] mt-0.5">
              متابعة الدفع وعدم الدفع حسب الأشهر، وحالة الإعفاء المؤقت للشقق
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 font-semibold inline-flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>إعفاء مؤقت: {exemptCount}</span>
            </span>
            <span className="px-3 py-1.5 rounded-lg bg-slate-100 text-slate-700 font-semibold">
              شغور مؤقت: {vacantCount}
            </span>
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#dde2e8] cursor-pointer">
              <input
                type="checkbox"
                checked={settings.showAllMonths}
                onChange={(e) => onToggleShowAllMonths(e.target.checked)}
              />
              <span>إظهار كل الأشهر</span>
            </label>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-slate-400 absolute top-2.5 start-3" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="بحث برقم الشقة، الاسم، الهاتف، أو سبب الإعفاء..."
              className="w-full h-9 ps-9 pe-3 rounded-lg border border-[#d1d7df] text-xs"
            />
          </div>

          {(["all", "active", "exempt", "vacant"] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`h-9 px-3 rounded-lg text-xs font-semibold ${
                statusFilter === st
                  ? "bg-[#0f2942] text-white"
                  : "bg-[#f1f5f9] text-[#334155] hover:bg-[#e2e8f0]"
              }`}
            >
              {st === "all" ? "الكل" : STATUS_LABELS[st]}
            </button>
          ))}
        </div>
      </div>

      {/* Apartments List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {filteredApartments.map((apt) => {
          const arrears = getLocalArrears(apt, settings.activeMonth, settings);

          return (
            <div
              key={apt.number}
              className="bg-white border border-[#dde2e8] rounded-xl p-4 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-bold text-sm text-[#0f2942]">
                      الشقة {apt.number}
                    </span>
                    <span
                      className={`text-[11px] px-2 py-0.5 rounded-full font-semibold ${
                        apt.status === "exempt"
                          ? "bg-emerald-100 text-emerald-900"
                          : apt.status === "vacant"
                            ? "bg-slate-200 text-slate-800"
                            : "bg-indigo-50 text-indigo-800"
                      }`}
                    >
                      {STATUS_LABELS[apt.status]}
                    </span>
                  </div>
                  <div className="text-xs text-[#334155] mt-1 font-medium">
                    {apt.residentName || "غير مسمّى"}
                    {apt.phone ? ` · ${apt.phone}` : ""}
                  </div>
                  {apt.status === "exempt" && apt.exemptReason && (
                    <div className="text-[11px] text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md px-2 py-1 mt-1.5">
                      السبب: {apt.exemptReason}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {canEditResidents && (
                    <button
                      type="button"
                      onClick={() => openEditModal(apt)}
                      className="h-8 px-2.5 rounded-lg border border-[#d1d7df] text-xs font-semibold text-[#0f2942] hover:bg-slate-50 inline-flex items-center gap-1"
                    >
                      <UserCheck className="w-3.5 h-3.5" />
                      <span>تعديل / إعفاء</span>
                    </button>
                  )}
                  {canRecordPayments && apt.status === "active" && (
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

              {apt.status === "active" && (
                <div className="space-y-2 pt-1 border-t border-slate-100">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-500">حالة الأشهر (انقر على شهر غير مدفوع للدفع):</span>
                    {arrears.alertCount > 0 ? (
                      <span className="text-amber-800 font-semibold">
                        غير مدفوع: {arrears.alertCount} شهر ({formatCurrency(arrears.totalDue, lang)})
                      </span>
                    ) : (
                      <span className="text-emerald-700 font-semibold">منتظم بالكامل</span>
                    )}
                  </div>

                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                    {months.map((m) => {
                      const paid = Boolean(apt.payments?.[m]);
                      const clickable = canRecordPayments && !paid;
                      return (
                        <button
                          key={m}
                          type="button"
                          disabled={!clickable}
                          onClick={() => clickable && openPayModal(apt, [m])}
                          title={paid ? `${m}: مدفوع` : `${m}: غير مدفوع`}
                          className={`px-1.5 py-1.5 rounded-md border text-[10px] font-mono font-semibold text-center transition-colors ${
                            paid
                              ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                              : clickable
                                ? "bg-rose-50 text-rose-800 border-rose-200 hover:bg-rose-100 cursor-pointer"
                                : "bg-slate-50 text-slate-500 border-slate-200"
                          }`}
                        >
                          <div>{m.slice(5)}</div>
                          <div className="text-[9px] font-sans font-normal">
                            {paid ? "مدفوع" : "غير مدفوع"}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Edit / Exemption Modal */}
      {editingApt && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={() => setEditingApt(null)}
        >
          <form
            onSubmit={handleSaveResident}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl border border-slate-200 w-full max-w-md p-5 space-y-4"
          >
            <div className="flex items-center justify-between border-b pb-2.5">
              <h2 className="text-sm font-bold text-[#0f2942]">
                تعديل الشقة {editingApt.number} وحالة الإعفاء
              </h2>
              <button
                type="button"
                onClick={() => setEditingApt(null)}
                className="p-1 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">اسم الساكن</label>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg border border-slate-300"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1">رقم الهاتف</label>
                <input
                  type="text"
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg border border-slate-300"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1">الوضعية القانونية للمساهمة</label>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as ApartmentStatus)}
                  className="w-full h-9 px-3 rounded-lg border border-slate-300 bg-white"
                >
                  <option value="active">منتظم / نشط</option>
                  <option value="exempt">إعفاء مؤقت من المساهمة</option>
                  <option value="vacant">شغور مؤقت للشقة</option>
                </select>
              </div>

              {editStatus === "exempt" && (
                <>
                  <div>
                    <label className="block font-semibold mb-1">سبب الإعفاء المعتمد</label>
                    <select
                      value={editReasonKind}
                      onChange={(e) => {
                        const kind = e.target.value as ExemptionReasonKind;
                        setEditReasonKind(kind);
                        setEditReasonNote(EXEMPTION_REASON_LABELS[kind]);
                      }}
                      className="w-full h-9 px-3 rounded-lg border border-slate-300 bg-white"
                    >
                      {(Object.keys(EXEMPTION_REASON_LABELS) as ExemptionReasonKind[]).map((k) => (
                        <option key={k} value={k}>
                          {EXEMPTION_REASON_LABELS[k]}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold mb-1">نص السبب / المرجع الإداري</label>
                    <input
                      type="text"
                      value={editReasonNote}
                      onChange={(e) => setEditReasonNote(e.target.value)}
                      placeholder="مثال: ظروف اجتماعية أو صحية مبرّرة — محضر 04"
                      className="w-full h-9 px-3 rounded-lg border border-slate-300"
                    />
                  </div>
                </>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t">
              <button
                type="button"
                onClick={() => setEditingApt(null)}
                className="h-9 px-4 rounded-lg border border-slate-300 text-xs font-semibold"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="h-9 px-4 rounded-lg bg-[#0f2942] text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>حفظ</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Payment Modal */}
      {payApt && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={() => setPayApt(null)}
        >
          <form
            onSubmit={handleConfirmPayment}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl border border-slate-200 w-full max-w-md p-5 space-y-4"
          >
            <div className="flex items-center justify-between border-b pb-2.5">
              <h2 className="text-sm font-bold text-[#0f2942]">
                تسجيل دفعة · الشقة {payApt.number}
              </h2>
              <button
                type="button"
                onClick={() => setPayApt(null)}
                className="p-1 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-1.5 text-xs">
              {modalMonths.map((m) => {
                const alreadyPaid = Boolean(payApt.payments?.[m]);
                const active = selectedMonths.includes(m);
                return (
                  <button
                    key={m}
                    type="button"
                    disabled={alreadyPaid}
                    onClick={() => togglePayMonth(m)}
                    className={`h-8 rounded-lg font-mono border ${
                      alreadyPaid
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200 opacity-60 cursor-not-allowed"
                        : active
                          ? "bg-emerald-700 text-white border-emerald-700"
                          : "bg-slate-50 text-slate-700 border-slate-200"
                    }`}
                  >
                    {formatMonthLabel(m, lang)}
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
                  className="h-9 px-3 rounded-lg border border-slate-300 font-semibold"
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
