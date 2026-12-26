export type Lang = "ar" | "fr" | "en";

export type BuildingId = 1 | 2 | 3 | 4 | 5;

export type AccountId =
  | "building_1"
  | "building_2"
  | "building_3"
  | "building_4"
  | "building_5"
  | "president"
  | "tech_coordinator";

export type UserRole = "building_head" | "president" | "tech_coordinator";

export type ApartmentStatus = "active" | "exempt" | "vacant";

export type NavTab =
  | "dashboard"
  | "residents"
  | "arrears"
  | "receipts"
  | "expenses"
  | "statements"
  | "settings";

export interface ApartmentRecord {
  number: number;
  residentName: string;
  phone: string;
  notes?: string;
  status?: ApartmentStatus;
  exemptReason?: string;
}

export interface PaymentAllocationItem {
  month: string; // YYYY-MM
  amount: number;
  category: "arrears" | "current" | "advance";
}

export interface ReceiptRecord {
  id: string;
  receiptNo: string;
  buildingId: BuildingId;
  apartmentNumber: number;
  recordedMonth: string; // YYYY-MM
  fromMonth: string; // YYYY-MM
  toMonth: string; // YYYY-MM
  items: PaymentAllocationItem[];
  totalAmount: number;
  issuedAt: string; // ISO
  status: "active" | "cancelled";
  cancelledAt?: string;
  cancelReason?: string;
}

export type ExpenseCategory =
  | "stair_lighting"
  | "water_pump"
  | "intercom"
  | "door_lock"
  | "cleaning"
  | "maintenance"
  | "other";

export interface ExpenseRecord {
  id: string;
  buildingId: BuildingId;
  month: string; // YYYY-MM
  category: ExpenseCategory | string;
  amount: number;
  description: string;
  date: string; // YYYY-MM-DD
  status: "active" | "cancelled";
  cancelledAt?: string;
  cancelReason?: string;
}

export interface MonthConfig {
  monthlyFee?: number;
  openingBalanceOverride?: number | null;
}

export interface BuildingData {
  id: BuildingId;
  name: string;
  baseOpeningBalance: number;
  apartments: ApartmentRecord[];
  receipts: ReceiptRecord[];
  expenses: ExpenseRecord[];
  monthConfigs: Record<string, MonthConfig>;
}

export interface GlobalSettings {
  activeMonth: string; // YYYY-MM
  startMonth?: string; // YYYY-MM
  defaultMonthlyFee: number;
  defaultOpeningBalance: number;
  autoOpenReceiptModal: boolean;
  delinquencyStartMonth: string; // YYYY-MM
  elevatorAlertThreshold: number;
  showAllMonths: boolean;
  fundName: string;
  siteSubtitle: string;
}

export interface RoleAccountConfig {
  accountId: AccountId;
  role: UserRole;
  assignedBuildingId?: BuildingId;
  email: string;
  passwordHash: string;
  displayName: string;
  configured: boolean;
}

export interface AuthSession {
  uid?: string;
  accountId: AccountId;
  role: UserRole;
  assignedBuildingId?: BuildingId;
  email: string;
  displayName: string;
  signedInAt: string;
}

export interface AppDatabase {
  version: number;
  projectId?: string;
  lang: Lang;
  selectedBuildingId: BuildingId;
  settings: GlobalSettings;
  buildings: Record<BuildingId, BuildingData>;
  lastCloudSyncAt?: string;
}

export interface BuildingMonthSummary {
  buildingId: BuildingId;
  month: string;
  monthlyFee: number;
  previousBalance: number;
  currentMonthCollected: number;
  arrearsCollected: number;
  advanceCollected: number;
  totalSubscriptionsCollected: number;
  totalExpenses: number;
  remainingBalance: number;
  paidApartmentsCount: number;
  totalApartments: number;
  eligibleApartmentsCount?: number;
  exemptApartmentsCount?: number;
  vacantApartmentsCount?: number;
  collectionRatePercent: number;
  expectedMonthlyTotal: number;
  expenseRatioPercent: number;
  activeReceiptsCount: number;
  cancelledReceiptsCount: number;
}

export interface ApartmentArrearsInfo {
  apartment: ApartmentRecord;
  consecutiveUnpaidMonths: number;
  totalUnpaidMonths: number;
  unpaidMonthsList: string[];
  estimatedDebtAmount: number;
  shouldSuspendElevatorChip: boolean;
  lastPaidMonth: string | null;
}

export interface AnnualMonthRow {
  month: string;
  previousBalance: number;
  subscriptions: number;
  currentCollected: number;
  arrearsCollected: number;
  advanceCollected: number;
  expenses: number;
  net: number;
  closingBalance: number;
  paidCount: number;
  totalApartments: number;
  collectionRate: number;
}

export type PeriodKind = "month" | "q1" | "q2" | "q3" | "q4" | "year";

export type TrendDirection = "up" | "down" | "flat";

export interface ExpenseCategoryBreakdownRow {
  category: string;
  amount: number;
  shareOfExpensesPercent: number;
  shareOfIncomePercent: number;
}

export interface PeriodReportSummary {
  periodKind: PeriodKind;
  periodKey: string;
  label: string;
  months: string[];
  scopeLabel: string;
  openingBalance: number;
  totalSubscriptions: number;
  totalExpenses: number;
  netResult: number;
  closingBalance: number;
  previousPeriodNet: number;
  trendDirection: TrendDirection;
  trendDelta: number;
  trendPercent: number;
  eligibleCount: number;
  paidCount: number;
  exemptApartments: { number: number; name: string; reason?: string }[];
  vacantApartments: { number: number; name: string }[];
  unpaidApartments: { number: number; name: string }[];
  paidApartmentNumbers: number[];
  collectionRatePercent: number;
  expenseRatioOfIncomePercent: number;
  remainingShareOfTotalFundsPercent: number;
  expensesByCategory: ExpenseCategoryBreakdownRow[];
}
