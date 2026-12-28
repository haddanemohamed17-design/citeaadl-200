import React, { useEffect, useRef, useState } from "react";
import { CloudUpload, Save, Smartphone } from "lucide-react";
import { Dictionary } from "./i18n";
import {
  ApartmentRecord,
  AppDatabase,
  BuildingId,
  GlobalSettings,
  Lang,
} from "./types";
import { BUILDING_IDS } from "./finance";
import { PWAInstallButton } from "./PWAInstallButton";

interface SettingsViewProps {
  t: Dictionary;
  lang: Lang;
  db: AppDatabase;
  settings: GlobalSettings;
  queueCount: number;
  canEditSettings: boolean;
  canSync: boolean;
  currentRole?: "building_head" | "president" | "tech_coordinator";
  assignedBuildingId?: BuildingId;
  onChangeLang: (lang: Lang) => void;
  onSaveSettings: (patch: Partial<GlobalSettings>) => void;
  onSaveOpeningBalances: (balances: Record<string, number>) => Promise<void> | void;
  onUpdateApartmentStatus?: (
    buildingId: BuildingId,
    aptNumber: number,
    patch: Partial<Pick<ApartmentRecord, "status" | "exemptReason">>
  ) => void;
  onSyncBackup: () => Promise<void> | void;
  onToast: (msg: string) => void;
}

function getBuildingOpeningValue(b: AppDatabase["buildings"][BuildingId] | undefined): number {
  if (!b) return 0;
  const raw = b.baseOpeningBalance ?? (b as { openingBalance?: number }).openingBalance ?? 0;
  return Number.isFinite(Number(raw)) ? Number(raw) : 0;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  t,
  lang,
  db,
  settings,
  queueCount,
  canEditSettings,
  canSync,
  currentRole,
  assignedBuildingId,
  onChangeLang,
  onSaveSettings,
  onSaveOpeningBalances,
  onUpdateApartmentStatus,
  onSyncBackup,
  onToast,
}) => {
  const [fundName, setFundName] = useState(settings.fundName || "");
  const [monthlyFee, setMonthlyFee] = useState(
    String(settings.defaultMonthlyFee ?? settings.monthlyFee ?? 0)
  );
  const [startMonth, setStartMonth] = useState(
    settings.delinquencyStartMonth || settings.startMonth || "2026-01"
  );
  const [activeMonth, setActiveMonth] = useState(settings.activeMonth || "2026-12");
  const [autoOpenReceiptModal, setAutoOpenReceiptModal] = useState(
    Boolean(settings.autoOpenReceiptModal)
  );

  const [openingBalances, setOpeningBalances] = useState<Record<string, string>>(() => {
    const map: Record<string, string> = {};
    for (const id of BUILDING_IDS) {
      map[String(id)] = String(getBuildingOpeningValue(db.buildings[id]));
    }
    return map;
  });

  const dirtyBalancesRef = useRef<Set<string>>(new Set());

  const defaultBldId: BuildingId =
    currentRole === "building_head" && assignedBuildingId
      ? assignedBuildingId
      : db.selectedBuildingId;

  const [exemptBuildingId, setExemptBuildingId] = useState<BuildingId>(defaultBldId);
  const firstApt = db.buildings[defaultBldId]?.apartments?.[0];
  const [exemptAptNumber, setExemptAptNumber] = useState<number>(firstApt?.number ?? 1);
  const [exemptStatus, setExemptStatus] = useState<"active" | "exempt" | "vacant">(
    firstApt?.status ?? "active"
  );
  const [exemptReason, setExemptReason] = useState<string>(firstApt?.exemptReason ?? "");

  useEffect(() => {
    setFundName(settings.fundName || "");
    setMonthlyFee(String(settings.defaultMonthlyFee ?? settings.monthlyFee ?? 0));
    setStartMonth(settings.delinquencyStartMonth || settings.startMonth || "2026-01");
    setActiveMonth(settings.activeMonth || "2026-12");
    setAutoOpenReceiptModal(Boolean(settings.autoOpenReceiptModal));
  }, [settings]);

  useEffect(() => {
    setOpeningBalances((prev) => {
      const next = { ...prev };
      for (const id of BUILDING_IDS) {
        const key = String(id);
        if (dirtyBalancesRef.current.has(key)) continue;
        next[key] = String(getBuildingOpeningValue(db.buildings[id]));
      }
      return next;
    });
  }, [db.buildings]);

  useEffect(() => {
    const apt = db.buildings[exemptBuildingId]?.apartments.find(
      (a) => a.number === exemptAptNumber
    );
    if (apt) {
      setExemptStatus(apt.status ?? "active");
      setExemptReason(apt.exemptReason ?? "");
    }
  }, [db.buildings, exemptBuildingId, exemptAptNumber]);

  const handleSaveGeneral = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEditSettings) return;
    const fee = Math.max(0, Number(monthlyFee) || 0);
    onSaveSettings({
      fundName: fundName.trim() || t.appName,
      defaultMonthlyFee: fee,
      delinquencyStartMonth: startMonth.trim() || "2026-01",
      activeMonth: activeMonth.trim() || "2026-12",
      autoOpenReceiptModal,
    });
    onToast(t.settings.saved || "تم حفظ الإعدادات");
  };

  const handleSaveBalances = async (e: React.FormEvent) => {
    e.preventDefault();
    const numeric: Record<string, number> = {};
    for (const id of BUILDING_IDS) {
      const key = String(id);
      const parsed = Number(openingBalances[key] ?? 0);
      numeric[key] = Number.isFinite(parsed) ? parsed : 0;
    }
    await onSaveOpeningBalances(numeric);
    dirtyBalancesRef.current.clear();
    setOpeningBalances((prev) => {
      const next = { ...prev };
      for (const id of BUILDING_IDS) {
        const key = String(id);
        if (currentRole === "building_head" && assignedBuildingId !== id) continue;
        next[key] = String(numeric[key]);
      }
      return next;
    });
    onToast("تم حفظ المبالغ الافتتاحية");
  };

  const handleSaveExemption = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEditSettings || !onUpdateApartmentStatus) return;
    onUpdateApartmentStatus(exemptBuildingId, exemptAptNumber, {
      status: exemptStatus,
      exemptReason: exemptStatus === "exempt" ? exemptReason.trim() : "",
    });
    onToast(`تم حفظ حالة الشقة ${exemptAptNumber} في عمارة ${exemptBuildingId}`);
  };

  return (
    <div className="space-y-5">
      {/* Install App Card */}
      <div className="bg-white border border-[#dde2e8] rounded-xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-2.5 text-xs">
          <Smartphone className="w-4 h-4 text-[#0f2942] mt-0.5 shrink-0" />
          <div>
            <div className="font-bold text-[#0f2942]">تثبيت التطبيق على الهاتف</div>
            <div className="text-[#64748b]">
              أضف أيقونة الصندوق إلى الشاشة الرئيسية للوصول السريع لرؤساء العمارات
            </div>
          </div>
        </div>
        <PWAInstallButton t={t} variant="light" showFallbackGuide />
      </div>

      {/* General Settings */}
      <form
        onSubmit={handleSaveGeneral}
        className="bg-white border border-[#dde2e8] rounded-xl p-4 sm:p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
          <div>
            <h1 className="text-lg font-bold text-[#0f2942]">{t.nav.settings}</h1>
            <p className="text-xs text-[#64748b]">الإعدادات العامة للصندوق والفترة المحاسبية</p>
          </div>
          <div className="inline-flex rounded-lg bg-[#f2f3f5] p-0.5 text-xs">
            {(["ar", "fr", "en"] as Lang[]).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => onChangeLang(code)}
                className={`px-2.5 py-1 rounded-md font-semibold ${
                  lang === code ? "bg-white text-[#0f2942] shadow-sm" : "text-[#4b5563]"
                }`}
              >
                {code.toUpperCase()}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div>
            <label className="block font-semibold mb-1">اسم الصندوق</label>
            <input
              type="text"
              value={fundName}
              disabled={!canEditSettings}
              onChange={(e) => setFundName(e.target.value)}
              className="w-full h-9 px-3 rounded-lg border border-slate-300 disabled:bg-slate-50"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">المساهمة الشهرية (دج)</label>
            <input
              type="number"
              value={monthlyFee}
              disabled={!canEditSettings}
              onChange={(e) => setMonthlyFee(e.target.value)}
              className="w-full h-9 px-3 rounded-lg border border-slate-300 disabled:bg-slate-50"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">شهر البداية</label>
            <input
              type="month"
              value={startMonth}
              disabled={!canEditSettings}
              onChange={(e) => setStartMonth(e.target.value)}
              className="w-full h-9 px-3 rounded-lg border border-slate-300 disabled:bg-slate-50"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">الشهر النشط</label>
            <input
              type="month"
              value={activeMonth}
              disabled={!canEditSettings}
              onChange={(e) => setActiveMonth(e.target.value)}
              className="w-full h-9 px-3 rounded-lg border border-slate-300 disabled:bg-slate-50"
            />
          </div>
        </div>

        <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
          <input
            type="checkbox"
            checked={autoOpenReceiptModal}
            disabled={!canEditSettings}
            onChange={(e) => setAutoOpenReceiptModal(e.target.checked)}
          />
          <span>فتح نافذة الوصل تلقائياً بعد تسجيل الدفعة</span>
        </label>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={!canEditSettings}
            className="h-9 px-4 rounded-lg bg-[#0f2942] text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            <span>حفظ الإعدادات</span>
          </button>
        </div>
      </form>

      {/* Opening Balances */}
      <form
        onSubmit={handleSaveBalances}
        className="bg-white border border-[#dde2e8] rounded-xl p-4 sm:p-5 space-y-4"
      >
        <div>
          <h2 className="text-sm font-bold text-[#0f2942]">المبالغ الافتتاحية للعمارات</h2>
          <p className="text-xs text-[#64748b]">الرصيد الافتتاحي لكل عمارة بالدينار الجزائري</p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
          {BUILDING_IDS.map((id) => {
            const locked = currentRole === "building_head" && assignedBuildingId !== id;
            const key = String(id);
            return (
              <div key={id}>
                <label className="block font-semibold mb-1">عمارة {id}</label>
                <input
                  type="number"
                  disabled={locked}
                  value={openingBalances[key] ?? "0"}
                  onChange={(e) => {
                    dirtyBalancesRef.current.add(key);
                    const val = e.target.value;
                    setOpeningBalances((prev) => ({
                      ...prev,
                      [key]: val,
                    }));
                  }}
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-300 disabled:bg-slate-50"
                />
              </div>
            );
          })}
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={!canEditSettings}
            className="h-9 px-4 rounded-lg bg-[#0f2942] text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            <span>حفظ المبالغ الافتتاحية</span>
          </button>
        </div>
      </form>

      {/* Exemptions & Vacancies */}
      <form
        onSubmit={handleSaveExemption}
        className="bg-white border border-[#dde2e8] rounded-xl p-4 sm:p-5 space-y-4"
      >
        <div>
          <h2 className="text-sm font-bold text-[#0f2942]">الإعفاءات المؤقتة والشغور</h2>
          <p className="text-xs text-[#64748b]">
            تحديد حالة الإعفاء المؤقت أو الشغور وسبب الإعفاء حسب الشقة
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div>
            <label className="block font-semibold mb-1">العمارة</label>
            <select
              value={exemptBuildingId}
              disabled={currentRole === "building_head"}
              onChange={(e) => {
                const bId = Number(e.target.value) as BuildingId;
                setExemptBuildingId(bId);
                const first = db.buildings[bId]?.apartments?.[0];
                if (first) {
                  setExemptAptNumber(first.number);
                  setExemptStatus(first.status ?? "active");
                  setExemptReason(first.exemptReason ?? "");
                }
              }}
              className="w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white disabled:bg-slate-50"
            >
              {BUILDING_IDS.map((id) => (
                <option key={id} value={id}>
                  عمارة {id}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-semibold mb-1">الشقة</label>
            <select
              value={exemptAptNumber}
              onChange={(e) => {
                const num = Number(e.target.value);
                setExemptAptNumber(num);
                const apt = db.buildings[exemptBuildingId]?.apartments.find(
                  (a) => a.number === num
                );
                setExemptStatus(apt?.status ?? "active");
                setExemptReason(apt?.exemptReason ?? "");
              }}
              className="w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white"
            >
              {(db.buildings[exemptBuildingId]?.apartments || []).map((a) => (
                <option key={a.number} value={a.number}>
                  الشقة {a.number} {a.residentName ? `(${a.residentName})` : ""}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-semibold mb-1">الحالة</label>
            <select
              value={exemptStatus}
              onChange={(e) =>
                setExemptStatus(e.target.value as "active" | "exempt" | "vacant")
              }
              className="w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white"
            >
              <option value="active">منتظم / نشط</option>
              <option value="exempt">إعفاء مؤقت</option>
              <option value="vacant">شغور مؤقت</option>
            </select>
          </div>
        </div>

        {exemptStatus === "exempt" && (
          <div className="text-xs">
            <label className="block font-semibold mb-1">سبب الإعفاء</label>
            <input
              type="text"
              value={exemptReason}
              onChange={(e) => setExemptReason(e.target.value)}
              placeholder="مثال: ظروف اجتماعية أو صحية مبرّرة"
              className="w-full h-9 px-3 rounded-lg border border-slate-300"
            />
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={!canEditSettings || !onUpdateApartmentStatus}
            className="h-9 px-4 rounded-lg bg-[#0f2942] text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            <span>حفظ الإعفاء</span>
          </button>
        </div>
      </form>

      {/* Cloud Sync */}
      <div className="bg-white border border-[#dde2e8] rounded-xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs">
          <div className="font-bold text-[#0f2942]">المزامنة السحابية</div>
          <div className="text-[#64748b]">العمليات المعلقة في الطابور: {queueCount}</div>
        </div>
        <button
          type="button"
          disabled={!canSync}
          onClick={() => onSyncBackup()}
          className="h-9 px-4 rounded-lg bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
        >
          <CloudUpload className="w-3.5 h-3.5" />
          <span>مزامنة الآن</span>
        </button>
      </div>
    </div>
  );
};
