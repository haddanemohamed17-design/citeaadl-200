import {
  AnnualMonthRow,
  ApartmentArrearsInfo,
  ApartmentStatus,
  BuildingData,
  BuildingId,
  BuildingMonthSummary,
  ExpenseCategoryBreakdownRow,
  GlobalSettings,
  PaymentAllocationItem,
  PeriodKind,
  PeriodReportSummary,
  ReceiptRecord,
  TrendDirection,
} from "../types";
import {
  addMonths,
  classifyPaymentMonth,
  compareMonths,
  isValidYearMonth,
  listMonthsBetween,
  listYearMonths,
} from "./months";

export const BUILDING_IDS: BuildingId[] = [1, 2, 3, 4, 5];

export function getApartmentStatus(apt: { status?: ApartmentStatus }): ApartmentStatus {
  if (apt.status === "exempt" || apt.status === "vacant") return apt.status;
  return "active";
}

export function getExpenseCategoryLabel(category: string, lang: "ar" | "fr" | "en" = "ar"): string {
  const map: Record<string, { ar: string; fr: string; en: string }> = {
    stair_lighting: { ar: "إنارة السلالم", fr: "Éclairage escaliers", en: "Stairwell lighting" },
    water_pump: { ar: "مضخة الماء", fr: "Pompe à eau", en: "Water pump" },
    intercom: { ar: "نظام الإنترفون", fr: "Interphone", en: "Intercom" },
    door_lock: { ar: "قفل الباب المشترك", fr: "Serrure porte", en: "Door lock" },
    cleaning: { ar: "النظافة", fr: "Nettoyage", en: "Cleaning" },
    maintenance: { ar: "صيانة عامة", fr: "Maintenance", en: "Maintenance" },
    other: { ar: "مصاريف أخرى", fr: "Autres frais", en: "Other expenses" },
  };
  const entry = map[category];
  if (entry) return entry[lang];
  return category || (lang === "ar" ? "مصاريف أخرى" : "Other");
}

export function getMonthFee(building: BuildingData, month: string, settings: GlobalSettings): number {
  const cfg = building.monthConfigs?.[month];
  if (cfg && Number.isFinite(cfg.monthlyFee) && (cfg.monthlyFee ?? 0) >= 0) {
    return Number(cfg.monthlyFee);
  }
  return Number(settings.defaultMonthlyFee) || 0;
}

function normalizeYearMonthKey(raw: string | undefined): string {
  if (!raw) return "";
  const cleaned = String(raw).trim();
  if (isValidYearMonth(cleaned)) return cleaned;
  const compact = cleaned.replace(/[^0-9]/g, "");
  if (compact.length >= 6) {
    const candidate = `${compact.slice(0, 4)}-${compact.slice(4, 6)}`;
    if (isValidYearMonth(candidate)) return candidate;
  }
  return "";
}

export function buildPaidMonthsIndex(building: BuildingData): Map<number, Set<string>> {
  const map = new Map<number, Set<string>>();
  for (let i = 1; i <= 40; i += 1) {
    map.set(i, new Set<string>());
  }
  for (const r of building.receipts || []) {
    if (r.status === "cancelled") continue;
    const aptNum = Number(r.apartmentNumber);
    if (!Number.isFinite(aptNum) || aptNum < 1 || aptNum > 40) continue;

    const set = map.get(aptNum) || new Set<string>();
    const items = Array.isArray(r.items) ? r.items : [];
    if (items.length > 0) {
      for (const item of items) {
        const ym = normalizeYearMonthKey(item.month);
        if (ym) set.add(ym);
      }
    } else {
      const fromM = normalizeYearMonthKey(r.fromMonth);
      const toM = normalizeYearMonthKey(r.toMonth);
      if (fromM && toM && compareMonths(fromM, toM) <= 0) {
        for (const m of listMonthsBetween(fromM, toM)) {
          set.add(m);
        }
      } else {
        const recM = normalizeYearMonthKey(r.recordedMonth);
        if (recM) set.add(recM);
      }
    }
    map.set(aptNum, set);
  }
  return map;
}

function getEarliestRelevantMonth(
  building: BuildingData,
  targetMonth: string,
  settings: GlobalSettings
): string {
  let earliest = compareMonths("2026-01", targetMonth) <= 0 ? "2026-01" : targetMonth;
  if (
    isValidYearMonth(settings.delinquencyStartMonth) &&
    compareMonths(settings.delinquencyStartMonth, earliest) < 0
  ) {
    earliest = settings.delinquencyStartMonth;
  }
  for (const m of Object.keys(building.monthConfigs || {})) {
    if (isValidYearMonth(m) && compareMonths(m, earliest) < 0) earliest = m;
  }
  for (const r of building.receipts || []) {
    if (
      r.status !== "cancelled" &&
      isValidYearMonth(r.recordedMonth) &&
      compareMonths(r.recordedMonth, earliest) < 0
    ) {
      earliest = r.recordedMonth;
    }
  }
  for (const e of building.expenses || []) {
    if (e.status === "active" && isValidYearMonth(e.month) && compareMonths(e.month, earliest) < 0) {
      earliest = e.month;
    }
  }
  return earliest;
}

function getMonthCashMetrics(building: BuildingData, month: string) {
  let currentMonthCollected = 0;
  let arrearsCollected = 0;
  let advanceCollected = 0;
  let activeReceiptsCount = 0;
  let cancelledReceiptsCount = 0;

  for (const r of building.receipts || []) {
    if (r.recordedMonth !== month) continue;
    if (r.status === "cancelled") {
      cancelledReceiptsCount += 1;
      continue;
    }
    activeReceiptsCount += 1;
    for (const item of r.items || []) {
      const amt = Number(item.amount) || 0;
      if (item.category === "arrears") arrearsCollected += amt;
      else if (item.category === "advance") advanceCollected += amt;
      else currentMonthCollected += amt;
    }
  }

  let totalExpenses = 0;
  const expensesByCategoryMap = new Map<string, number>();
  for (const e of building.expenses || []) {
    if (e.month === month && e.status === "active") {
      const amt = Number(e.amount) || 0;
      totalExpenses += amt;
      const cat = e.category || "other";
      expensesByCategoryMap.set(cat, (expensesByCategoryMap.get(cat) || 0) + amt);
    }
  }

  const totalSubscriptionsCollected = currentMonthCollected + arrearsCollected + advanceCollected;

  return {
    currentMonthCollected,
    arrearsCollected,
    advanceCollected,
    totalSubscriptionsCollected,
    totalExpenses,
    expensesByCategoryMap,
    activeReceiptsCount,
    cancelledReceiptsCount,
  };
}

export function computeSequentialOpeningBalance(
  building: BuildingData,
  targetMonth: string,
  settings: GlobalSettings
): number {
  const override = building.monthConfigs?.[targetMonth]?.openingBalanceOverride;
  if (override !== undefined && override !== null && Number.isFinite(override)) {
    return Number(override);
  }

  const startMonth = getEarliestRelevantMonth(building, targetMonth, settings);
  const initialBase = Number.isFinite(Number(building.baseOpeningBalance))
    ? Number(building.baseOpeningBalance)
    : Number(settings.defaultOpeningBalance) || 0;

  if (compareMonths(targetMonth, startMonth) <= 0) {
    return initialBase;
  }

  const months = listMonthsBetween(startMonth, addMonths(targetMonth, -1));
  let runningBalance = initialBase;

  for (const m of months) {
    const mOverride = building.monthConfigs?.[m]?.openingBalanceOverride;
    if (mOverride !== undefined && mOverride !== null && Number.isFinite(mOverride)) {
      runningBalance = Number(mOverride);
    }
    const { totalSubscriptionsCollected, totalExpenses } = getMonthCashMetrics(building, m);
    runningBalance = runningBalance + totalSubscriptionsCollected - totalExpenses;
  }

  return runningBalance;
}

export function computeBuildingMonthSummary(
  building: BuildingData,
  month: string,
  settings: GlobalSettings,
  paidIndex?: Map<number, Set<string>>
): BuildingMonthSummary {
  const index = paidIndex || buildPaidMonthsIndex(building);
  const monthlyFee = getMonthFee(building, month, settings);
  const previousBalance = computeSequentialOpeningBalance(building, month, settings);
  const cash = getMonthCashMetrics(building, month);

  let exemptApartmentsCount = 0;
  let vacantApartmentsCount = 0;
  let paidApartmentsCount = 0;

  for (const apt of building.apartments || []) {
    const st = getApartmentStatus(apt);
    if (st === "exempt") exemptApartmentsCount += 1;
    else if (st === "vacant") vacantApartmentsCount += 1;
    else if (index.get(apt.number)?.has(month)) {
      paidApartmentsCount += 1;
    }
  }

  const totalApartments = building.apartments?.length || 40;
  const eligibleApartmentsCount = Math.max(0, totalApartments - exemptApartmentsCount - vacantApartmentsCount);
  const expectedMonthlyTotal = eligibleApartmentsCount * monthlyFee;
  const remainingBalance = previousBalance + cash.totalSubscriptionsCollected - cash.totalExpenses;

  const collectionRatePercent =
    eligibleApartmentsCount > 0
      ? Math.round((paidApartmentsCount / eligibleApartmentsCount) * 100)
      : 0;

  const expenseRatioPercent =
    cash.totalSubscriptionsCollected > 0
      ? Math.round((cash.totalExpenses / cash.totalSubscriptionsCollected) * 100)
      : cash.totalExpenses > 0
        ? 100
        : 0;

  return {
    buildingId: building.id,
    month,
    monthlyFee,
    previousBalance,
    currentMonthCollected: cash.currentMonthCollected,
    arrearsCollected: cash.arrearsCollected,
    advanceCollected: cash.advanceCollected,
    totalSubscriptionsCollected: cash.totalSubscriptionsCollected,
    totalExpenses: cash.totalExpenses,
    remainingBalance,
    paidApartmentsCount,
    totalApartments,
    eligibleApartmentsCount,
    exemptApartmentsCount,
    vacantApartmentsCount,
    collectionRatePercent,
    expectedMonthlyTotal,
    expenseRatioPercent,
    activeReceiptsCount: cash.activeReceiptsCount,
    cancelledReceiptsCount: cash.cancelledReceiptsCount,
  };
}

export function computeTotalsSummary(
  summaries: BuildingMonthSummary[],
  month: string
): BuildingMonthSummary {
  const totalApartments = summaries.reduce((s, x) => s + x.totalApartments, 0);
  const eligibleApartmentsCount = summaries.reduce(
    (s, x) => s + (x.eligibleApartmentsCount ?? x.totalApartments),
    0
  );
  const exemptApartmentsCount = summaries.reduce((s, x) => s + (x.exemptApartmentsCount ?? 0), 0);
  const vacantApartmentsCount = summaries.reduce((s, x) => s + (x.vacantApartmentsCount ?? 0), 0);
  const paidApartmentsCount = summaries.reduce((s, x) => s + x.paidApartmentsCount, 0);
  const previousBalance = summaries.reduce((s, x) => s + x.previousBalance, 0);
  const currentMonthCollected = summaries.reduce((s, x) => s + x.currentMonthCollected, 0);
  const arrearsCollected = summaries.reduce((s, x) => s + x.arrearsCollected, 0);
  const advanceCollected = summaries.reduce((s, x) => s + x.advanceCollected, 0);
  const totalSubscriptionsCollected = currentMonthCollected + arrearsCollected + advanceCollected;
  const totalExpenses = summaries.reduce((s, x) => s + x.totalExpenses, 0);
  const remainingBalance = previousBalance + totalSubscriptionsCollected - totalExpenses;
  const expectedMonthlyTotal = summaries.reduce((s, x) => s + x.expectedMonthlyTotal, 0);
  const avgFee = summaries.length
    ? Math.round(summaries.reduce((s, x) => s + x.monthlyFee, 0) / summaries.length)
    : 0;

  return {
    buildingId: 1,
    month,
    monthlyFee: avgFee,
    previousBalance,
    currentMonthCollected,
    arrearsCollected,
    advanceCollected,
    totalSubscriptionsCollected,
    totalExpenses,
    remainingBalance,
    paidApartmentsCount,
    totalApartments,
    eligibleApartmentsCount,
    exemptApartmentsCount,
    vacantApartmentsCount,
    collectionRatePercent:
      eligibleApartmentsCount > 0
        ? Math.round((paidApartmentsCount / eligibleApartmentsCount) * 100)
        : 0,
    expectedMonthlyTotal,
    expenseRatioPercent:
      totalSubscriptionsCollected > 0
        ? Math.round((totalExpenses / totalSubscriptionsCollected) * 100)
        : totalExpenses > 0
          ? 100
          : 0,
    activeReceiptsCount: summaries.reduce((s, x) => s + x.activeReceiptsCount, 0),
    cancelledReceiptsCount: summaries.reduce((s, x) => s + x.cancelledReceiptsCount, 0),
  };
}

export function buildPaymentAllocation(
  building: BuildingData,
  apartmentNumber: number,
  fromMonth: string,
  toMonth: string,
  referenceMonth: string,
  settings: GlobalSettings
): { items: PaymentAllocationItem[]; skippedMonths: string[]; totalAmount: number } {
  const paidIndex = buildPaidMonthsIndex(building);
  const paidSet = paidIndex.get(apartmentNumber) || new Set<string>();
  const range = listMonthsBetween(fromMonth, toMonth);
  const items: PaymentAllocationItem[] = [];
  const skippedMonths: string[] = [];

  for (const m of range) {
    if (paidSet.has(m)) {
      skippedMonths.push(m);
      continue;
    }
    const fee = getMonthFee(building, m, settings);
    items.push({
      month: m,
      amount: fee,
      category: classifyPaymentMonth(m, referenceMonth),
    });
  }

  const totalAmount = items.reduce((s, x) => s + x.amount, 0);
  return { items, skippedMonths, totalAmount };
}

export function generateReceiptNumber(building: BuildingData, month: string): string {
  const compact = (month || "").replace("-", "").slice(0, 6) || "000000";
  const bCode = `B${String(building.id).padStart(2, "0")}`;
  const prefix = `SND-${bCode}-${compact}-`;

  let maxSeq = 0;
  for (const r of building.receipts || []) {
    const no = String(r.receiptNo || "");
    if (no.startsWith(prefix)) {
      const tail = Number(no.slice(prefix.length));
      if (Number.isFinite(tail) && tail > maxSeq) maxSeq = tail;
    }
  }

  const monthCount = (building.receipts || []).filter((r) => r.recordedMonth === month).length;
  const nextSeq = Math.max(maxSeq + 1, monthCount + 1);
  return `${prefix}${String(nextSeq).padStart(4, "0")}`;
}

export function computeBuildingArrears(
  building: BuildingData,
  evalMonth: string,
  settings: GlobalSettings
): {
  isBeforeStart: boolean;
  items: ApartmentArrearsInfo[];
  alertCount: number;
} {
  const startMonth = settings.delinquencyStartMonth || "2027-01";
  const threshold = Math.max(1, settings.elevatorAlertThreshold || 3);
  const paidIndex = buildPaidMonthsIndex(building);
  const isBeforeStart = compareMonths(evalMonth, startMonth) < 0;

  const evalMonths = isBeforeStart ? [] : listMonthsBetween(startMonth, evalMonth);
  const items: ApartmentArrearsInfo[] = [];
  let alertCount = 0;

  for (const apt of building.apartments || []) {
    const status = getApartmentStatus(apt);
    const paidSet = paidIndex.get(apt.number) || new Set<string>();
    const allPaidSorted = Array.from(paidSet).sort(compareMonths);
    const lastPaidMonth = allPaidSorted.length > 0 ? allPaidSorted[allPaidSorted.length - 1] : null;

    if (status !== "active") {
      items.push({
        apartment: apt,
        consecutiveUnpaidMonths: 0,
        totalUnpaidMonths: 0,
        unpaidMonthsList: [],
        estimatedDebtAmount: 0,
        shouldSuspendElevatorChip: false,
        lastPaidMonth,
      });
      continue;
    }

    let consecutive = 0;
    for (let i = evalMonths.length - 1; i >= 0; i -= 1) {
      if (!paidSet.has(evalMonths[i])) consecutive += 1;
      else break;
    }

    const unpaidMonthsList = evalMonths.filter((m) => !paidSet.has(m));
    const estimatedDebtAmount = unpaidMonthsList.reduce(
      (sum, m) => sum + getMonthFee(building, m, settings),
      0
    );
    const shouldSuspendElevatorChip = !isBeforeStart && consecutive >= threshold;
    if (shouldSuspendElevatorChip) alertCount += 1;

    items.push({
      apartment: apt,
      consecutiveUnpaidMonths: consecutive,
      totalUnpaidMonths: unpaidMonthsList.length,
      unpaidMonthsList,
      estimatedDebtAmount,
      shouldSuspendElevatorChip,
      lastPaidMonth,
    });
  }

  items.sort((a, b) => {
    if (b.consecutiveUnpaidMonths !== a.consecutiveUnpaidMonths) {
      return b.consecutiveUnpaidMonths - a.consecutiveUnpaidMonths;
    }
    if (b.totalUnpaidMonths !== a.totalUnpaidMonths) {
      return b.totalUnpaidMonths - a.totalUnpaidMonths;
    }
    return a.apartment.number - b.apartment.number;
  });

  return { isBeforeStart, items, alertCount };
}

export function computeAnnualSummary(
  buildings: BuildingData[],
  year: number,
  settings: GlobalSettings
): AnnualMonthRow[] {
  const months = listYearMonths(year);
  return months.map((month) => {
    const summaries = buildings.map((b) => computeBuildingMonthSummary(b, month, settings));
    const agg = computeTotalsSummary(summaries, month);
    return {
      month,
      previousBalance: agg.previousBalance,
      subscriptions: agg.totalSubscriptionsCollected,
      currentCollected: agg.currentMonthCollected,
      arrearsCollected: agg.arrearsCollected,
      advanceCollected: agg.advanceCollected,
      expenses: agg.totalExpenses,
      net: agg.totalSubscriptionsCollected - agg.totalExpenses,
      closingBalance: agg.remainingBalance,
      paidCount: agg.paidApartmentsCount,
      totalApartments: agg.totalApartments,
      collectionRate: agg.collectionRatePercent,
    };
  });
}

export function getReceiptCategoryBreakdown(receipt: ReceiptRecord) {
  const items = receipt.items || [];
  const arrears = items.filter((x) => x.category === "arrears");
  const current = items.filter((x) => x.category === "current");
  const advance = items.filter((x) => x.category === "advance");
  return {
    arrears,
    current,
    advance,
    arrearsTotal: arrears.reduce((s, x) => s + x.amount, 0),
    currentTotal: current.reduce((s, x) => s + x.amount, 0),
    advanceTotal: advance.reduce((s, x) => s + x.amount, 0),
  };
}

function getPeriodMonths(periodKind: PeriodKind, referenceMonth: string): {
  months: string[];
  prevMonths: string[];
  label: string;
  periodKey: string;
} {
  const year = Number(referenceMonth.slice(0, 4)) || 2026;
  if (periodKind === "month") {
    return {
      months: [referenceMonth],
      prevMonths: [addMonths(referenceMonth, -1)],
      label: `شهر ${referenceMonth}`,
      periodKey: referenceMonth,
    };
  }
  if (periodKind === "q1") {
    return {
      months: [`${year}-01`, `${year}-02`, `${year}-03`],
      prevMonths: [`${year - 1}-10`, `${year - 1}-11`, `${year - 1}-12`],
      label: `الثلاثي الأول (${year})`,
      periodKey: `${year}-Q1`,
    };
  }
  if (periodKind === "q2") {
    return {
      months: [`${year}-04`, `${year}-05`, `${year}-06`],
      prevMonths: [`${year}-01`, `${year}-02`, `${year}-03`],
      label: `الثلاثي الثاني (${year})`,
      periodKey: `${year}-Q2`,
    };
  }
  if (periodKind === "q3") {
    return {
      months: [`${year}-07`, `${year}-08`, `${year}-09`],
      prevMonths: [`${year}-04`, `${year}-05`, `${year}-06`],
      label: `الثلاثي الثالث (${year})`,
      periodKey: `${year}-Q3`,
    };
  }
  if (periodKind === "q4") {
    return {
      months: [`${year}-10`, `${year}-11`, `${year}-12`],
      prevMonths: [`${year}-07`, `${year}-08`, `${year}-09`],
      label: `الثلاثي الرابع (${year})`,
      periodKey: `${year}-Q4`,
    };
  }
  return {
    months: listYearMonths(year),
    prevMonths: listYearMonths(year - 1),
    label: `الحصيلة السنوية (${year})`,
    periodKey: `${year}`,
  };
}

export function computePeriodReport(
  buildings: BuildingData[],
  scopeBuildingId: BuildingId | "all",
  periodKind: PeriodKind,
  referenceMonth: string,
  settings: GlobalSettings
): PeriodReportSummary {
  const targetBuildings =
    scopeBuildingId === "all"
      ? buildings
      : buildings.filter((b) => b.id === scopeBuildingId);

  const { months, prevMonths, label, periodKey } = getPeriodMonths(periodKind, referenceMonth);
  const scopeLabel =
    scopeBuildingId === "all" ? "إجمالي الحي (العمارات 1 إلى 5)" : `العمارة ${scopeBuildingId}`;

  const firstMonth = months[0] || referenceMonth;
  const lastMonth = months[months.length - 1] || referenceMonth;

  const openingBalance = targetBuildings.reduce(
    (s, b) => s + computeSequentialOpeningBalance(b, firstMonth, settings),
    0
  );

  let totalSubscriptions = 0;
  let totalExpenses = 0;
  const catMap = new Map<string, number>();

  for (const b of targetBuildings) {
    for (const m of months) {
      const cash = getMonthCashMetrics(b, m);
      totalSubscriptions += cash.totalSubscriptionsCollected;
      totalExpenses += cash.totalExpenses;
      cash.expensesByCategoryMap.forEach((amt, cat) => {
        catMap.set(cat, (catMap.get(cat) || 0) + amt);
      });
    }
  }

  let prevSubscriptions = 0;
  let prevExpenses = 0;
  for (const b of targetBuildings) {
    for (const m of prevMonths) {
      const cash = getMonthCashMetrics(b, m);
      prevSubscriptions += cash.totalSubscriptionsCollected;
      prevExpenses += cash.totalExpenses;
    }
  }

  const netResult = totalSubscriptions - totalExpenses;
  const closingBalance = openingBalance + netResult;
  const previousPeriodNet = prevSubscriptions - prevExpenses;
  const trendDelta = netResult - previousPeriodNet;

  let trendDirection: TrendDirection = "flat";
  if (trendDelta > 0) trendDirection = "up";
  else if (trendDelta < 0) trendDirection = "down";

  const denom = Math.abs(previousPeriodNet);
  const trendPercent = denom > 0 ? Math.round((trendDelta / denom) * 100) : netResult > 0 ? 100 : 0;

  const paidApartmentNumbers: number[] = [];
  const exemptApartments: { number: number; name: string; reason?: string }[] = [];
  const vacantApartments: { number: number; name: string }[] = [];
  const unpaidApartments: { number: number; name: string }[] = [];
  let eligibleCount = 0;
  let paidCount = 0;

  for (const b of targetBuildings) {
    const paidIndex = buildPaidMonthsIndex(b);
    for (const apt of b.apartments || []) {
      const st = getApartmentStatus(apt);
      if (st === "exempt") {
        exemptApartments.push({
          number: apt.number,
          name: apt.residentName || `شقة ${apt.number}`,
          reason: apt.exemptReason,
        });
        continue;
      }
      if (st === "vacant") {
        vacantApartments.push({
          number: apt.number,
          name: apt.residentName || `شقة ${apt.number}`,
        });
        continue;
      }
      eligibleCount += 1;
      const paidInPeriod = months.some((m) => paidIndex.get(apt.number)?.has(m));
      if (paidInPeriod) {
        paidCount += 1;
        paidApartmentNumbers.push(apt.number);
      } else {
        unpaidApartments.push({
          number: apt.number,
          name: apt.residentName || `شقة ${apt.number}`,
        });
      }
    }
  }

  const expensesByCategory: ExpenseCategoryBreakdownRow[] = Array.from(catMap.entries())
    .map(([category, amount]) => ({
      category,
      amount,
      shareOfExpensesPercent: totalExpenses > 0 ? Math.round((amount / totalExpenses) * 100) : 0,
      shareOfIncomePercent:
        totalSubscriptions > 0 ? Math.round((amount / totalSubscriptions) * 100) : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  const collectionRatePercent =
    eligibleCount > 0 ? Math.round((paidCount / eligibleCount) * 100) : 0;
  const expenseRatioOfIncomePercent =
    totalSubscriptions > 0 ? Math.round((totalExpenses / totalSubscriptions) * 100) : 0;
  const totalPool = Math.max(1, openingBalance + totalSubscriptions);
  const remainingShareOfTotalFundsPercent = Math.round((closingBalance / totalPool) * 100);

  return {
    periodKind,
    periodKey: `${periodKey} (${firstMonth}..${lastMonth})`,
    label,
    months,
    scopeLabel,
    openingBalance,
    totalSubscriptions,
    totalExpenses,
    netResult,
    closingBalance,
    previousPeriodNet,
    trendDirection,
    trendDelta,
    trendPercent,
    eligibleCount,
    paidCount,
    exemptApartments,
    vacantApartments,
    unpaidApartments,
    paidApartmentNumbers,
    collectionRatePercent,
    expenseRatioOfIncomePercent,
    remainingShareOfTotalFundsPercent,
    expensesByCategory,
  };
}
