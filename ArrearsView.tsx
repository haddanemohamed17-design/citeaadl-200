import React, { useMemo } from "react";
import { AlertTriangle, CheckCircle2, CreditCard, MessageCircle } from "lucide-react";
import { Dictionary } from "../i18n";
import { getBuildingDisplayName } from "../store/useAppStore";
import { BuildingData, GlobalSettings, Lang } from "../types";
import { computeBuildingArrears } from "../utils/finance";
import { formatCurrency, formatMonthLabel } from "../utils/months";
import { buildArrearsReminderMessage, buildWhatsAppUrl } from "../utils/whatsapp";

interface ArrearsViewProps {
  t: Dictionary;
  lang: Lang;
  building: BuildingData;
  settings: GlobalSettings;
  onPayNow: (apartmentNumber: number) => void;
  onSwitchToStartMonth: (month: string) => void;
}

export const ArrearsView: React.FC<ArrearsViewProps> = ({
  t,
  lang,
  building,
  settings,
  onPayNow,
  onSwitchToStartMonth,
}) => {
  const bName = getBuildingDisplayName(building.id, lang);

  const report = useMemo(
    () => computeBuildingArrears(building, settings.activeMonth, settings),
    [building, settings]
  );

  const flaggedItems = useMemo(
    () => report.items.filter((x) => x.shouldSuspendElevatorChip),
    [report.items]
  );
  const partialItems = useMemo(
    () => report.items.filter((x) => !x.shouldSuspendElevatorChip && x.consecutiveUnpaidMonths > 0),
    [report.items]
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#123a63]">{t.arrears.title}</h1>
          <p className="text-xs text-[#5c6877] mt-1">
            {bName} · {t.arrears.startMonthInfo}:{" "}
            <span className="font-mono font-semibold text-[#111827]">{settings.delinquencyStartMonth}</span>
            {" · "}
            {t.arrears.thresholdLabel}:{" "}
            <span className="font-mono font-semibold text-[#111827]">
              {settings.elevatorAlertThreshold} {t.arrears.monthsSuffix}
            </span>
          </p>
        </div>
      </div>

      {/* Policy Banner */}
      <div className="bg-[#fffbeb] border border-[#f59e0b]/40 rounded-xl p-4 flex items-start gap-3">
        <AlertTriangle className="w-5 h-5 text-[#b45309] shrink-0 mt-0.5" />
        <div className="text-xs text-[#92400e] leading-relaxed">
          <div className="font-bold text-sm mb-0.5">{t.arrears.chipAlertTitle}</div>
          <p>{t.arrears.chipAlertBanner.replace("{n}", String(settings.elevatorAlertThreshold))}</p>
        </div>
      </div>

      {/* Notice when current activeMonth is before delinquencyStartMonth */}
      {report.isBeforeStart ? (
        <div className="bg-white border border-[#dde2e8] rounded-xl p-6 text-center space-y-3">
          <CheckCircle2 className="w-10 h-10 text-[#123a63] mx-auto" />
          <p className="text-sm text-[#374151] max-w-xl mx-auto leading-relaxed">
            {t.arrears.beforeStartNotice
              .replace("{current}", settings.activeMonth)
              .replaceAll("{start}", settings.delinquencyStartMonth)}
          </p>
          <button
            type="button"
            onClick={() => onSwitchToStartMonth(settings.delinquencyStartMonth)}
            className="px-4 py-2 rounded-lg bg-[#123a63] hover:bg-[#0c2845] text-white text-xs font-semibold"
          >
            {settings.delinquencyStartMonth}
          </button>
        </div>
      ) : flaggedItems.length === 0 && partialItems.length === 0 ? (
        <div className="bg-white border border-[#dde2e8] rounded-xl p-8 text-center space-y-2">
          <CheckCircle2 className="w-10 h-10 text-[#15803d] mx-auto" />
          <h3 className="text-base font-bold text-[#111827]">{t.arrears.allClearTitle}</h3>
          <p className="text-xs text-[#5c6877]">{t.arrears.allClearSubtitle}</p>
        </div>
      ) : (
        <div className="bg-white border border-[#dde2e8] rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#eaedf2] flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#111827]">
              {t.arrears.chipAlertTitle}:{" "}
              <span className="font-mono tabular-nums text-[#b91c1c]">{flaggedItems.length}</span>
            </h2>
            <span className="text-xs text-[#5c6877] font-mono tabular-nums">
              {formatMonthLabel(settings.delinquencyStartMonth, lang)} → {formatMonthLabel(settings.activeMonth, lang)}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse min-w-[760px]">
              <thead>
                <tr className="bg-[#f8fafc] border-b border-[#eaedf2] text-xs font-semibold text-[#4b5563]">
                  <th className="py-3 px-4 text-start">{t.common.apartment}</th>
                  <th className="py-3 px-4 text-start">{t.residents.residentName}</th>
                  <th className="py-3 px-4 text-center">{t.arrears.consecutiveLabel}</th>
                  <th className="py-3 px-4 text-end">{t.arrears.estimatedDebt}</th>
                  <th className="py-3 px-4 text-start">{t.arrears.lastPaidLabel}</th>
                  <th className="py-3 px-4 text-start">{t.common.status}</th>
                  <th className="py-3 px-4 text-end">{t.common.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eef1f5]">
                {[...flaggedItems, ...partialItems].map((info) => {
                  const msg = buildArrearsReminderMessage(info, bName, lang);
                  const waUrl = buildWhatsAppUrl(msg, info.apartment.phone);
                  return (
                    <tr
                      key={info.apartment.number}
                      className={info.shouldSuspendElevatorChip ? "bg-[#fef2f2]/60" : "hover:bg-[#f8fafc]"}
                    >
                      <td className="py-3 px-4 font-mono tabular-nums font-bold text-[#123a63]">
                        {t.residents.aptLabel} {info.apartment.number}
                      </td>
                      <td className="py-3 px-4 text-[#111827]">
                        {info.apartment.residentName || <span className="text-[#9ca3af]">—</span>}
                      </td>
                      <td className="py-3 px-4 text-center font-mono tabular-nums font-bold">
                        <span className={info.shouldSuspendElevatorChip ? "text-[#b91c1c]" : "text-[#b45309]"}>
                          {info.consecutiveUnpaidMonths}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-end font-mono tabular-nums font-semibold text-[#111827]">
                        {formatCurrency(info.estimatedDebtAmount, lang)}
                      </td>
                      <td className="py-3 px-4 text-xs text-[#5c6877] font-mono tabular-nums">
                        {info.lastPaidMonth ? formatMonthLabel(info.lastPaidMonth, lang) : t.arrears.neverPaid}
                      </td>
                      <td className="py-3 px-4 text-xs font-semibold">
                        {info.shouldSuspendElevatorChip ? (
                          <span className="text-[#b91c1c]">{t.arrears.chipAlertAction}</span>
                        ) : (
                          <span className="text-[#b45309]">{t.residents.statusUnpaid}</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-end whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <a
                            href={waUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-2.5 py-1.5 rounded-lg bg-[#15803d] hover:bg-[#166534] text-white text-xs font-semibold inline-flex items-center gap-1"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>{t.arrears.sendReminder}</span>
                          </a>
                          <button
                            type="button"
                            onClick={() => onPayNow(info.apartment.number)}
                            className="px-2.5 py-1.5 rounded-lg bg-[#123a63] hover:bg-[#0c2845] text-white text-xs font-semibold inline-flex items-center gap-1"
                          >
                            <CreditCard className="w-3.5 h-3.5" />
                            <span>{t.arrears.payNow}</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
