import React, { useEffect, useMemo, useState } from "react";
import {
  Ban,
  Check,
  Copy,
  Download,
  Image as ImageIcon,
  MessageCircle,
  Printer,
  Share2,
  X,
} from "lucide-react";
import { Dictionary } from "./i18n";
import { getBuildingDisplayName } from "./useAppStore";
import { BuildingData, Lang, ReceiptRecord } from "./types";
import { getReceiptCategoryBreakdown } from "./finance";
import { formatCurrency, formatDateTime, formatMonthLabel } from "./months";
import { buildReceiptWhatsAppMessage, buildWhatsAppUrl } from "./whatsapp";

interface ReceiptWhatsAppModalProps {
  t: Dictionary;
  lang: Lang;
  receipt: ReceiptRecord;
  building?: BuildingData;
  residentName?: string;
  residentPhone?: string;
  canCancel?: boolean;
  onClose: () => void;
  onPrintReceipt: (receipt: ReceiptRecord) => void;
  onCancelReceipt: (receiptId: string, reason: string) => void;
  onToast: (msg: string) => void;
}

export const ReceiptWhatsAppModal: React.FC<ReceiptWhatsAppModalProps> = ({
  t,
  lang,
  receipt,
  building,
  residentName,
  residentPhone,
  canCancel = true,
  onClose,
  onPrintReceipt,
  onCancelReceipt,
  onToast,
}) => {
  const bName = getBuildingDisplayName(receipt.buildingId, lang);
  const breakdown = useMemo(() => getReceiptCategoryBreakdown(receipt), [receipt]);

  const treasury = useMemo(() => {
    const receipts = Array.isArray(building?.receipts) ? building.receipts : [];
    const expenses = Array.isArray(building?.expenses) ? building.expenses : [];

    const treasuryTotal = receipts
      .filter((r) => r.status !== "cancelled")
      .reduce((sum, r) => sum + (Number(r.totalAmount) || 0), 0);

    const expensesTotal = expenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);

    return {
      treasuryTotal,
      expensesTotal,
      remainingBalance: treasuryTotal - expensesTotal,
    };
  }, [building]);

  const treasuryBlock = useMemo(() => {
    if (!building) return "";
    return [
      "────────────────────",
      `🏦 *مجموع المال في خزينة العمارة:* ${formatCurrency(treasury.treasuryTotal, lang)}`,
      `🛠️ *المصاريف:* ${formatCurrency(treasury.expensesTotal, lang)}`,
      `💵 *الباقي:* ${formatCurrency(treasury.remainingBalance, lang)}`,
    ].join("\n");
  }, [building, treasury, lang]);

  const waText = useMemo(() => {
    const base = buildReceiptWhatsAppMessage(receipt, bName, lang);
    const nameLine = residentName ? `\n👤 *الساكن:* ${residentName}` : "";
    return `${base}${nameLine}${treasuryBlock ? `\n${treasuryBlock}` : ""}`;
  }, [receipt, bName, lang, residentName, treasuryBlock]);

  const targetPhone = residentPhone || receipt.phone;
  const waUrl = useMemo(() => buildWhatsAppUrl(waText, targetPhone), [waText, targetPhone]);

  const [imgUrl, setImgUrl] = useState<string>("");
  const [imgBlob, setImgBlob] = useState<Blob | null>(null);
  const [showCancelBox, setShowCancelBox] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [copiedText, setCopiedText] = useState(false);

  useEffect(() => {
    setImgBlob(null);
    setImgUrl("");
  }, [receipt.id, receipt.status]);

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(waText);
      setCopiedText(true);
      onToast(t.receipts.textCopied);
      setTimeout(() => setCopiedText(false), 1800);
    } catch {
      const el = document.createElement("textarea");
      el.value = waText;
      document.body.appendChild(el);
      el.select();
      document.execCommand("copy");
      document.body.removeChild(el);
      onToast(t.receipts.textCopied);
    }
  };

  const handleDownloadImage = () => {
    if (!imgUrl) {
      onPrintReceipt(receipt);
      return;
    }
    const a = document.createElement("a");
    a.href = imgUrl;
    a.download = `receipt-${receipt.receiptNo}.png`;
    a.click();
  };

  const handleCopyImage = async () => {
    if (!imgBlob || !("ClipboardItem" in window)) {
      handleDownloadImage();
      return;
    }
    try {
      await navigator.clipboard.write([new ClipboardItem({ "image/png": imgBlob })]);
      onToast(t.receipts.imageCopied);
    } catch {
      handleDownloadImage();
    }
  };

  const handleShareNative = async () => {
    if (!navigator.share) return;
    try {
      if (imgBlob) {
        const file = new File([imgBlob], `receipt-${receipt.receiptNo}.png`, { type: "image/png" });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({ files: [file], text: waText, title: receipt.receiptNo });
          return;
        }
      }
      await navigator.share({ text: waText, title: receipt.receiptNo });
    } catch {
      // User dismissed share sheet
    }
  };

  const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-5 no-print">
      <div className="w-full max-w-3xl bg-white border border-[#dde2e8] rounded-2xl shadow-xl overflow-hidden max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 bg-[#0f2942] text-white flex items-center justify-between gap-3 shrink-0">
          <div>
            <h3 className="text-base font-bold">{t.receipts.whatsappPreviewTitle}</h3>
            <p className="text-xs text-white/80 font-mono tabular-nums mt-0.5">
              {receipt.receiptNo} · {formatDateTime(receipt.createdAt, lang)}
              {receipt.status === "cancelled" ? ` · ${t.receipts.statusCancelled}` : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.common.close}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto grid grid-cols-1 md:grid-cols-12 gap-5">
          {/* Receipt Preview */}
          <div className="md:col-span-6 space-y-3">
            <div className="text-xs font-semibold text-[#374151] flex items-center gap-1.5">
              <ImageIcon className="w-3.5 h-3.5 text-[#0f2942]" />
              <span>{t.receipts.officialReceiptTitle}</span>
            </div>

            {imgUrl ? (
              <img
                src={imgUrl}
                alt={receipt.receiptNo}
                className="w-full rounded-xl border border-[#dde2e8] shadow-sm"
              />
            ) : (
              <div className="rounded-xl bg-[#f8fafc] border border-[#dde2e8] p-4 space-y-3">
                <div className="flex items-center justify-between border-b border-[#e5e9ef] pb-2">
                  <span className="font-bold text-sm text-[#0f2942]">{bName}</span>
                  <span className="font-mono text-xs text-[#5c6877]">{receipt.receiptNo}</span>
                </div>
                <div className="text-xs space-y-1.5 text-[#374151]">
                  <div className="flex justify-between">
                    <span>{t.common.apartment}</span>
                    <span className="font-semibold">
                      {t.residents.aptLabel} {receipt.apartmentNumber}
                      {residentName ? ` · ${residentName}` : ""}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>{t.receipts.periodLabel}</span>
                    <span className="font-mono">
                      {formatMonthLabel(receipt.fromMonth, lang, true)} →{" "}
                      {formatMonthLabel(receipt.toMonth, lang, true)}
                    </span>
                  </div>
                  <div className="flex justify-between pt-1.5 border-t border-[#e5e9ef] font-bold text-[#0f2942]">
                    <span>{t.receipts.amountLabel}</span>
                    <span className="font-mono tabular-nums">
                      {formatCurrency(receipt.totalAmount, lang)}
                    </span>
                  </div>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleDownloadImage}
                className="py-2 px-3 rounded-lg border border-[#d1d7df] bg-white hover:border-[#0f2942] text-xs font-semibold text-[#0f2942] inline-flex items-center justify-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{t.receipts.downloadImage}</span>
              </button>
              <button
                type="button"
                onClick={handleCopyImage}
                className="py-2 px-3 rounded-lg border border-[#d1d7df] bg-white hover:border-[#0f2942] text-xs font-semibold text-[#0f2942] inline-flex items-center justify-center gap-1.5"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>{t.receipts.copyImage}</span>
              </button>
            </div>
          </div>

          {/* Text & Actions */}
          <div className="md:col-span-6 flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              {/* Summary line */}
              <div className="bg-[#f8fafc] border border-[#eaedf2] rounded-lg p-3 text-xs space-y-1">
                <div className="flex justify-between">
                  <span className="text-[#5c6877]">{t.common.apartment}</span>
                  <span className="font-semibold text-[#111827]">
                    {bName} · {t.residents.aptLabel} {receipt.apartmentNumber}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#5c6877]">{t.receipts.periodLabel}</span>
                  <span className="font-mono">
                    {formatMonthLabel(receipt.fromMonth, lang, true)} →{" "}
                    {formatMonthLabel(receipt.toMonth, lang, true)}
                  </span>
                </div>
                {(breakdown.arrears.length > 0 || breakdown.advance.length > 0) && (
                  <div className="flex flex-wrap gap-x-3 gap-y-0.5 pt-1 border-t border-[#e5e9ef] text-[11px]">
                    {breakdown.arrears.length > 0 && (
                      <span className="text-[#b91c1c]">
                        {t.residents.catArrears}: {formatCurrency(breakdown.arrearsTotal, lang)}
                      </span>
                    )}
                    {breakdown.current.length > 0 && (
                      <span className="text-[#15803d]">
                        {t.residents.catCurrent}: {formatCurrency(breakdown.currentTotal, lang)}
                      </span>
                    )}
                    {breakdown.advance.length > 0 && (
                      <span className="text-[#1d4ed8]">
                        {t.residents.catAdvance}: {formatCurrency(breakdown.advanceTotal, lang)}
                      </span>
                    )}
                  </div>
                )}
                <div className="flex justify-between pt-1 border-t border-[#e5e9ef] text-sm font-bold text-[#0f2942]">
                  <span>{t.receipts.amountLabel}</span>
                  <span className="font-mono tabular-nums">
                    {formatCurrency(receipt.totalAmount, lang)}
                  </span>
                </div>
              </div>

              {/* ملخص الخزينة والمصاريف والباقي */}
              {building && (
                <div className="grid grid-cols-3 gap-2 rounded-lg bg-[#f8fafc] border border-[#dde2e8] p-2.5 text-center">
                  <div>
                    <div className="text-[10px] text-[#5c6877]">خزينة العمارة</div>
                    <div className="text-xs font-bold font-mono tabular-nums text-[#0f2942] mt-0.5">
                      {formatCurrency(treasury.treasuryTotal, lang)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-[#5c6877]">المصاريف</div>
                    <div className="text-xs font-bold font-mono tabular-nums text-[#b91c1c] mt-0.5">
                      {formatCurrency(treasury.expensesTotal, lang)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-[#5c6877]">الباقي</div>
                    <div
                      className={`text-xs font-bold font-mono tabular-nums mt-0.5 ${
                        treasury.remainingBalance < 0 ? "text-[#b91c1c]" : "text-[#15803d]"
                      }`}
                    >
                      {formatCurrency(treasury.remainingBalance, lang)}
                    </div>
                  </div>
                </div>
              )}

              {!targetPhone && (
                <div className="text-[11px] font-medium text-[#b45309] bg-[#fffbeb] border border-[#f59e0b]/40 rounded-lg p-2.5">
                  {t.receipts.noPhoneWarning}
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-semibold text-[#374151]">WhatsApp</span>
                  <button
                    type="button"
                    onClick={handleCopyText}
                    className="text-xs font-semibold text-[#0f2942] hover:underline inline-flex items-center gap-1"
                  >
                    {copiedText ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{t.receipts.copyText}</span>
                  </button>
                </div>
                <textarea
                  readOnly
                  rows={8}
                  value={waText}
                  className="w-full rounded-lg border border-[#d1d7df] bg-[#f8fafc] p-2.5 text-xs leading-relaxed text-[#1f2937] focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-2">
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-2.5 px-4 rounded-lg bg-[#15803d] hover:bg-[#166534] text-white text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                <span>{t.receipts.openResidentChat}</span>
              </a>

              {canShare && (
                <button
                  type="button"
                  onClick={handleShareNative}
                  className="w-full py-2.5 px-4 rounded-lg bg-[#0f2942] hover:bg-[#091b2c] text-white text-xs font-semibold inline-flex items-center justify-center gap-2"
                >
                  <Share2 className="w-4 h-4" />
                  <span>{t.receipts.shareImage}</span>
                </button>
              )}

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onPrintReceipt(receipt)}
                  className="py-2 px-3 rounded-lg border border-[#0f2942] text-[#0f2942] hover:bg-[#edf2f7] text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>{t.receipts.printPdf}</span>
                </button>

                {receipt.status === "active" && canCancel && (
                  <button
                    type="button"
                    onClick={() => setShowCancelBox((v) => !v)}
                    className="py-2 px-3 rounded-lg border border-[#fecaca] text-[#b91c1c] hover:bg-[#fef2f2] text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                  >
                    <Ban className="w-3.5 h-3.5" />
                    <span>{t.receipts.cancelReceipt}</span>
                  </button>
                )}
              </div>

              {showCancelBox && receipt.status === "active" && canCancel && (
                <div className="rounded-lg border border-[#fecaca] bg-[#fef2f2] p-3 space-y-2">
                  <div className="text-xs font-bold text-[#991b1b]">
                    {t.receipts.cancelConfirmTitle}
                  </div>
                  <p className="text-[11px] text-[#991b1b]/85">{t.receipts.cancelledNotice}</p>
                  <input
                    type="text"
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                    placeholder={t.receipts.cancelReasonLabel}
                    className="w-full h-9 px-2.5 rounded-md border border-[#fca5a5] bg-white text-xs focus:outline-none"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowCancelBox(false)}
                      className="px-3 py-1.5 rounded text-xs text-[#374151] bg-white border border-[#d1d7df]"
                    >
                      {t.common.cancel}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onCancelReceipt(receipt.id, cancelReason);
                        setShowCancelBox(false);
                      }}
                      className="px-3 py-1.5 rounded text-xs font-semibold text-white bg-[#dc2626] hover:bg-[#b91c1c]"
                    >
                      {t.receipts.confirmCancel}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
