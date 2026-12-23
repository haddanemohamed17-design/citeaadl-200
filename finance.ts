import {
  AnnualMonthRow,
  ApartmentArrearsInfo,
  BuildingData,
  BuildingId,
  BuildingMonthSummary,
  GlobalSettings,
  PaymentAllocationItem,
  ReceiptRecord,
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

export function getMonthFee(building: BuildingData, month: string, settings: GlobalSettings): number {
  const cfg = building.monthConfigs[month];
  if (cfg && Number.isFinite(cfg.monthlyFee) && cfg.monthlyFee >= 0) {
    return cfg.monthlyFee;
  }
  return settings.defaultMonthlyFee;
}

/**
 * Returns a Map<apartmentNumber, Set<YYYY-MM>> of all months covered by active (non-cancelled) receipts.
 */
export function buildPaidMonthsIndex(building: BuildingData): Map<number, Set<string>> {
  const map = new Map<number, Set<string>>();
  for (let i = 1; i <= 40; i += 1) {
    map.set(i, new Set<string>());
  }
  for (const r of building.receipts) {
    if (r.status !== "active") continue;
    const set = map.get(r.apartmentNumber) || new Set<string>();
    for (const item of r.items) {
      set.add(item.month);
    }
    map.set(r.apartmentNumber, set);
  }
  return map;
}

function getEarliestRelevantMonth(building: BuildingData, targetMonth: string, settings: GlobalSettings): string {
  let earliest = compareMonths("2026-01", targetMonth) <= 0 ? "2026-01" : targetMonth;
  if (isValidYearMonth(settings.delinquencyStartMonth) && compareMonths(settings.delinquencyStartMonth, earliest) < 0) {
    earliest = settings.delinquencyStartMonth;
  }
  for (const m of Object.keys(building.monthConfigs)) {
    if (isValidYearMonth(m) && compareMonths(m, earliest) < 0) earliest = m;
  }
  for (const r of building.receipts) {
    if (r.status === "active" && isValidYearMonth(r.recordedMonth) && compareMonths(r.recordedMonth, earliest) < 0) {
      earliest = r.recordedMonth;
    }
  }
  for (const e of building.expenses) {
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

  for (const r of building.receipts) {
    if (r.recordedMonth !== month) continue;
    if (r.status === "cancelled") {
      cancelledReceiptsCount += 1;
      continue;
    }
    activeReceiptsCount += 1;
    for (const item of r.items) {
      if (item.category === "arrears") arrearsCollected += item.amount;
      else if (item.category === "advance") advanceCollected += item.amount;
      else currentMonthCollected += item.amount;
    }
  }

  let totalExpenses = 0;
  for (const e of building.expenses) {
    if (e.month === month && e.status === "active") {
      totalExpenses += e.amount;
    }
  }

  const totalSubscriptionsCollected = currentMonthCollected + arrearsCollected + advanceCollected;

  return {
    currentMonthCollected,
    arrearsCollected,
    advanceCollected,
    totalSubscriptionsCollected,
    totalExpenses,
    activeReceiptsCount,
    cancelledReceiptsCount,
  };
}

/**
 * Computes the sequential carry-over previous balance for a building at targetMonth.
 * Walks chronologically through all prior months accumulating closing balances
 * (honoring an optional manual openingBalanceOverride only if explicitly set on a month).
 */
export function computeSequentialOpeningBalance(
  building: BuildingData,
  targetMonth: string,
  settings: GlobalSettings
): number {
  const override = building.monthConfigs[targetMonth]?.openingBalanceOverride;
  if (override !== undefined && override !== null && Number.isFinite(override)) {
    return override;
  }

  const startMonth = getEarliestRelevantMonth(building, targetMonth, settings);
  const initialBase = Number.isFinite(building.baseOpeningBalance)
    ? building.baseOpeningBalance
    : settings.defaultOpeningBalance;

  if (compareMonths(targetMonth, startMonth) <= 0) {
    return initialBase;
  }

  const months = listMonthsBetween(startMonth, addMonths(targetMonth, -1));
  let runningBalance = initialBase;

  for (const m of months) {
    const mOverride = building.monthConfigs[m]?.openingBalanceOverride;
    if (mOverride !== undefined && mOverride !== null && Number.isFinite(mOverride)) {
      runningBalance = mOverride;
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

  let paidApartmentsCount = 0;
  for (let apt = 1; apt <= 40; apt += 1) {
    if (index.get(apt)?.has(month)) {
      paidApartmentsCount += 1;
    }
  }

  const totalApartments = 40;
  const expectedMonthlyTotal = totalApartments * monthlyFee;
  const remainingBalance = previousBalance + cash.totalSubscriptionsCollected - cash.totalExpenses;
  const collectionRatePercent =
    totalApartments > 0 ? Math.round((paidApartmentsCount / totalApartments) * 100) : 0;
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
    collectionRatePercent,
    expectedMonthlyTotal,
    expenseRatioPercent,
    activeReceiptsCount: cash.activeReceiptsCount,
    cancelledReceiptsCount: cash.cancelledReceiptsCount,
  };
}

export function computeTotalsSummary(summaries: BuildingMonthSummary[], month: string): BuildingMonthSummary {
  const totalApartments = summaries.reduce((s, x) => s + x.totalApartments, 0);
  const paidApartmentsCount = summaries.reduce((s, x) => s + x.paidApartmentsCount, 0);
  const previousBalance = summaries.reduce((s, x) => s + x.previousBalance, 0);
  const currentMonthCollected = summaries.reduce((s, x) => s + x.currentMonthCollected, 0);
  const arrearsCollected = summaries.reduce((s, x) => s + x.arrearsCollected, 0);
  const advanceCollected = summaries.reduce((s, x) => s + x.advanceCollected, 0);
  const totalSubscriptionsCollected = currentMonthCollected + arrearsCollected + advanceCollected;
  const totalExpenses = summaries.reduce((s, x) => s + x.totalExpenses, 0);
  const remainingBalance = previousBalance + totalSubscriptionsCollected - totalExpenses;
  const expectedMonthlyTotal = summaries.reduce((s, x) => s + x.expectedMonthlyTotal, 0);
  const avgFee = summaries.length ? Math.round(summaries.reduce((s, x) => s + x.monthlyFee, 0) / summaries.length) : 0;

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
    collectionRatePercent: totalApartments > 0 ? Math.round((paidApartmentsCount / totalApartments) * 100) : 0,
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

/**
 * Builds the preview/final allocation items when paying a range [fromMonth, toMonth].
 * Automatically skips already-paid months and classifies each month relative to referenceMonth.
 */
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

/**
 * Generates the next sequential receipt number for a building & month.
 */
export function generateReceiptNumber(building: BuildingData, month: string): string {
  const compact = month.replace("-", "");
  const count = building.receipts.filter((r) => r.recordedMonth === month).length + 1;
  return `B${building.id}-${compact}-${String(count).padStart(4, "0")}`;
}

/**
 * Computes consecutive unpaid months and elevator chip suspension alerts for all 40 apartments.
 */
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

  for (const apt of building.apartments) {
    const paidSet = paidIndex.get(apt.number) || new Set<string>();
    const allPaidSorted = Array.from(paidSet).sort(compareMonths);
    const lastPaidMonth = allPaidSorted.length > 0 ? allPaidSorted[allPaidSorted.length - 1] : null;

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

  // Sort by highest consecutive unpaid months first, then apartment number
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
  const arrears = receipt.items.filter((x) => x.category === "arrears");
  const current = receipt.items.filter((x) => x.category === "current");
  const advance = receipt.items.filter((x) => x.category === "advance");
  return {
    arrears,
    current,
    advance,
    arrearsTotal: arrears.reduce((s, x) => s + x.amount, 0),
    currentTotal: current.reduce((s, x) => s + x.amount, 0),
    advanceTotal: advance.reduce((s, x) => s + x.amount, 0),
  };
}
