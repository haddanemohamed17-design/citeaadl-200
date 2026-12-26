import React, { useEffect, useMemo, useState } from "react";
import {
  AlertOctagon,
  Ban,
  CheckCircle2,
  Copy,
  ExternalLink,
  MessageCircle,
  Printer,
  Receipt,
  X,
} from "lucide-react";
import { Dictionary } from "./i18n";
import { getBuildingDisplayName } from "./useAppStore";
import { BuildingData, Lang, ReceiptRecord } from "./types";
import { formatCurrency, formatMonthLabel } from "./months";

interface ReceiptWhatsAppModalProps {
  t: Dictionary;
  lang: Lang;
  receipt: ReceiptRecord;
  building: BuildingData;
  residentName?: string;
  residentPhone?: string;
  canCancel: boolean;
  onClose: () => void;
  onPrintReceipt: (receipt: ReceiptRecord) => void;
  onCancelReceipt: (receiptId: string, reason: string) => void;
  onToast: (msg: string) => void;
}

function normalizeWhatsAppPhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("213")) return digits;
  if (digits.startsWith("0") && digits.length === 10) return `213${digits.slice(1)}`;
  return digits;
}

function formatAdminReceiptNumber(
  receipt: ReceiptRecord,
  building: BuildingData
): string {
  if (receipt.receiptNumber && !receipt.receiptNumber.startsWith("rcp_")) {
    return receipt.receiptNumber;
  }

  const year = (receipt.recordedMonth || receipt.fromMonth || "2026-12").slice(0, 4);
  const receiptsList = Array.isArray(building.receipts) ? building.receipts : [];

  const sortedByTime = [...receiptsList].sort((a, b) => {
    const ta = Date.parse(a.issuedAt || "") || 0;
    const tb = Date.parse(b.issuedAt || "") || 0;
    if (ta !== tb) return ta - tb;
    return String(a.id).localeCompare(String(b.id));
  });

  const idx = sortedByTime.findIndex((r) => r.id === receipt.id);
  const seq = idx >= 0 ? idx + 1 : 1;
  const padded = String(seq).padStart(4, "0");

  return `B${building.id}-${year}-${padded}`;
}

export const ReceiptWhatsAppModal: React.FC<ReceiptWhatsAppModalProps> = ({
  t,
  lang,
  receipt,
  building,
  residentName,
  residentPhone,
  canCancel,
  onClose,
  onPrintReceipt,
  onCancelReceipt,
  onToast,
}) => {
  const isCancelled = Boolean(receipt.cancelledAt || receipt.status === "cancelled");
  const buildingName = getBuildingDisplayName(building.id, lang);
  const adminReceiptNumber = useMemo(
    () => formatAdminReceiptNumber(receipt, building),
    [receipt, building]
  );

  const [phoneInput, setPhoneInput] = useState(residentPhone || "");
  const [cancelMode, setCancelMode] = useState(false);
  const [cancelReason, setCancelReason] = useState(receipt.cancelReason || "");

  useEffect(() => {
    setPhoneInput(residentPhone || "");
    setCancelMode(false);
    setCancelReason(receipt.cancelReason || "");
  }, [receipt.id, receipt.cancelReason, residentPhone]);

  const allocations = Array.isArray(receipt.allocations) ? receipt.allocations : [];
  const periodText = useMemo(() => {
    if (receipt.fromMonth && receipt.toMonth) {
      return receipt.fromMonth === receipt.toMonth
        ? formatMonthLabel(receipt.fromMonth, lang)
        : `${formatMonthLabel(receipt.fromMonth, lang)} → ${formatMonthLabel(receipt.toMonth, lang)}`;
    }
    return formatMonthLabel(receipt.recordedMonth, lang);
  }, [receipt.fromMonth, receipt.toMonth, receipt.recordedMonth, lang]);

  const fundSummary = useMemo(() => {
    const rawBuilding = building as BuildingData & {
      openingBalance?: number;
      previousBalance?: number;
    };
    const openingBalance =
      Number(rawBuilding.openingBalance ?? rawBuilding.previousBalance ?? 0) || 0;

    const receiptsList = Array.isArray(building.receipts) ? building.receipts : [];
    const expensesList = Array.isArray(building.expenses) ? building.expenses : [];

    const totalContributions = receiptsList
      .filter((r) => r.status !== "cancelled" && !r.cancelledAt)
      .reduce((sum, r) => sum + (Number(r.totalAmount) || 0), 0);

    const totalExpenses = expensesList
      .filter(
        (e) =>
          (e as { status?: string; cancelledAt?: string }).status !== "cancelled" &&
          !(e as { cancelledAt?: string }).cancelledAt
      )
      .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);

    const remainingBalance = openingBalance + totalContributions - totalExpenses;

    return {
      openingBalance,
      totalContributions,
      totalExpenses,
      remainingBalance,
    };
  }, [building]);

  const messageText = useMemo(() => {
    const header =
      lang === "ar"
        ? `إشعار استلام مساهمة تضامنية طوعية — ${t.appName}`
        : lang === "fr"
          ? `Avis de contribution solidaire volontaire — ${t.appName}`
          : `Voluntary Solidarity Contribution Notice — ${t.appName}`;

    const summaryTitle =
      lang === "ar"
        ? "ملخص شفافية الصندوق المشترك:"
        : lang === "fr"
          ? "Résumé de transparence du fonds :"
          : "Shared Fund Transparency Summary:";

    const openingLabel =
      lang === "ar"
        ? "المبلغ الافتتاحي"
        : lang === "fr"
          ? "Solde d'ouverture"
          : "Opening Balance";

    const totalLabel =
      lang === "ar"
        ? "إجمالي المساهمات"
        : lang === "fr"
          ? "Total des contributions"
          : "Total Contributions";

    const expensesLabel =
      lang === "ar"
        ? "مجموع المصاريف"
        : lang === "fr"
          ? "Total des dépenses"
          : "Total Expenses";

    const balanceLabel =
      lang === "ar"
        ? "الرصيد الباقي"
        : lang === "fr"
          ? "Solde restant"
          : "Remaining Balance";

    const legalDisclaimer =
      lang === "ar"
        ? "تنويه قانوني: هذا المبلغ مساهمة تضامنية رمزية وطوعية بالكامل لدعم النظافة والصيانة المشتركة للعمارة والمساهمة في تسديد الفواتير المرتبطة بالأجزاء المشتركة (إنارة سلالم العمارة، مضخة الماء، نظام الإنترفون، وقفل الباب المشترك)، وليس رسماً إجبارياً أو التزاماً مالياً مفروضاً من جهة رسمية، ولا يترتب على عدم المساهمة أي غرامة أو إلزام."
        : lang === "fr"
          ? "Mention légale : Ce montant est une contribution solidaire symbolique et volontaire destinée à l'entretien courant de l'immeuble et au règlement des charges liées aux parties communes (éclairage des escaliers, pompe à eau, interphone et serrure de porte), et non une taxe obligatoire ou une créance officielle."
          : "Legal notice: This is a voluntary symbolic solidarity contribution for building upkeep and settling shared-area charges (stairwell lighting, water pump, intercom, and door lock), not a mandatory fee or official levy.";

    const lines = [
      header,
      `${t.receipts?.number ?? "N°"}: ${adminReceiptNumber}`,
      `${buildingName} · ${t.common.apartment} ${receipt.apartmentNumber}`,
      residentName ? `${t.residents.residentName}: ${residentName}` : "",
      `${lang === "ar" ? "الفترة" : "Period"}: ${periodText}`,
      `${lang === "ar" ? "المساهمة الطوعية" : "Contribution"}: ${formatCurrency(receipt.totalAmount, lang)}`,
      "----------------",
      summaryTitle,
      `• ${openingLabel}: ${formatCurrency(fundSummary.openingBalance, lang)}`,
      `• ${totalLabel}: ${formatCurrency(fundSummary.totalContributions, lang)}`,
      `• ${expensesLabel}: ${formatCurrency(fundSummary.totalExpenses, lang)}`,
      `• ${balanceLabel}: ${formatCurrency(fundSummary.remainingBalance, lang)}`,
      "----------------",
      legalDisclaimer,
      isCancelled
        ? `${t.common.status}: ${t.receipts.statusCancelled}${
            cancelReason ? ` (${cancelReason})` : ""
          }`
        : "",
    ].filter(Boolean);

    return lines.join("\n");
  }, [
    lang,
    t,
    adminReceiptNumber,
    receipt.apartmentNumber,
    receipt.totalAmount,
    buildingName,
    residentName,
    periodText,
    fundSummary.openingBalance,
    fundSummary.totalContributions,
    fundSummary.totalExpenses,
    fundSummary.remainingBalance,
    isCancelled,
    cancelReason,
  ]);

  const normalizedPhone = normalizeWhatsAppPhone(phoneInput);
  const whatsappUrl = useMemo(() => {
    const encoded = encodeURIComponent(messageText);
    return normalizedPhone
      ? `https://wa.me/${normalizedPhone}?text=${encoded}`
      : `https://wa.me/?text=${encoded}`;
  }, [normalizedPhone, messageText]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(messageText);
      onToast(
        lang === "ar" ? "تم نسخ نص الإشعار" : lang === "fr" ? "Avis copié" : "Notice copied"
      );
    } catch {
      onToast(lang === "ar" ? "تعذر النسخ تلقائياً" : "Copy failed");
    }
  };

  const handleConfirmCancel = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canCancel || isCancelled) return;
    onCancelReceipt(receipt.id, cancelReason.trim());
    setCancelMode(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-[2px] p-4 no-print">
      <div className="w-full max-w-lg bg-white/98 border border-slate-200/80 rounded-2xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                isCancelled
                  ? "bg-rose-500/10 text-rose-700"
                  : "bg-indigo-500/10 text-indigo-700"
              }`}
            >
              {isCancelled ? (
                <AlertOctagon className="w-5 h-5" />
              ) : (
                <Receipt className="w-5 h-5" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base font-bold font-mono text-slate-900 truncate">
                  {adminReceiptNumber}
                </h3>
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
                      : lang === "fr"
                        ? "Valide"
                        : "Active"}
                </span>
              </div>
              <p className="text-xs text-slate-500 truncate">
                {buildingName} · {t.common.apartment} {receipt.apartmentNumber}
                {residentName ? ` · ${residentName}` : ""}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t.common.cancel}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-4 overflow-y-auto">
          {isCancelled && (
            <div className="rounded-xl bg-rose-50/90 border border-rose-200/80 px-4 py-3 text-xs text-rose-800 space-y-1">
              <div className="font-bold">
                {lang === "ar"
                  ? "هذا الإشعار ملغى ولا يُعد إثبات مساهمة سارياً."
                  : "This notice has been cancelled and is no longer valid."}
              </div>
              {(cancelReason || receipt.cancelReason) && (
                <div className="text-rose-700/90">
                  {lang === "ar" ? "السبب: " : "Reason: "}
                  {cancelReason || receipt.cancelReason}
                </div>
              )}
            </div>
          )}

          {/* Amount & Period Summary */}
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3.5">
              <div className="text-[11px] font-medium text-slate-500">
                {lang === "ar" ? "المساهمة الطوعية" : "Contribution"}
              </div>
              <div
                className={`text-lg font-bold font-mono tabular-nums mt-0.5 ${
                  isCancelled ? "line-through text-slate-400" : "text-slate-900"
                }`}
              >
                {formatCurrency(receipt.totalAmount, lang)}
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3.5">
              <div className="text-[11px] font-medium text-slate-500">
                {lang === "ar" ? "الفترة المغطاة" : "Covered Period"}
              </div>
              <div className="text-xs font-semibold font-mono tabular-nums text-slate-800 mt-1.5">
                {periodText}
              </div>
            </div>
          </div>

          {/* Fund Totals Preview */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div className="rounded-xl bg-sky-50/70 border border-sky-200/70 p-2.5">
              <div className="text-[10px] font-medium text-sky-800">
                {lang === "ar" ? "المبلغ الافتتاحي" : "Opening"}
              </div>
              <div className="text-xs font-bold font-mono tabular-nums text-sky-950 mt-0.5">
                {formatCurrency(fundSummary.openingBalance, lang)}
              </div>
            </div>
            <div className="rounded-xl bg-emerald-50/70 border border-emerald-200/70 p-2.5">
              <div className="text-[10px] font-medium text-emerald-800">
                {lang === "ar" ? "إجمالي المساهمات" : "Contributions"}
              </div>
              <div className="text-xs font-bold font-mono tabular-nums text-emerald-950 mt-0.5">
                {formatCurrency(fundSummary.totalContributions, lang)}
              </div>
            </div>
            <div className="rounded-xl bg-amber-50/70 border border-amber-200/70 p-2.5">
              <div className="text-[10px] font-medium text-amber-800">
                {lang === "ar" ? "مجموع المصاريف" : "Expenses"}
              </div>
              <div className="text-xs font-bold font-mono tabular-nums text-amber-950 mt-0.5">
                {formatCurrency(fundSummary.totalExpenses, lang)}
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-2.5">
              <div className="text-[10px] font-medium text-slate-600">
                {lang === "ar" ? "الرصيد الباقي" : "Balance"}
              </div>
              <div className="text-xs font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                {formatCurrency(fundSummary.remainingBalance, lang)}
              </div>
            </div>
          </div>

          {/* Allocations Breakdown */}
          {allocations.length > 0 && (
            <div className="rounded-xl border border-slate-200/80 overflow-hidden">
              <div className="bg-slate-50 px-3.5 py-2 text-[11px] font-semibold text-slate-500 border-b border-slate-200/70">
                {lang === "ar" ? "تفصيل الأشهر" : "Monthly Breakdown"}
              </div>
              <div className="divide-y divide-slate-100 max-h-36 overflow-y-auto">
                {allocations.map((item) => (
                  <div
                    key={item.month}
                    className="px-3.5 py-2 flex items-center justify-between text-xs"
                  >
                    <span className="font-mono tabular-nums font-medium text-slate-800">
                      {formatMonthLabel(item.month, lang)}
                    </span>
                    <span className="font-mono tabular-nums font-semibold text-slate-900">
                      {formatCurrency(item.amount, lang)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* WhatsApp Phone + Preview */}
          <div className="space-y-2.5">
            <label className="block text-xs font-semibold text-slate-700">
              {lang === "ar" ? "رقم واتساب الساكن (اختياري)" : "Resident WhatsApp Number"}
            </label>
            <input
              type="tel"
              dir="ltr"
              value={phoneInput}
              onChange={(e) => setPhoneInput(e.target.value)}
              placeholder="0550123456"
              className="w-full h-10 px-3.5 rounded-xl border border-slate-200 bg-white text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
            />
            <pre className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 text-xs text-slate-700 whitespace-pre-wrap font-sans leading-relaxed">
              {messageText}
            </pre>
          </div>

          {/* Cancel Form */}
          {cancelMode && canCancel && !isCancelled && (
            <form
              onSubmit={handleConfirmCancel}
              className="rounded-xl bg-rose-50/60 border border-rose-200/80 p-4 space-y-3"
            >
              <div className="text-xs font-bold text-rose-800">
                {lang === "ar" ? "تأكيد إلغاء الإشعار" : "Confirm Notice Cancellation"}
              </div>
              <input
                type="text"
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder={
                  lang === "ar" ? "سبب الإلغاء (مثال: خطأ في الشهر)" : "Cancellation reason"
                }
                required
                className="w-full h-10 px-3 rounded-xl border border-rose-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-500/20"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCancelMode(false)}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700"
                >
                  {t.common.cancel}
                </button>
                <button
                  type="submit"
                  className="px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
                >
                  {t.receipts.statusCancelled}
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 border-t border-slate-100 bg-slate-50/60 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            {canCancel && !isCancelled && !cancelMode && (
              <button
                type="button"
                onClick={() => setCancelMode(true)}
                className="h-10 px-3 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
              >
                <Ban className="w-3.5 h-3.5" />
                <span>{t.receipts.statusCancelled}</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleCopy}
              className="h-10 px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>{lang === "ar" ? "نسخ" : "Copy"}</span>
            </button>
            <button
              type="button"
              onClick={() => onPrintReceipt(receipt)}
              className="h-10 px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{lang === "ar" ? "طباعة" : "Print"}</span>
            </button>
          </div>

          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={`h-10 px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-2 transition-colors shadow-xs ${
              isCancelled
                ? "bg-slate-200 text-slate-600 hover:bg-slate-300"
                : "bg-indigo-600 hover:bg-indigo-700 text-white shadow-indigo-600/20"
            }`}
          >
            <MessageCircle className="w-4 h-4" />
            <span>{lang === "ar" ? "إرسال واتساب" : "WhatsApp"}</span>
            <ExternalLink className="w-3.5 h-3.5 opacity-80" />
          </a>
        </div>
      </div>
    </div>
  );
};
