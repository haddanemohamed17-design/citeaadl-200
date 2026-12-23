import { ApartmentArrearsInfo, BuildingMonthSummary, Lang, ReceiptRecord } from "../types";
import { getReceiptCategoryBreakdown } from "./finance";
import { formatCurrency, formatDateTime, formatMonthLabel } from "./months";

export function normalizeAlgerianPhone(phone: string): string {
  const digits = String(phone || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("213") && digits.length >= 11) return digits;
  if (digits.startsWith("0") && digits.length === 10) return `213${digits.slice(1)}`;
  if ((digits.startsWith("5") || digits.startsWith("6") || digits.startsWith("7")) && digits.length === 9) {
    return `213${digits}`;
  }
  return digits;
}

export function buildWhatsAppUrl(message: string, phone?: string): string {
  const encoded = encodeURIComponent(message);
  const normalized = phone ? normalizeAlgerianPhone(phone) : "";
  if (normalized) {
    return `https://wa.me/${normalized}?text=${encoded}`;
  }
  return `https://wa.me/?text=${encoded}`;
}

export function buildStatementWhatsAppMessage(
  summary: BuildingMonthSummary,
  buildingName: string,
  lang: Lang,
  allBuildings = false
): string {
  const mLabel = formatMonthLabel(summary.month, lang);
  const scopeLabel = allBuildings
    ? lang === "ar"
      ? "مجموع العمارات (1 إلى 5)"
      : lang === "fr"
        ? "Total des immeubles (1 à 5)"
        : "All buildings (1–5)"
    : buildingName;

  if (lang === "ar") {
    return [
      `*صندوق العمارة · حي عدل – ثنية الحد*`,
      `_المصلحة الإدارية لتسيير صندوق العمارة_`,
      `────────────────────`,
      `*كشف الشهر:* ${mLabel}`,
      `*النطاق:* ${scopeLabel}`,
      `────────────────────`,
      `• *الرصيد السابق:* ${formatCurrency(summary.previousBalance, lang)}`,
      `• *اشتراكات الشهر المحصّلة:* ${formatCurrency(summary.totalSubscriptionsCollected, lang)}`,
      `   - الشهر الحالي: ${formatCurrency(summary.currentMonthCollected, lang)}`,
      `   - ديون سابقة: ${formatCurrency(summary.arrearsCollected, lang)}`,
      `   - تسديد مسبق: ${formatCurrency(summary.advanceCollected, lang)}`,
      `• *المصاريف:* ${formatCurrency(summary.totalExpenses, lang)}`,
      `────────────────────`,
      `• *المتبقي في الصندوق:* *${formatCurrency(summary.remainingBalance, lang)}*`,
      `• *نسبة المشتركين:* ${summary.paidApartmentsCount}/${summary.totalApartments} (${summary.collectionRatePercent}%)`,
      `• *نسبة المصاريف:* ${summary.expenseRatioPercent}%`,
      `────────────────────`,
      `_شكراً لتعاونكم والتزامكم في خدمة العمارة._`,
    ].join("\n");
  }

  if (lang === "fr") {
    return [
      `*Caisse de l'Immeuble · Cité AADL – Theniet El Had*`,
      `_Service administratif de gestion de la caisse_`,
      `────────────────────`,
      `*Bilan du mois :* ${mLabel}`,
      `*Périmètre :* ${scopeLabel}`,
      `────────────────────`,
      `• *Solde précédent :* ${formatCurrency(summary.previousBalance, lang)}`,
      `• *Cotisations encaissées :* ${formatCurrency(summary.totalSubscriptionsCollected, lang)}`,
      `   - Mois en cours : ${formatCurrency(summary.currentMonthCollected, lang)}`,
      `   - Dettes antérieures : ${formatCurrency(summary.arrearsCollected, lang)}`,
      `   - Paiements anticipés : ${formatCurrency(summary.advanceCollected, lang)}`,
      `• *Dépenses :* ${formatCurrency(summary.totalExpenses, lang)}`,
      `────────────────────`,
      `• *Solde restant :* *${formatCurrency(summary.remainingBalance, lang)}*`,
      `• *Taux de recouvrement :* ${summary.paidApartmentsCount}/${summary.totalApartments} (${summary.collectionRatePercent}%)`,
      `• *Part des dépenses :* ${summary.expenseRatioPercent}%`,
      `────────────────────`,
      `_Merci pour votre contribution._`,
    ].join("\n");
  }

  return [
    `*Building Fund · AADL Theniet El Had*`,
    `_Administrative Building Fund Office_`,
    `────────────────────`,
    `*Monthly Statement:* ${mLabel}`,
    `*Scope:* ${scopeLabel}`,
    `────────────────────`,
    `• *Previous balance:* ${formatCurrency(summary.previousBalance, lang)}`,
    `• *Subscriptions collected:* ${formatCurrency(summary.totalSubscriptionsCollected, lang)}`,
    `   - Current month: ${formatCurrency(summary.currentMonthCollected, lang)}`,
    `   - Previous arrears: ${formatCurrency(summary.arrearsCollected, lang)}`,
    `   - Advance payments: ${formatCurrency(summary.advanceCollected, lang)}`,
    `• *Expenses:* ${formatCurrency(summary.totalExpenses, lang)}`,
    `────────────────────`,
    `• *Remaining balance:* *${formatCurrency(summary.remainingBalance, lang)}*`,
    `• *Subscribers ratio:* ${summary.paidApartmentsCount}/${summary.totalApartments} (${summary.collectionRatePercent}%)`,
    `• *Expense ratio:* ${summary.expenseRatioPercent}%`,
    `────────────────────`,
    `_Thank you for your cooperation._`,
  ].join("\n");
}

export function buildReceiptWhatsAppMessage(
  receipt: ReceiptRecord,
  buildingName: string,
  lang: Lang
): string {
  const breakdown = getReceiptCategoryBreakdown(receipt);
  const period =
    receipt.fromMonth === receipt.toMonth
      ? formatMonthLabel(receipt.fromMonth, lang)
      : `${formatMonthLabel(receipt.fromMonth, lang)} → ${formatMonthLabel(receipt.toMonth, lang)}`;
  const statusTxt =
    receipt.status === "cancelled"
      ? lang === "ar"
        ? "ملغى"
        : lang === "fr"
          ? "ANNULÉ"
          : "CANCELLED"
      : lang === "ar"
        ? "ساري"
        : lang === "fr"
          ? "VALIDE"
          : "ACTIVE";

  if (lang === "ar") {
    const lines = [
      `*وصل تسديد · صندوق العمارة*`,
      `_حي عدل – ثنية الحد · المصلحة الإدارية_`,
      `────────────────────`,
      `*رقم الوصل:* ${receipt.receiptNo}`,
      `*الحالة:* *${statusTxt}*`,
      `*التاريخ والوقت:* ${formatDateTime(receipt.createdAt, lang)}`,
      `*العمارة / الشقة:* ${buildingName} · شقة ${receipt.apartmentNumber}`,
      `*الساكن:* ${receipt.residentName || `صاحب شقة ${receipt.apartmentNumber}`}`,
      `*الفترة:* ${period} (${receipt.items.length} شهر)`,
    ];
    if (breakdown.arrears.length) lines.push(`• ديون سابقة: ${formatCurrency(breakdown.arrearsTotal, lang)} (${breakdown.arrears.length})`);
    if (breakdown.current.length) lines.push(`• الشهر الحالي: ${formatCurrency(breakdown.currentTotal, lang)}`);
    if (breakdown.advance.length) lines.push(`• تسديد مسبق: ${formatCurrency(breakdown.advanceTotal, lang)} (${breakdown.advance.length})`);
    lines.push(`────────────────────`);
    lines.push(`*المبلغ المدفوع:* *${formatCurrency(receipt.totalAmount, lang)}*`);
    if (receipt.note) lines.push(`_ملاحظة: ${receipt.note}_`);
    lines.push(`────────────────────`);
    lines.push(`_جزاكم الله خيراً على مساهمتكم._`);
    return lines.join("\n");
  }

  if (lang === "fr") {
    const lines = [
      `*Reçu de paiement · Caisse de l'Immeuble*`,
      `_Cité AADL – Theniet El Had_`,
      `────────────────────`,
      `*N° reçu :* ${receipt.receiptNo}`,
      `*Statut :* *${statusTxt}*`,
      `*Date :* ${formatDateTime(receipt.createdAt, lang)}`,
      `*Logement :* ${buildingName} · Appt ${receipt.apartmentNumber}`,
      `*Résident :* ${receipt.residentName || `Appt ${receipt.apartmentNumber}`}`,
      `*Période :* ${period} (${receipt.items.length} mois)`,
    ];
    if (breakdown.arrears.length) lines.push(`• Dettes antérieures : ${formatCurrency(breakdown.arrearsTotal, lang)}`);
    if (breakdown.current.length) lines.push(`• Mois en cours : ${formatCurrency(breakdown.currentTotal, lang)}`);
    if (breakdown.advance.length) lines.push(`• Paiement anticipé : ${formatCurrency(breakdown.advanceTotal, lang)}`);
    lines.push(`────────────────────`);
    lines.push(`*Montant payé :* *${formatCurrency(receipt.totalAmount, lang)}*`);
    if (receipt.note) lines.push(`_Note : ${receipt.note}_`);
    return lines.join("\n");
  }

  const lines = [
    `*Payment Receipt · Building Fund*`,
    `_AADL – Theniet El Had_`,
    `────────────────────`,
    `*Receipt #:* ${receipt.receiptNo}`,
    `*Status:* *${statusTxt}*`,
    `*Date:* ${formatDateTime(receipt.createdAt, lang)}`,
    `*Unit:* ${buildingName} · Apt ${receipt.apartmentNumber}`,
    `*Resident:* ${receipt.residentName || `Apt ${receipt.apartmentNumber}`}`,
    `*Period:* ${period} (${receipt.items.length} mo)`,
  ];
  if (breakdown.arrears.length) lines.push(`• Previous arrears: ${formatCurrency(breakdown.arrearsTotal, lang)}`);
  if (breakdown.current.length) lines.push(`• Current month: ${formatCurrency(breakdown.currentTotal, lang)}`);
  if (breakdown.advance.length) lines.push(`• Advance payment: ${formatCurrency(breakdown.advanceTotal, lang)}`);
  lines.push(`────────────────────`);
  lines.push(`*Amount paid:* *${formatCurrency(receipt.totalAmount, lang)}*`);
  if (receipt.note) lines.push(`_Note: ${receipt.note}_`);
  return lines.join("\n");
}

export function buildArrearsReminderMessage(
  info: ApartmentArrearsInfo,
  buildingName: string,
  lang: Lang
): string {
  const apt = info.apartment;
  const name = apt.residentName || (lang === "ar" ? `صاحب شقة ${apt.number}` : `Appt ${apt.number}`);
  if (lang === "ar") {
    return [
      `*تنبيه إداري · صندوق العمارة*`,
      `_حي عدل – ثنية الحد · ${buildingName}_`,
      `────────────────────`,
      `الأخ الكريم *${name}* (شقة ${apt.number})،`,
      `نذكركم بأن لديكم *${info.consecutiveUnpaidMonths} أشهر متتالية غير مسددة* من اشتراكات صندوق العمارة.`,
      `• *المبلغ المستحق التقريبي:* *${formatCurrency(info.estimatedDebtAmount, lang)}*`,
      info.shouldSuspendElevatorChip
        ? `• *تنبيه مهم:* نرجو التسوية في أقرب وقت لتفادي *إيقاف تزويد شريحة المصعد حتى التسديد*.`
        : `• نرجو التسوية لدى المصلحة الإدارية في أقرب وقت.`,
      `────────────────────`,
      `_شكراً لتفهمكم وتعاونكم._`,
    ].join("\n");
  }
  if (lang === "fr") {
    return [
      `*Rappel administratif · Caisse de l'Immeuble*`,
      `_Cité AADL – Theniet El Had · ${buildingName}_`,
      `────────────────────`,
      `Bonjour *${name}* (Appt ${apt.number}),`,
      `Vous avez *${info.consecutiveUnpaidMonths} mois consécutifs impayés*.`,
      `• *Montant dû estimé :* *${formatCurrency(info.estimatedDebtAmount, lang)}*`,
      info.shouldSuspendElevatorChip
        ? `• *Alerte importante :* Merci de régulariser pour éviter la *suspension de la puce d'ascenseur jusqu'au règlement*.`
        : `• Merci de procéder au règlement dès que possible.`,
    ].join("\n");
  }
  return [
    `*Administrative Reminder · Building Fund*`,
    `_AADL Theniet El Had · ${buildingName}_`,
    `────────────────────`,
    `Dear *${name}* (Apt ${apt.number}),`,
    `You currently have *${info.consecutiveUnpaidMonths} consecutive unpaid months*.`,
    `• *Estimated amount due:* *${formatCurrency(info.estimatedDebtAmount, lang)}*`,
    info.shouldSuspendElevatorChip
      ? `• *Important notice:* Please settle soon to avoid *elevator chip suspension until settled*.`
      : `• Please settle with the administrative office at your earliest convenience.`,
  ].join("\n");
}
