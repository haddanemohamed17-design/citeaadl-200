import { Lang, ReceiptRecord } from "../types";
import { getReceiptCategoryBreakdown } from "./finance";
import { formatCurrency, formatDateTime, formatMonthLabel } from "./months";

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/**
 * Generates a sharp 1080×1280 PNG image of a payment receipt entirely client-side
 * (no html2canvas CORS/oklch issues, instant offline rendering, crisp RTL Arabic shaping).
 */
export async function generateReceiptImageBlob(
  receipt: ReceiptRecord,
  buildingName: string,
  lang: Lang
): Promise<{ blob: Blob; dataUrl: string }> {
  const width = 1080;
  const height = 1260;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D unavailable");

  const isRTL = lang === "ar";
  const fontBody = isRTL
    ? '"IBM Plex Sans Arabic", "DM Sans", sans-serif'
    : '"DM Sans", "IBM Plex Sans Arabic", sans-serif';
  const fontMono = '"IBM Plex Mono", monospace';

  // Background
  ctx.fillStyle = "#f2f3f5";
  ctx.fillRect(0, 0, width, height);

  // Outer card
  const cardX = 48;
  const cardY = 48;
  const cardW = width - 96;
  const cardH = height - 96;

  ctx.save();
  ctx.shadowColor = "rgba(18, 58, 99, 0.12)";
  ctx.shadowBlur = 32;
  ctx.shadowOffsetY = 12;
  roundRectPath(ctx, cardX, cardY, cardW, cardH, 28);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.restore();

  roundRectPath(ctx, cardX, cardY, cardW, cardH, 28);
  ctx.strokeStyle = "#d9e0e8";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Header band (#123a63)
  ctx.save();
  roundRectPath(ctx, cardX, cardY, cardW, 224, 28);
  ctx.clip();
  const grad = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY + 224);
  grad.addColorStop(0, "#123a63");
  grad.addColorStop(1, "#0d2b4a");
  ctx.fillStyle = grad;
  ctx.fillRect(cardX, cardY, cardW, 224);
  // Gold bottom stripe
  ctx.fillStyle = "#d9a036";
  ctx.fillRect(cardX, cardY + 216, cardW, 8);
  ctx.restore();

  // Set RTL direction on canvas if supported
  try {
    (ctx as unknown as { direction: string }).direction = isRTL ? "rtl" : "ltr";
  } catch {
    // ignore
  }

  // Header text
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffffff";
  ctx.font = `700 44px ${fontBody}`;
  const title =
    lang === "ar"
      ? "وصل تسديد اشتراك صندوق العمارة"
      : lang === "fr"
        ? "Reçu de paiement · Caisse d'Immeuble"
        : "Building Fund Payment Receipt";
  ctx.fillText(title, width / 2, cardY + 96);

  ctx.fillStyle = "rgba(255,255,255,0.82)";
  ctx.font = `400 24px ${fontBody}`;
  const subtitle =
    lang === "ar"
      ? "حي عدل – ثنية الحد · المصلحة الإدارية لتسيير صندوق العمارة"
      : lang === "fr"
        ? "Cité AADL – Theniet El Had · Service administratif"
        : "AADL Housing – Theniet El Had · Administrative Office";
  ctx.fillText(subtitle, width / 2, cardY + 148);

  // Status banner text in header
  const statusLabel =
    receipt.status === "cancelled"
      ? lang === "ar"
        ? "ملغى — لا يُحتسب في المجاميع"
        : lang === "fr"
          ? "ANNULÉ — EXCLU DES TOTAUX"
          : "CANCELLED — EXCLUDED FROM TOTALS"
      : lang === "ar"
        ? `وصل رقم: ${receipt.receiptNo}`
        : `Receipt #${receipt.receiptNo}`;
  ctx.fillStyle = receipt.status === "cancelled" ? "#fca5a5" : "#e5c16a";
  ctx.font = `600 24px ${receipt.status === "cancelled" ? fontBody : fontMono}`;
  ctx.fillText(statusLabel, width / 2, cardY + 194);

  // Key-value rows helper
  const startX = isRTL ? cardX + cardW - 60 : cardX + 60;
  const endX = isRTL ? cardX + 60 : cardX + cardW - 60;
  let y = cardY + 292;

  const drawRow = (label: string, value: string, highlight = false, monoVal = false) => {
    ctx.font = `500 24px ${fontBody}`;
    ctx.fillStyle = "#5c6877";
    ctx.textAlign = isRTL ? "right" : "left";
    ctx.fillText(label, startX, y);

    ctx.font = `${highlight ? "700" : "600"} ${highlight ? "30px" : "26px"} ${monoVal ? fontMono : fontBody}`;
    ctx.fillStyle = highlight ? "#123a63" : "#111827";
    ctx.textAlign = isRTL ? "left" : "right";
    ctx.fillText(value, endX, y);

    y += 22;
    ctx.beginPath();
    ctx.moveTo(cardX + 60, y);
    ctx.lineTo(cardX + cardW - 60, y);
    ctx.strokeStyle = "#eaedf2";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    y += 48;
  };

  const periodTxt =
    receipt.fromMonth === receipt.toMonth
      ? formatMonthLabel(receipt.fromMonth, lang)
      : `${formatMonthLabel(receipt.fromMonth, lang)} → ${formatMonthLabel(receipt.toMonth, lang)}`;

  const methodLabel =
    receipt.paymentMethod === "baridimob"
      ? lang === "ar"
        ? "بريدي موب"
        : "BaridiMob"
      : receipt.paymentMethod === "transfer"
        ? lang === "ar"
          ? "تحويل بنكي / CCP"
          : lang === "fr"
            ? "Virement / CCP"
            : "Bank / CCP"
        : lang === "ar"
          ? "نقداً"
          : lang === "fr"
            ? "Espèces"
            : "Cash";

  drawRow(lang === "ar" ? "رقم الوصل" : lang === "fr" ? "N° reçu" : "Receipt #", receipt.receiptNo, false, true);
  drawRow(lang === "ar" ? "التاريخ والوقت" : lang === "fr" ? "Date et heure" : "Date & Time", formatDateTime(receipt.createdAt, lang));
  drawRow(
    lang === "ar" ? "العمارة / الشقة" : lang === "fr" ? "Immeuble / Appt" : "Building / Apt",
    `${buildingName} · ${lang === "ar" ? "شقة" : "Appt"} ${receipt.apartmentNumber}`
  );
  drawRow(
    lang === "ar" ? "اسم الساكن" : lang === "fr" ? "Résident" : "Resident",
    receipt.residentName || `${lang === "ar" ? "صاحب شقة" : "Apt"} ${receipt.apartmentNumber}`
  );
  drawRow(
    lang === "ar" ? "الفترة المغطاة" : lang === "fr" ? "Période couverte" : "Covered period",
    `${periodTxt} (${receipt.items.length})`
  );
  drawRow(
    lang === "ar" ? "طريقة الدفع" : lang === "fr" ? "Mode de paiement" : "Payment method",
    methodLabel
  );

  // Breakdown summary
  const breakdown = getReceiptCategoryBreakdown(receipt);
  if (breakdown.arrears.length > 0) {
    drawRow(
      lang === "ar"
        ? `ديون سابقة (${breakdown.arrears.length} شهر)`
        : lang === "fr"
          ? `Dettes antérieures (${breakdown.arrears.length})`
          : `Previous arrears (${breakdown.arrears.length})`,
      formatCurrency(breakdown.arrearsTotal, lang)
    );
  }
  if (breakdown.current.length > 0) {
    drawRow(
      lang === "ar" ? "الشهر الحالي" : lang === "fr" ? "Mois en cours" : "Current month",
      formatCurrency(breakdown.currentTotal, lang)
    );
  }
  if (breakdown.advance.length > 0) {
    drawRow(
      lang === "ar"
        ? `تسديد مسبق (${breakdown.advance.length} شهر)`
        : lang === "fr"
          ? `Paiement anticipé (${breakdown.advance.length})`
          : `Advance payment (${breakdown.advance.length})`,
      formatCurrency(breakdown.advanceTotal, lang)
    );
  }

  // Total box
  y += 14;
  roundRectPath(ctx, cardX + 60, y, cardW - 120, 126, 18);
  ctx.fillStyle = receipt.status === "cancelled" ? "#fef2f2" : "#edf2f7";
  ctx.fill();
  ctx.strokeStyle = receipt.status === "cancelled" ? "#dc2626" : "#123a63";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.font = `600 28px ${fontBody}`;
  ctx.fillStyle = receipt.status === "cancelled" ? "#991b1b" : "#123a63";
  ctx.textAlign = isRTL ? "right" : "left";
  ctx.fillText(
    lang === "ar" ? "المبلغ الإجمالي المدفوع" : lang === "fr" ? "Montant total payé" : "Total amount paid",
    isRTL ? cardX + cardW - 96 : cardX + 96,
    y + 74
  );

  ctx.font = `700 44px ${fontBody}`;
  ctx.textAlign = isRTL ? "left" : "right";
  ctx.fillText(
    formatCurrency(receipt.totalAmount, lang),
    isRTL ? cardX + 96 : cardX + cardW - 96,
    y + 78
  );

  // Diagonal watermark stamp strictly if cancelled (functional legal notice)
  if (receipt.status === "cancelled") {
    ctx.save();
    ctx.translate(width / 2, height / 2 + 40);
    ctx.rotate(-0.28);
    ctx.strokeStyle = "rgba(220, 38, 38, 0.55)";
    ctx.lineWidth = 8;
    roundRectPath(ctx, -200, -58, 400, 116, 16);
    ctx.stroke();
    ctx.font = `700 62px ${fontBody}`;
    ctx.fillStyle = "rgba(220, 38, 38, 0.65)";
    ctx.textAlign = "center";
    ctx.fillText(lang === "ar" ? "ملغى" : lang === "fr" ? "ANNULÉ" : "CANCELLED", 0, 22);
    ctx.restore();
  }

  // Footer signature area
  ctx.textAlign = "center";
  ctx.fillStyle = "#6b7280";
  ctx.font = `500 22px ${fontBody}`;
  ctx.fillText(
    lang === "ar"
      ? "ختم وإمضاء المصلحة الإدارية لتسيير صندوق العمارة"
      : lang === "fr"
        ? "Cachet et signature du service administratif"
        : "Administrative office stamp & signature",
    width / 2,
    cardY + cardH - 104
  );

  ctx.fillStyle = "#9ca3af";
  ctx.font = `400 19px ${fontBody}`;
  ctx.fillText(
    lang === "ar"
      ? "صندوق العمارة · حي عدل – ثنية الحد · نسخة إلكترونية رسمية"
      : "Cité AADL – Theniet El Had · Official electronic receipt",
    width / 2,
    cardY + cardH - 52
  );

  const dataUrl = canvas.toDataURL("image/png");
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Failed to encode PNG"))), "image/png");
  });
  return { blob, dataUrl };
}
