import React, { useMemo } from "react";
import { ArrowLeft, ArrowRight, AlertTriangle, Building2, Plus } from "lucide-react";
import { Dictionary } from "./i18n";
import { getBuildingDisplayName } from "./useAppStore";
import { BuildingData, BuildingId, BuildingMonthSummary, Lang, NavTab } from "./types";
import { formatCurrency, formatMonthLabel } from "./months";

interface BuildingsDashboardProps {
  t: Dictionary;
  lang: Lang;
  activeMonth: string;
  selectedBuildingId: BuildingId;
  selectedBuilding?: BuildingData;
  selectedSummary?: BuildingMonthSummary;
  buildingsList?: BuildingData[];
  summaries: BuildingMonthSummary[];
  totals: BuildingMonthSummary;
  portfolioSummaries?: BuildingMonthSummary[];
  portfolioTotals?: BuildingMonthSummary;
  portfolioAlertCounts?: Record<BuildingId, number>;
  allowedBuildingIds?: BuildingId[];
  alertCounts: Record<BuildingId, number>;
  canViewAllBuildings?: boolean;
  onSelectBuilding: (id: BuildingId, goToTab?: NavTab) => void;
  onNavigate: (tab: NavTab) => void;
  onChangeMonth: (month: string) => void;
}

export const BuildingsDashboard: React.FC<BuildingsDashboardProps> = ({
  t,
  lang,
  activeMonth,
  selectedBuildingId,
  selectedSummary,
  summaries,
  totals,
  portfolioSummaries,
  portfolioTotals,
  portfolioAlertCounts,
  allowedBuildingIds,
  alertCounts,
  canViewAllBuildings = true,
  onSelectBuilding,
  onNavigate,
  onChangeMonth,
}) => {
  const isRTL = lang === "ar";
  const Chevron = isRTL ? ArrowLeft : ArrowRight;

  const tableSummaries = useMemo(
    () => (portfolioSummaries && portfolioSummaries.length > 0 ? portfolioSummaries : summaries),
    [portfolioSummaries, summaries]
  );

  const effectiveTotals = portfolioTotals ?? totals;
  const effectiveAlerts = portfolioAlertCounts ?? alertCounts;

  const currentSummary = useMemo(
    () =>
      selectedSummary ??
      tableSummaries.find((s) => s.buildingId === selectedBuildingId) ??
      summaries.find((s) => s.buildingId === selectedBuildingId) ??
      totals,
    [selectedSummary, tableSummaries, summaries, selectedBuildingId, totals]
  );

  const showPortfolioTotals = tableSummaries.length > 1;

  const totalAlerts = useMemo(
    () =>
      canViewAllBuildings
        ? tableSummaries.reduce((acc, s) => acc + (effectiveAlerts[s.buildingId] || 0), 0)
        : effectiveAlerts[selectedBuildingId] || 0,
    [canViewAllBuildings, tableSummaries, effectiveAlerts, selectedBuildingId]
  );

  const selectedBuildingName = getBuildingDisplayName(selectedBuildingId, lang);

  const isBuildingAllowed = (id: BuildingId) =>
    !allowedBuildingIds || allowedBuildingIds.includes(id);

  return (
    <div className="space-y-6">
      {/* Header & Month switcher row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#5c6877]">
            {t.appSubtitle}
          </p>
          <h1 className="text-2xl font-bold text-[#123a63] mt-0.5">
            {t.nav.dashboard} · {formatMonthLabel(activeMonth, lang)}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="month"
            value={activeMonth}
            onChange={(e) => e.target.value && onChangeMonth(e.target.value)}
            aria-label={t.settings.selectedMonth}
            className="h-10 px-3 rounded-lg bg-white border border-[#d1d7df] text-sm font-mono tabular-nums text-[#111827] focus:outline-none focus:border-[#123a63]"
          />
          <button
            type="button"
            onClick={() => onNavigate("residents")}
            className="h-10 px-4 rounded-lg bg-[#123a63] hover:bg-[#0c2845] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>{t.residents.recordPayment}</span>
          </button>
        </div>
      </div>

      {/* 1. Selected Building KPI Strip (العمارة المخصّصة فقط) */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-[#123a63]">
            {lang === "ar"
              ? `مبالغ ${selectedBuildingName} فقط`
              : lang === "fr"
                ? `Soldes de ${selectedBuildingName} uniquement`
                : `${selectedBuildingName} Totals Only`}
          </h2>
          <span className="text-[11px] font-medium text-[#5c6877]">
            {lang === "ar" ? "العمارة المحددة" : lang === "fr" ? "Sélection active" : "Selected"}
          </span>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="bg-white border-2 border-[#123a63]/20 rounded-xl p-4 sm:p-5">
            <div className="text-xs text-[#5c6877] font-medium">{t.metrics.remainingBalance}</div>
            <div className="mt-1.5 text-xl sm:text-2xl font-bold font-mono tabular-nums text-[#123a63]">
              {formatCurrency(currentSummary.remainingBalance, lang)}
            </div>
            <div className="mt-1 text-xs text-[#6b7280] tabular-nums">
              {t.metrics.previousBalance}: {formatCurrency(currentSummary.previousBalance, lang)}
            </div>
          </div>

          <div className="bg-white border border-[#dde2e8] rounded-xl p-4 sm:p-5">
            <div className="text-xs text-[#5c6877] font-medium">{t.metrics.subscribersRatio}</div>
            <div className="mt-1.5 text-xl sm:text-2xl font-bold font-mono tabular-nums text-[#111827]">
              {currentSummary.paidApartmentsCount}/{currentSummary.totalApartments}
            </div>
            <div className="mt-2 h-1.5 w-full rounded-full bg-[#e5e9ef] overflow-hidden">
              <div
                className="h-full bg-[#123a63] rounded-full transition-all"
                style={{ width: `${Math.min(100, currentSummary.collectionRatePercent)}%` }}
              />
            </div>
          </div>

          <div className="bg-white border border-[#dde2e8] rounded-xl p-4 sm:p-5">
            <div className="text-xs text-[#5c6877] font-medium">{t.metrics.subscriptions}</div>
            <div className="mt-1.5 text-xl sm:text-2xl font-bold font-mono tabular-nums text-[#15803d]">
              {formatCurrency(currentSummary.totalSubscriptionsCollected, lang)}
            </div>
            <div className="mt-1 text-xs text-[#6b7280] tabular-nums">
              {t.metrics.collectionRate}: {currentSummary.collectionRatePercent}%
            </div>
          </div>

          <div className="bg-white border border-[#dde2e8] rounded-xl p-4 sm:p-5">
            <div className="text-xs text-[#5c6877] font-medium">{t.metrics.expenses}</div>
            <div className="mt-1.5 text-xl sm:text-2xl font-bold font-mono tabular-nums text-[#b91c1c]">
              {formatCurrency(currentSummary.totalExpenses, lang)}
            </div>
            <div className="mt-1 text-xs text-[#6b7280] tabular-nums">
              {t.metrics.expenseRatio}: {currentSummary.expenseRatioPercent}%
            </div>
          </div>
        </div>
      </section>

      {/* 2. Portfolio Totals Strip (مجموع العمارات) */}
      {showPortfolioTotals && (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-[#374151]">
              {t.buildingsTotalRow}
            </h2>
            <span className="text-[11px] font-medium text-[#5c6877]">
              {lang === "ar"
                ? `مجموع ${tableSummaries.length} عمارات`
                : lang === "fr"
                  ? `Total ${tableSummaries.length} immeubles`
                  : `${tableSummaries.length} buildings total`}
            </span>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="bg-[#f8fafc] border border-[#dde2e8] rounded-xl p-4">
              <div className="text-xs text-[#5c6877] font-medium">{t.metrics.remainingBalance}</div>
              <div className="mt-1 text-lg sm:text-xl font-bold font-mono tabular-nums text-[#123a63]">
                {formatCurrency(effectiveTotals.remainingBalance, lang)}
              </div>
              <div className="mt-1 text-[11px] text-[#6b7280] tabular-nums">
                {t.metrics.previousBalance}: {formatCurrency(effectiveTotals.previousBalance, lang)}
              </div>
            </div>

            <div className="bg-[#f8fafc] border border-[#dde2e8] rounded-xl p-4">
              <div className="text-xs text-[#5c6877] font-medium">{t.metrics.subscribersRatio}</div>
              <div className="mt-1 text-lg sm:text-xl font-bold font-mono tabular-nums text-[#111827]">
                {effectiveTotals.paidApartmentsCount}/{effectiveTotals.totalApartments}
              </div>
              <div className="mt-1 text-[11px] text-[#6b7280] tabular-nums">
                {t.metrics.collectionRate}: {effectiveTotals.collectionRatePercent}%
              </div>
            </div>

            <div className="bg-[#f8fafc] border border-[#dde2e8] rounded-xl p-4">
              <div className="text-xs text-[#5c6877] font-medium">{t.metrics.subscriptions}</div>
              <div className="mt-1 text-lg sm:text-xl font-bold font-mono tabular-nums text-[#15803d]">
                {formatCurrency(effectiveTotals.totalSubscriptionsCollected, lang)}
              </div>
            </div>

            <div className="bg-[#f8fafc] border border-[#dde2e8] rounded-xl p-4">
              <div className="text-xs text-[#5c6877] font-medium">{t.metrics.expenses}</div>
              <div className="mt-1 text-lg sm:text-xl font-bold font-mono tabular-nums text-[#b91c1c]">
                {formatCurrency(effectiveTotals.totalExpenses, lang)}
              </div>
              <div className="mt-1 text-[11px] text-[#6b7280] tabular-nums">
                {t.metrics.expenseRatio}: {effectiveTotals.expenseRatioPercent}%
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Elevator Alert Banner if alerts exist */}
      {totalAlerts > 0 && (
        <div className="bg-[#fffbeb] border border-[#f59e0b]/40 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-[#b45309] shrink-0 mt-0.5" />
            <div>
              <div className="text-sm font-bold text-[#92400e]">
                {t.arrears.chipAlertTitle} ({totalAlerts})
              </div>
              <p className="text-xs text-[#92400e]/90 mt-0.5">
                {t.arrears.chipAlertAction}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("arrears")}
            className="px-3.5 py-2 rounded-lg bg-[#b45309] hover:bg-[#92400e] text-white text-xs font-semibold whitespace-nowrap self-start sm:self-center"
          >
            {t.nav.arrears}
          </button>
        </div>
      )}

      {/* Buildings Summary Table */}
      <div className="bg-white border border-[#dde2e8] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#eaedf2] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Building2 className="w-4 h-4 text-[#123a63]" />
            <h2 className="text-base font-bold text-[#111827]">
              {lang === "ar"
                ? "وضعية العمارات (1 إلى 5)"
                : lang === "fr"
                  ? "Situation des immeubles (1 à 5)"
                  : "Buildings Overview (1 to 5)"}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("statements")}
            className="text-xs font-semibold text-[#123a63] hover:underline inline-flex items-center gap-1"
          >
            <span>{t.statements.monthlyTab}</span>
            <Chevron className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse min-w-[680px]">
            <thead>
              <tr className="bg-[#f8fafc] border-b border-[#eaedf2] text-xs font-semibold text-[#4b5563]">
                <th className="py-3 px-4 text-start">{t.common.building}</th>
                <th className="py-3 px-4 text-end">{t.metrics.previousBalance}</th>
                <th className="py-3 px-4 text-center">{t.metrics.subscribersRatio}</th>
                <th className="py-3 px-4 text-end">{t.metrics.subscriptions}</th>
                <th className="py-3 px-4 text-end">{t.metrics.expenses}</th>
                <th className="py-3 px-4 text-end">{t.metrics.remainingBalance}</th>
                <th className="py-3 px-4 text-end">{t.common.actions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eef1f5]">
              {tableSummaries.map((s) => {
                const isSelected = s.buildingId === selectedBuildingId;
                const allowed = isBuildingAllowed(s.buildingId);
                const alerts = effectiveAlerts[s.buildingId] || 0;
                return (
                  <tr
                    key={s.buildingId}
                    onClick={() => allowed && onSelectBuilding(s.buildingId)}
                    className={`transition-colors ${
                      allowed ? "cursor-pointer" : "opacity-80"
                    } ${
                      isSelected ? "bg-[#f0f5fb]" : allowed ? "hover:bg-[#f8fafc]" : ""
                    }`}
                  >
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`w-7 h-7 rounded-md flex items-center justify-center text-xs font-bold font-mono tabular-nums ${
                            isSelected
                              ? "bg-[#123a63] text-white"
                              : "bg-[#edf2f7] text-[#123a63]"
                          }`}
                        >
                          {s.buildingId}
                        </span>
                        <div>
                          <div className="font-semibold text-[#111827]">
                            {getBuildingDisplayName(s.buildingId, lang)}
                          </div>
                          {alerts > 0 && (
                            <div className="text-[11px] font-medium text-[#b91c1c]">
                              {t.arrears.chipAlertTitle}: {alerts}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 text-end font-mono tabular-nums text-[#4b5563]">
                      {formatCurrency(s.previousBalance, lang)}
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="flex flex-col items-center gap-1 min-w-[92px]">
                        <span className="font-mono tabular-nums text-xs font-semibold text-[#111827]">
                          {s.paidApartmentsCount}/{s.totalApartments} ({s.collectionRatePercent}%)
                        </span>
                        <div className="w-full h-1.5 rounded-full bg-[#e5e9ef] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#123a63]"
                            style={{ width: `${Math.min(100, s.collectionRatePercent)}%` }}
                          />
                        </div>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 text-end font-mono tabular-nums font-medium text-[#15803d]">
                      {formatCurrency(s.totalSubscriptionsCollected, lang)}
                    </td>

                    <td className="py-3.5 px-4 text-end font-mono tabular-nums font-medium text-[#b91c1c]">
                      {formatCurrency(s.totalExpenses, lang)}
                    </td>

                    <td className="py-3.5 px-4 text-end font-mono tabular-nums font-bold text-[#123a63]">
                      {formatCurrency(s.remainingBalance, lang)}
                    </td>

                    <td className="py-3.5 px-4 text-end">
                      {allowed ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectBuilding(s.buildingId, "residents");
                          }}
                          className="px-3 py-1.5 rounded-md text-xs font-semibold text-[#123a63] bg-white border border-[#d1d7df] hover:bg-[#123a63] hover:text-white hover:border-[#123a63] transition-colors whitespace-nowrap"
                        >
                          {t.nav.residents}
                        </button>
                      ) : (
                        <span className="text-[11px] font-medium text-[#6b7280] whitespace-nowrap">
                          {lang === "ar" ? "قراءة فقط" : lang === "fr" ? "Lecture" : "Read-only"}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}

              {/* Totals Row: مجموع العمارات */}
              {showPortfolioTotals && (
                <tr className="bg-[#edf2f7] font-bold text-[#123a63] border-t-2 border-[#123a63]/20">
                  <td className="py-4 px-4">{t.buildingsTotalRow}</td>
                  <td className="py-4 px-4 text-end font-mono tabular-nums">
                    {formatCurrency(effectiveTotals.previousBalance, lang)}
                  </td>
                  <td className="py-4 px-4 text-center font-mono tabular-nums">
                    {effectiveTotals.paidApartmentsCount}/{effectiveTotals.totalApartments} ({effectiveTotals.collectionRatePercent}%)
                  </td>
                  <td className="py-4 px-4 text-end font-mono tabular-nums text-[#15803d]">
                    {formatCurrency(effectiveTotals.totalSubscriptionsCollected, lang)}
                  </td>
                  <td className="py-4 px-4 text-end font-mono tabular-nums text-[#b91c1c]">
                    {formatCurrency(effectiveTotals.totalExpenses, lang)}
                  </td>
                  <td className="py-4 px-4 text-end font-mono tabular-nums text-base">
                    {formatCurrency(effectiveTotals.remainingBalance, lang)}
                  </td>
                  <td className="py-4 px-4 text-end">
                    <button
                      type="button"
                      onClick={() => onNavigate("statements")}
                      className="px-3 py-1.5 rounded-md text-xs font-semibold bg-[#123a63] text-white hover:bg-[#0c2845] whitespace-nowrap"
                    >
                      {t.statements.monthlyTab}
                    </button>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Building Quick Cards for rapid mobile tap access */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <button
          type="button"
          onClick={() => onNavigate("receipts")}
          className="text-start bg-white border border-[#dde2e8] hover:border-[#123a63] rounded-xl p-4 transition-colors"
        >
          <div className="text-xs text-[#5c6877] font-medium">
            {selectedBuildingName} · {t.nav.receipts}
          </div>
          <div className="mt-1 text-lg font-bold font-mono tabular-nums text-[#123a63]">
            {currentSummary.activeReceiptsCount || 0}{" "}
            <span className="text-xs font-sans font-normal text-[#6b7280]">
              {t.metrics.activeReceipts}
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("expenses")}
          className="text-start bg-white border border-[#dde2e8] hover:border-[#123a63] rounded-xl p-4 transition-colors"
        >
          <div className="text-xs text-[#5c6877] font-medium">
            {selectedBuildingName} · {t.nav.expenses}
          </div>
          <div className="mt-1 text-lg font-bold font-mono tabular-nums text-[#b91c1c]">
            {formatCurrency(currentSummary.totalExpenses || 0, lang)}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("settings")}
          className="text-start bg-white border border-[#dde2e8] hover:border-[#123a63] rounded-xl p-4 transition-colors"
        >
          <div className="text-xs text-[#5c6877] font-medium">{t.settings.selectedMonth}</div>
          <div className="mt-1 text-lg font-bold font-mono tabular-nums text-[#111827]">
            {activeMonth} ·{" "}
            <span className="text-xs font-sans font-medium text-[#5c6877]">
              {formatCurrency(currentSummary.monthlyFee || 500, lang)}
            </span>
          </div>
        </button>
      </div>
    </div>
  );
};
