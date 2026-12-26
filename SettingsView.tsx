import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Building2,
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
import { AppDatabase, BuildingData, GlobalSettings, Lang } from "./types";
import { formatMonthLabel } from "./months";
import { getBuildingDisplayName } from "./useAppStore";

interface SettingsViewProps {
  t: Dictionary;
  lang: Lang;
  db: AppDatabase;
  settings: GlobalSettings;
  queueCount: number;
  canEditSettings?: boolean;
  canSync?: boolean;
  currentRole?: "building_head" | "president" | "tech_coordinator";
  assignedBuildingId?: number;
  onChangeLang: (lang: Lang) => void;
  onSaveSettings: (patch: Partial<GlobalSettings>) => void;
  onSaveOpeningBalances?: (balances: Record<string, number>) => Promise<void> | void;
  onSyncBackup: () => Promise<void> | void;
  onToast: (msg: string) => void;
}

type BuildingWithOpening = BuildingData & { openingBalance?: number };

function extractOpeningBalance(b: BuildingWithOpening): number {
  if (Number.isFinite(Number(b.baseOpeningBalance))) {
    return Number(b.baseOpeningBalance);
  }
  if (Number.isFinite(Number(b.openingBalance))) {
    return Number(b.openingBalance);
  }
  return 0;
}

const OPENING_CACHE_KEY = "sandouk_aadl_opening_balances_v1";

function readCachedOpeningBalances(): Record<string, string> {
  try {
    const raw = localStorage.getItem(OPENING_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (Number.isFinite(Number(v))) out[k] = String(Number(v));
    }
    return out;
  } catch {
    return {};
  }
}

function writeCachedOpeningBalances(balances: Record<string, number>): void {
  try {
    localStorage.setItem(OPENING_CACHE_KEY, JSON.stringify(balances));
  } catch {
    // Ignore storage errors
  }
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  t,
  lang,
  db,
  settings,
  queueCount,
  canEditSettings = true,
  canSync = true,
  currentRole,
  assignedBuildingId,
  onChangeLang,
  onSaveSettings,
  onSaveOpeningBalances,
  onSyncBackup,
  onToast,
}) => {
  const safeSettings = settings ?? ({} as GlobalSettings);
  const safeActiveMonth = safeSettings.activeMonth || "2026-12";
  const safeStartMonth = safeSettings.startMonth || safeActiveMonth;
  const safeThreshold = safeSettings.elevatorAlertThreshold ?? 3;

  const [activeMonth, setActiveMonth] = useState(safeActiveMonth);
  const [startMonth, setStartMonth] = useState(safeStartMonth);
  const [elevatorAlertThreshold, setElevatorAlertThreshold] = useState(safeThreshold);
  const [syncing, setSyncing] = useState(false);
  const [savingBalances, setSavingBalances] = useState(false);

  const buildingsList = useMemo(() => {
    const raw = db?.buildings;
    if (!raw) return [] as BuildingWithOpening[];
    if (Array.isArray(raw)) return raw as BuildingWithOpening[];
    return Object.values(raw) as BuildingWithOpening[];
  }, [db?.buildings]);

  const [openingBalances, setOpeningBalances] = useState<Record<string, string>>(() =>
    readCachedOpeningBalances()
  );
  const dirtyBuildingsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    setActiveMonth(safeActiveMonth);
    setStartMonth(safeStartMonth);
    setElevatorAlertThreshold(safeThreshold);
  }, [safeActiveMonth, safeStartMonth, safeThreshold]);

  useEffect(() => {
    const cached = readCachedOpeningBalances();
    setOpeningBalances((prev) => {
      const next: Record<string, string> = { ...prev };
      for (const b of buildingsList) {
        if (!b?.id) continue;
        const key = String(b.id);
        if (dirtyBuildingsRef.current.has(key) && prev[key] !== undefined) {
          continue;
        }
        const storeVal = extractOpeningBalance(b);
        if (storeVal !== 0) {
          next[key] = String(storeVal);
        } else if (cached[key] !== undefined) {
          next[key] = cached[key];
        } else if (next[key] === undefined) {
          next[key] = "0";
        }
      }
      return next;
    });
  }, [buildingsList]);

  const canEditBuildingBalance = (buildingId: number): boolean => {
    if (!canEditSettings) return false;
    if (currentRole === "building_head") {
      return assignedBuildingId === buildingId;
    }
    return currentRole === "tech_coordinator" || currentRole === undefined;
  };

  const editableBuildingsCount = useMemo(
    () => buildingsList.filter((b) => b?.id && canEditBuildingBalance(b.id)).length,
    [buildingsList, canEditSettings, currentRole, assignedBuildingId]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEditSettings) return;
    const threshold = Math.max(1, Math.min(24, Number(elevatorAlertThreshold) || 3));
    onSaveSettings({
      activeMonth: activeMonth || safeActiveMonth,
      startMonth: startMonth || activeMonth || safeActiveMonth,
      elevatorAlertThreshold: threshold,
    });
    onToast(t?.settings?.savedToast || "تم حفظ الإعدادات");
  };

  const handleSaveBalances = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEditSettings || savingBalances || editableBuildingsCount === 0) return;

    const normalized: Record<string, number> = {};
    for (const b of buildingsList) {
      if (!b?.id || !canEditBuildingBalance(b.id)) continue;
      const key = String(b.id);
      const rawInput = openingBalances[key];
      const parsed = Number(rawInput ?? extractOpeningBalance(b));
      normalized[key] = Number.isFinite(parsed) ? parsed : 0;
    }

    setSavingBalances(true);
    try {
      const mergedCache: Record<string, number> = {};
      for (const b of buildingsList) {
        if (!b?.id) continue;
        const key = String(b.id);
        mergedCache[key] =
          key in normalized ? normalized[key] : Number(openingBalances[key] ?? extractOpeningBalance(b)) || 0;
      }
      writeCachedOpeningBalances(mergedCache);

      if (onSaveOpeningBalances) {
        await onSaveOpeningBalances(normalized);
      } else {
        onSaveSettings({
          buildingOpeningBalances: normalized,
        } as unknown as Partial<GlobalSettings>);
      }

      setOpeningBalances((prev) => {
        const next = { ...prev };
        for (const [key, val] of Object.entries(normalized)) {
          next[key] = String(val);
          dirtyBuildingsRef.current.delete(key);
        }
        return next;
      });

      onToast(
        lang === "ar"
          ? "تم حفظ المبلغ الافتتاحي للعمارة المسموحة"
          : lang === "fr"
            ? "Solde d'ouverture enregistré"
            : "Opening balance saved"
      );
    } finally {
      setSavingBalances(false);
    }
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

  const formattedActiveMonth = useMemo(() => {
    try {
      return formatMonthLabel(safeActiveMonth, lang);
    } catch {
      return safeActiveMonth;
    }
  }, [safeActiveMonth, lang]);

  return (
    <div className="space-y-6 pb-24">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-2 text-[11px] font-semibold text-indigo-700 bg-indigo-500/10 px-2.5 py-1 rounded-full mb-2">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{db?.projectId ?? "citeaadl-200"}</span>
            <span className="text-indigo-300">·</span>
            <span className="font-mono tabular-nums">{formattedActiveMonth}</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            {t?.nav?.settings ?? "الإعدادات"}
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            إدارة الفترة المحاسبية، المبالغ الافتتاحية للعمارات، عتبة تنبيه المصعد، اللغة، وحالة المزامنة.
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

          <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-xl self-start sm:self-auto">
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

      {/* Opening Balances Per Building */}
      <form
        onSubmit={handleSaveBalances}
        className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)] space-y-4"
      >
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-sky-500/10 text-sky-700 flex items-center justify-center shrink-0">
            <Building2 className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              المبلغ الافتتاحي لكل عمارة (دج)
            </h2>
            <p className="text-xs text-slate-500">
              {currentRole === "building_head"
                ? "يمكنك تعديل المبلغ الافتتاحي للعمارة المسندة إليك فقط."
                : "يُضاف إلى إجمالي المساهمات عند احتساب الرصيد المتاح في الصندوق وإشعارات واتساب."}
            </p>
          </div>
        </div>

        {buildingsList.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {buildingsList.map((b) => {
              const key = String(b.id);
              const label = getBuildingDisplayName(b.id, lang);
              const editable = canEditBuildingBalance(b.id);
              return (
                <div
                  key={b.id}
                  className={`rounded-xl border p-3 space-y-1.5 ${
                    editable
                      ? "border-sky-200/90 bg-sky-50/30"
                      : "border-slate-200/80 bg-slate-50/70"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <label className="block text-xs font-semibold text-slate-800">{label}</label>
                    {!editable && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-500">
                        <Lock className="w-3 h-3" />
                        <span>{lang === "ar" ? "مقفل" : "Locked"}</span>
                      </span>
                    )}
                  </div>
                  <input
                    type="number"
                    step="any"
                    dir="ltr"
                    value={openingBalances[key] ?? String(extractOpeningBalance(b))}
                    disabled={!editable}
                    onChange={(e) => {
                      const nextVal = e.target.value;
                      dirtyBuildingsRef.current.add(key);
                      setOpeningBalances((prev) => ({
                        ...prev,
                        [key]: nextVal,
                      }));
                    }}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white disabled:bg-slate-100 disabled:text-slate-500 text-sm font-mono tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
                  />
                </div>
              );
            })}
          </div>
        ) : (
          <div className="text-xs text-slate-500">لا توجد عمارات متاحة حالياً.</div>
        )}

        {editableBuildingsCount > 0 && buildingsList.length > 0 && (
          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={savingBalances}
              className="h-10 px-5 rounded-xl bg-sky-700 hover:bg-sky-800 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors"
            >
              <Save className="w-4 h-4" />
              <span>{savingBalances ? "جاري الحفظ..." : "حفظ المبالغ الافتتاحية"}</span>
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
                {db?.lastCloudSyncAt ? (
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
