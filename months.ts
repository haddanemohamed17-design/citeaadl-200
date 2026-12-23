import { Lang, PaymentCategory } from "../types";

export const YEAR_MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

export function isValidYearMonth(value: string): boolean {
  return YEAR_MONTH_RE.test(value);
}

export function parseYearMonth(ym: string): { year: number; month: number } {
  const [y, m] = ym.split("-").map(Number);
  return { year: y || 2026, month: m || 1 };
}

export function formatYearMonth(year: number, month: number): string {
  const clampedM = Math.min(12, Math.max(1, month));
  return `${String(year).padStart(4, "0")}-${String(clampedM).padStart(2, "0")}`;
}

export function compareMonths(a: string, b: string): number {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

export function addMonths(ym: string, delta: number): string {
  const { year, month } = parseYearMonth(ym);
  const total = year * 12 + (month - 1) + delta;
  const newY = Math.floor(total / 12);
  const newM = ((total % 12) + 12) % 12 + 1;
  return formatYearMonth(newY, newM);
}

export function listMonthsBetween(from: string, to: string): string[] {
  if (!isValidYearMonth(from) || !isValidYearMonth(to)) return [];
  if (compareMonths(from, to) > 0) return [];
  const result: string[] = [];
  let cursor = from;
  let guard = 0;
  while (compareMonths(cursor, to) <= 0 && guard < 120) {
    result.push(cursor);
    cursor = addMonths(cursor, 1);
    guard += 1;
  }
  return result;
}

export function classifyPaymentMonth(month: string, referenceMonth: string): PaymentCategory {
  const cmp = compareMonths(month, referenceMonth);
  if (cmp < 0) return "arrears";
  if (cmp > 0) return "advance";
  return "current";
}

const MONTH_NAMES: Record<Lang, string[]> = {
  ar: [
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
  ],
  fr: [
    "Janvier",
    "Février",
    "Mars",
    "Avril",
    "Mai",
    "Juin",
    "Juillet",
    "Août",
    "Septembre",
    "Octobre",
    "Novembre",
    "Décembre",
  ],
  en: [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ],
};

const SHORT_MONTH_NAMES: Record<Lang, string[]> = {
  ar: ["جان", "فيف", "مار", "أفر", "ماي", "جوا", "جوي", "أوت", "سبت", "أكت", "نوف", "ديس"],
  fr: ["Jan", "Fév", "Mar", "Avr", "Mai", "Jun", "Jul", "Aoû", "Sep", "Oct", "Nov", "Déc"],
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
};

export function formatMonthLabel(ym: string, lang: Lang, short = false): string {
  if (!isValidYearMonth(ym)) return ym;
  const { year, month } = parseYearMonth(ym);
  const name = short ? SHORT_MONTH_NAMES[lang][month - 1] : MONTH_NAMES[lang][month - 1];
  return `${name} ${year}`;
}

export function formatDateTime(iso: string, lang: Lang): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const locale = lang === "ar" ? "ar-DZ" : lang === "fr" ? "fr-DZ" : "en-GB";
  try {
    return new Intl.DateTimeFormat(locale, {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      numberingSystem: "latn",
    }).format(d);
  } catch {
    return d.toISOString().slice(0, 16).replace("T", " ");
  }
}

export function formatCurrency(amount: number, lang: Lang): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  const formatted = new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 0,
  }).format(safe);
  const unit = lang === "ar" ? "دج" : "DA";
  return `${formatted} ${unit}`;
}

export function listYearMonths(year: number): string[] {
  return Array.from({ length: 12 }, (_, idx) => formatYearMonth(year, idx + 1));
}
