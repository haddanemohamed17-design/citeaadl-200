export type Lang = "ar" | "fr" | "en";

export type BuildingId = 1 | 2 | 3 | 4 | 5;

export type PaymentCategory = "arrears" | "current" | "advance";

export type UserRole = "tech_coordinator" | "building_head" | "president";

export type AccountId =
  | "tech_coordinator"
  | "building_1"
  | "building_2"
  | "building_3"
  | "building_4"
  | "building_5"
  | "president";

export type NavTab =
  | "dashboard"
  | "residents"
  | "arrears"
  | "receipts"
  | "expenses"
  | "statements"
  | "settings";

export interface Apartment {
  number: number; // 1..40
  residentName: string;
  phone: string; // Algerian phone e.g. 0550123456
  floor?: string;
  notes?: string;
  chipSuspendedOverride?: boolean;
}

export interface PaymentAllocationItem {
  month: string; // YYYY-MM
  amount: number;
  category: PaymentCategory;
}

export interface ReceiptRecord {
  id: string;
  receiptNo: string; // e.g. B1-202612-0001
  buildingId: BuildingId;
  apartmentNumber: number;
  residentName: string;
  phone: string;
  recordedMonth: string; // YYYY-MM when collected
  fromMonth: string; // YYYY-MM
  toMonth: string; // YYYY-MM
  monthlyRate: number;
  totalAmount: number;
  items: PaymentAllocationItem[];
  paymentMethod: "cash" | "baridimob" | "transfer";
  note: string;
  createdAt: string; // ISO string (exact date & time)
  status: "active" | "cancelled";
  cancelledAt?: string;
  cancelReason?: string;
  createdBy: string;
}

export interface ExpenseRecord {
  id: string;
  buildingId: BuildingId;
  month: string; // YYYY-MM
  date: string; // YYYY-MM-DD
  category: "electricity" | "cleaning" | "elevator" | "plumbing" | "security" | "other";
  description: string;
  amount: number;
  beneficiary: string;
  status: "active" | "cancelled";
  createdAt: string;
  createdBy: string;
}

export interface MonthConfig {
  month: string; // YYYY-MM
  monthlyFee: number; // default 500 DZD
  openingBalanceOverride?: number | null; // optional manual anchor
}

export interface BuildingData {
  id: BuildingId;
  name: string;
  baseOpeningBalance: number; // default 0 DZD
  apartments: Apartment[]; // always 40 apartments
  monthConfigs: Record<string, MonthConfig>;
  receipts: ReceiptRecord[];
  expenses: ExpenseRecord[];
}

export interface GlobalSettings {
  activeMonth: string; // YYYY-MM, default "2026-12"
  defaultMonthlyFee: number; // default 500
  defaultOpeningBalance: number; // default 0
  autoOpenReceiptModal: boolean; // auto open receipt modal after recording payment
  delinquencyStartMonth: string; // default "2027-01"
  elevatorAlertThreshold: number; // default 3 consecutive unpaid months
  showAllMonths: boolean; // show all months in residents payment matrix
  fundName: string;
  siteSubtitle: string;
}

export interface AuthAccount {
  id: AccountId;
  role: UserRole;
  assignedBuildingId?: BuildingId;
  username: string;
  passwordHash: string;
  salt: string;
  iterations: number;
  displayName: string;
  updatedAt: string;
}

export type RoleAccountsMap = Record<AccountId, AuthAccount | null>;

export interface RolePermissions {
  canViewAllBuildings: boolean;
  canEditResidents: boolean;
  canRecordPayments: boolean;
  canCancelReceipts: boolean;
  canEditExpenses: boolean;
  canEditSettings: boolean;
  canManageUsers: boolean;
  canRunMaintenance: boolean;
}

export interface RememberedCredentials {
  enabled: boolean;
  accountId: AccountId;
  username: string;
  /** Encoded convenience payload saved strictly when user checks remember on device */
  token: string;
}

export interface AppDatabase {
  version: number;
  lang: Lang;
  selectedBuildingId: BuildingId;
  settings: GlobalSettings;
  buildings: Record<BuildingId, BuildingData>;
  lastBackupAt?: string;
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
  paidApartmentsCount: number; // out of 40
  totalApartments: number; // 40
  collectionRatePercent: number; // 0..100
  expectedMonthlyTotal: number; // 40 * monthlyFee
  expenseRatioPercent: number;
  activeReceiptsCount: number;
  cancelledReceiptsCount: number;
}

export interface ApartmentArrearsInfo {
  apartment: Apartment;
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
