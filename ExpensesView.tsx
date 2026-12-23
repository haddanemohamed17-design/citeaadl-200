import React, { useMemo, useState } from "react";
import { Ban, Plus, Wallet } from "lucide-react";
import { Dictionary } from "./i18n";
import { getBuildingDisplayName } from "./useAppStore";
import { BuildingData, BuildingId, ExpenseRecord, Lang } from "./types";
import { formatCurrency, formatMonthLabel } from "./months";

interface ExpensesViewProps {
  t: Dictionary;
  lang: Lang;
  building: BuildingData;
  activeMonth: string;
  canEdit?: boolean;
  onAddExpense: (params: {
    buildingId: BuildingId;
    month: string;
    date: string;
    category: ExpenseRecord["category"];
    description: string;
    amount: number;
    beneficiary: string;
  }) => void;
  onCancelExpense: (buildingId: BuildingId, expenseId: string) => void;
  onToast: (msg: string) => void;
}

const normalizeDigits = (value: string): string =>
  value
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 1632))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 1776))
    .replace(/[^\d]/g, "");

export const ExpensesView: React.FC<ExpensesViewProps> = ({
  t,
  lang,
  building,
  activeMonth,
  canEdit = true,
  onAddExpense,
  onCancelExpense,
  onToast,
}) => {
  const [showForm, setShowForm] = useState(false);
  const [date, setDate] = useState(`${activeMonth}-01`);
  const [category, setCategory] = useState<ExpenseRecord["category"]>(
    "electricity" as ExpenseRecord["category"]
  );
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [beneficiary, setBeneficiary] = useState("");

  React.useEffect(() => {
    setDate(`${activeMonth}-01`);
  }, [activeMonth]);

  const monthExpenses = useMemo(() => {
    const list = Array.isArray(building?.expenses) ? building.expenses : [];
    return list.filter((e) => e.month === activeMonth);
  }, [building?.expenses, activeMonth]);

  const activeTotal = useMemo(() => {
    return monthExpenses
      .filter((e) => e.status === "active")
      .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  }, [monthExpenses]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) {
      onToast(t.common?.readOnly || "صلاحية القراءة فقط");
      return;
    }

    const normalizedAmount = normalizeDigits(amount);
    const num = Number(normalizedAmount);

    if (!description.trim()) {
      onToast("يرجى إدخال البيان أو الوصف");
      return;
    }

    if (!Number.isFinite(num) || num <= 0) {
      onToast("يرجى إدخال مبلغ صحيح أكبر من 0");
      return;
    }

    onAddExpense({
      buildingId: building.id,
      month: date.slice(0, 7) || activeMonth,
      date,
      category,
      description: description.trim(),
      amount: num,
      beneficiary: beneficiary.trim(),
    });

    setDescription("");
    setAmount("");
    setBeneficiary("");
    setShowForm(false);
    onToast(t.settings.savedToast);
  };

  const categoryEntries = useMemo(() => {
    const raw = (t.expenses as Record<string, unknown>) || {};
    const categories = (raw.categories || raw.category || {}) as Record<string, string>;
    return Object.entries(categories);
  }, [t.expenses]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0f172a]">
            {t.expenses.title} · {formatMonthLabel(activeMonth, lang)}
          </h1>
          <p className="text-xs text-[#5c6877]">
            {getBuildingDisplayName(building.id, lang)} —{" "}
            <span className="font-mono tabular-nums">
              {formatCurrency(activeTotal, lang)}
            </span>
          </p>
        </div>

        {canEdit && (
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="h-10 px-4 rounded-lg bg-[#1e3a5f] text-white text-sm font-medium inline-flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            <span>{t.expenses.addExpense}</span>
          </button>
        )}
      </div>

      {canEdit && showForm && (
        <form
          onSubmit={handleSubmit}
          noValidate
          className="bg-white border border-[#e2e8f0] rounded-xl p-4 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">
                {t.expenses.dateLabel}
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
                className="w-full h-10 px-3 rounded-lg border border-[#cbd5e1] text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">
                {t.expenses.categoryLabel}
              </label>
              <select
                value={category}
                onChange={(e) =>
                  setCategory(e.target.value as ExpenseRecord["category"])
                }
                className="w-full h-10 px-3 rounded-lg border border-[#cbd5e1] text-sm bg-white"
              >
                {categoryEntries.length > 0 ? (
                  categoryEntries.map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))
                ) : (
                  <>
                    <option value="electricity">كهرباء</option>
                    <option value="maintenance">صيانة</option>
                    <option value="supplies">مستلزمات ومقتنيات</option>
                  </>
                )}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">
                {t.expenses.amountLabel}
              </label>
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9٠-٩]*"
                dir="ltr"
                value={amount}
                onChange={(e) => setAmount(normalizeDigits(e.target.value))}
                placeholder="2000"
                className="w-full h-10 px-3 rounded-lg border border-[#cbd5e1] text-sm font-mono tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">
                {t.expenses.beneficiaryLabel}
              </label>
              <input
                type="text"
                value={beneficiary}
                onChange={(e) => setBeneficiary(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-[#cbd5e1] text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#334155] mb-1">
              {t.expenses.descriptionLabel}
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-[#cbd5e1] text-sm"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 rounded-lg border border-[#cbd5e1] text-sm"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#1e3a5f] text-white text-sm font-bold"
            >
              {t.expenses.saveExpense}
            </button>
          </div>
        </form>
      )}

      <div className="bg-white border border-[#e2e8f0] rounded-xl overflow-hidden">
        {monthExpenses.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Wallet className="w-9 h-9 mx-auto text-[#5c6877]" />
            <div className="text-sm font-bold text-[#0f172a]">
              {t.expenses.emptyTitle || "لا توجد مصاريف مسجلة"}
            </div>
            <p className="text-xs text-[#5c6877]">
              {t.expenses.emptySubtitle || "يمكنك إضافة فاتورة كهرباء أو صيانة أو مقتنيات."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-[#f8fafc] border-b border-[#e2e8f0] text-right">
                  <th className="py-3 px-4">{t.expenses.dateLabel}</th>
                  <th className="py-3 px-4">{t.expenses.categoryLabel}</th>
                  <th className="py-3 px-4">{t.expenses.descriptionLabel}</th>
                  <th className="py-3 px-4">{t.expenses.beneficiaryLabel}</th>
                  <th className="py-3 px-4">{t.expenses.amountLabel}</th>
                  <th className="py-3 px-4">{t.common.actions || "إجراء"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e2e8f0]">
                {monthExpenses.map((expense) => {
                  const isCancelled = expense.status === "cancelled";
                  return (
                    <tr
                      key={expense.id}
                      className={isCancelled ? "bg-[#fff5f5] opacity-70" : ""}
                    >
                      <td className="py-3 px-4 font-mono text-xs">{expense.date}</td>
                      <td className="py-3 px-4">{expense.category}</td>
                      <td className="py-3 px-4">{expense.description}</td>
                      <td className="py-3 px-4">{expense.beneficiary || "-"}</td>
                      <td
                        className={`py-3 px-4 font-mono tabular-nums ${
                          isCancelled ? "line-through text-[#991b1b]" : "font-semibold"
                        }`}
                      >
                        {formatCurrency(expense.amount, lang)}
                      </td>
                      <td className="py-3 px-4">
                        {canEdit && expense.status === "active" ? (
                          <button
                            type="button"
                            onClick={() => onCancelExpense(building.id, expense.id)}
                            title={t.expenses.cancelExpense}
                            className="p-1.5 rounded-lg text-[#b91c1c] hover:bg-[#fee2e2]"
                          >
                            <Ban className="w-3.5 h-3.5" />
                          </button>
                        ) : (
                          <span className="text-xs text-[#64748b]">
                            {isCancelled
                              ? t.expenses.cancelledLabel || "ملغى"
                              : t.expenses.activeLabel || "نشط"}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
                <tr className="bg-[#edf2f7] font-bold">
                  <td colSpan={4} className="py-3 px-4">
                    {t.expenses.totalLabel}
                  </td>
                  <td className="py-3 px-4 font-mono tabular-nums">
                    {formatCurrency(activeTotal, lang)}
                  </td>
                  <td />
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
