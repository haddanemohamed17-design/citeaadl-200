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

  const [openingBalances, setOpeningBalances] = useState<Record<string, string>>({});
  const lastSourceSignatureRef = useRef<string>("");
  const dirtyBuildingsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    setActiveMonth(safeActiveMonth);
    setStartMonth(safeStartMonth);
    setElevatorAlertThreshold(safeThreshold);
  }, [safeActiveMonth, safeStartMonth, safeThreshold]);

  useEffect(() => {
    const sig = buildingsList
      .filter((b) => b?.id)
      .map((b) => `${b.id}:${extractOpeningBalance(b)}`)
      .join("|");

    if (sig === lastSourceSignatureRef.current) return;
    lastSourceSignatureRef.current = sig;

    setOpeningBalances((prev) => {
      const next: Record<string, string> = { ...prev };
      for (const b of buildingsList) {
        if (!b?.id) continue;
        const key = String(b.id);
        const storeVal = String(extractOpeningBalance(b));

        // إذا كان المستخدم قد عدّل الحقل محلياً ولم يُحفظ بعد، نحافظ على تعديله
        if (dirtyBuildingsRef.current.has(key) && prev[key] !== undefined) {
          continue;
        }
        next[key] = storeVal;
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
      if (onSaveOpeningBalances) {
        await onSaveOpeningBalances(normalized);
      } else {
        onSaveSettings({
          buildingOpeningBalances: normalized,
        } as unknown as Partial<GlobalSettings>);
      }

      // تثبيت القيم المحفوظة في الحقول مباشرة وعدم السماح للقطة متأخرة بتصفيرها
      setOpeningBalances((prev) => {
        const next = { ...prev };
        for (const [key, val] of Object.entries(normalized)) {
          next[key] = String(val);
          dirtyBuildingsRef.current.delete(key);
        }
        return next;
      });

      const updatedSig = buildingsList
        .filter((b) => b?.id)
        .map((b) => {
          const key = String(b.id);
          const val = key in normalized ? normalized[key] : extractOpeningBalance(b);
          return `${b.id}:${val}`;
        })
        .join("|");
      lastSourceSignatureRef.current = updatedSig;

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
              <div className="text-xs font-bold text-slate
