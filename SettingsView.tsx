import React, { useEffect, useState } from "react";
import {
  Calendar,
  Cloud,
  Gauge,
  Globe,
  Lock,
  RefreshCw,
  Save,
  ShieldCheck,
} from "lucide-react";
import { Dictionary } from "./i18n";
import { AppDatabase, GlobalSettings, Lang } from "./types";
import { formatMonthLabel } from "./months";

interface SettingsViewProps {
  t: Dictionary;
  lang: Lang;
  db: AppDatabase;
  settings: GlobalSettings;
  queueCount: number;
  canEditSettings?: boolean;
  canSync?: boolean;
  onChangeLang: (lang: Lang) => void;
  onSaveSettings: (patch: Partial<GlobalSettings>) => void;
  onSyncBackup: () => Promise<void> | void;
  onToast: (msg: string) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  t,
  lang,
  db,
  settings,
  queueCount,
  canEditSettings = true,
  canSync = true,
  onChangeLang,
  onSaveSettings,
  onSyncBackup,
  onToast,
}) => {
  const [activeMonth, setActiveMonth] = useState(settings.activeMonth);
  const [startMonth, setStartMonth] = useState(settings.startMonth || settings.activeMonth);
  const [elevatorAlertThreshold, setElevatorAlertThreshold] = useState(
    settings.elevatorAlertThreshold ?? 3
  );
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    setActiveMonth(settings.activeMonth);
    setStartMonth(settings.startMonth || settings.activeMonth);
    setElevatorAlertThreshold(settings.elevatorAlertThreshold ?? 3);
  }, [settings.activeMonth, settings.startMonth, settings.elevatorAlertThreshold]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEditSettings) return;
    const threshold = Math.max(1, Math.min(24, Number(elevatorAlertThreshold) || 3));
    onSaveSettings({
      activeMonth,
      startMonth,
      elevatorAlertThreshold: threshold,
    });
    onToast(t.settings.savedToast);
  };

  const handleSync = async () => {
    if (!canSync || syncing) return;
    setSyncing(true);
    try {
      await onSyncBackup();
      onToast("تمت مزامنة البيانات السحابية");
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-2 text-[11px] font-semibold text-indigo-700 bg-indigo-500/10 px-2.5 py-1 rounded-full mb-2">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{db.projectId ?? "citeaadl-200"}</span>
            <span className="text-indigo-300">·</span>
            <span className="font-mono tabular-nums">
              {formatMonthLabel(settings.activeMonth, lang)}
            </span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            {t.nav.settings}
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            إدارة الفترة المحاسبية، عتبة تنبيه المصعد، اللغة، وحالة المزامنة.
          </p>
        </div>
      </div>

      {/* Read-only notice */}
      {!canEditSettings && (
        <div className="rounded-2xl bg-slate-100/90 border border-slate-200/80 px-4 py-3 text-xs text-slate-700 flex items-center gap-2.5">
          <Lock className="w-4 h-4 text-slate-500 shrink-0" />
          <span>وضع العرض فقط: لا تملك صلاحية تعديل الإعدادات العامة.</span>
        </div>
      )}

      {/* Main Settings Form */}
      <form
        onSubmit={handleSubmit}
        className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)] space-y-6"
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1.5">
              <Calendar className="w-3.5 h-3.5 text-indigo-600" />
              <span>الشهر النشط</span>
            </label>
            <input
              type="month"
              value={activeMonth}
              disabled={!canEditSettings}
              onChange={(e) => setActiveMonth(e.target.value)}
              required
              className="w-full h-10 px-3.5 rounded-xl border border-slate-200 bg-white disabled:bg-slate-50 text-sm font-mono tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1.5">
              <Calendar className="w-3.5 h-3.5 text-slate-500" />
              <span>شهر بداية الحساب</span>
            </label>
            <input
              type="month"
              value={startMonth}
              disabled={!canEditSettings}
              onChange={(e) => setStartMonth(e.target.value)}
              required
              className="w-full h-10 px-3.5 rounded-xl border border-slate-200 bg-white disabled:bg-slate-50 text-sm font-mono tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1.5">
              <Gauge className="w-3.5 h-3.5 text-amber-600" />
              <span>عتبة تنبيه المصعد (أشهر)</span>
            </label>
            <input
              type="number"
              min={1}
              max={24}
              value={elevatorAlertThreshold}
              disabled={!canEditSettings}
              onChange={(e) => setElevatorAlertThreshold(Number(e.target.value))}
              required
              className="w-full h-10 px-3.5 rounded-xl border border-slate-200 bg-white disabled:bg-slate-50 text-sm font-mono tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
            />
          </div>
        </div>

        {/* Language Selector */}
        <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center">
              <Globe className="w-4 h-4" />
            </div>
            <div>
              <div className="text-xs font-bold text-slate-900">لغة الواجهة</div>
              <div className="text-[11px] text-slate-500">
                تُطبّق فوراً على الاتجاه والنصوص والعملة.
              </div>
            </div>
          </div>

          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl self-start sm:self-auto">
            {(
              [
                ["ar", "العربية"],
                ["fr", "Français"],
                ["en", "English"],
              ] as [Lang, string][]
            ).map(([code, label]) => (
              <button
                key={code}
                type="button"
                onClick={() => onChangeLang(code)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  lang === code
                    ? "bg-white text-indigo-700 shadow-2xs ring-1 ring-indigo-500/15"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Save Action */}
        {canEditSettings && (
          <div className="pt-4 border-t border-slate-100 flex justify-end">
            <button
              type="submit"
              className="h-10 px-5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors shadow-xs shadow-indigo-600/20"
            >
              <Save className="w-4 h-4" />
              <span>حفظ الإعدادات</span>
            </button>
          </div>
        )}
      </form>

      {/* Cloud Sync Card */}
      <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/10 text-indigo-700 flex items-center justify-center shrink-0">
              <Cloud className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">المزامنة السحابية</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                العمليات المعلقة:{" "}
                <span className="font-mono tabular-nums font-semibold text-slate-800">
                  {queueCount}
                </span>
                {db.lastCloudSyncAt ? (
                  <>
                    {" · "}آخر مزامنة:{" "}
                    <span className="font-mono tabular-nums text-slate-700">
                      {db.lastCloudSyncAt}
                    </span>
                  </>
                ) : (
                  " · لم تتم المزامنة بعد"
                )}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSync}
            disabled={!canSync || syncing}
            className="h-10 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors shadow-xs shadow-indigo-600/20 self-start sm:self-auto"
          >
            <RefreshCw className={`w-4 h-4 ${syncing ? "animate-spin" : ""}`} />
            <span>{syncing ? "جاري المزامنة..." : "مزامنة الآن"}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
