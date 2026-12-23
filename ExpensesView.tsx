import React, { useMemo, useState } from "react";
import { Ban, Plus, Wallet } from "lucide-react";
import { Dictionary } from "../i18n";
import { getBuildingDisplayName } from "../store/useAppStore";
import { BuildingData, BuildingId, ExpenseRecord, Lang } from "../types";
import { formatCurrency, formatMonthLabel } from "../utils/months";

interface ExpensesViewProps {
  t: Dictionary;
  lang: Lang;
  building: BuildingData;
  activeMonth: string;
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

export const ExpensesView: React.FC<ExpensesViewProps> = ({
  t,
  lang,
  building,
  activeMonth,
  onAddExpense,
  onCancelExpense,
  onToast,
}) => {
  const [showForm, setShowForm] = useState(false);
  const [date, setDate] = useState(`${activeMonth}-01`);
  const [category, setCategory] = useState<ExpenseRecord["category"]>("electricity");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [beneficiary, setBeneficiary] = useState("");

  React.useEffect(() => {
    setDate(`${activeMonth}-01`);
  }, [activeMonth]);

  const monthExpenses = useMemo(
    () => building.expenses.filter((e) => e.month === activeMonth),
    [building.expenses, activeMonth]
  );

  const activeTotal = useMemo(
    () => monthExpenses.filter((e) => e.status === "active").reduce((s, e) => s + e.amount, 0),
    [monthExpenses]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(amount);
    if (!description.trim() || !Number.isFinite(num) || num <= 0) return;
    onAddExpense({
      buildingId: building.id,
      month: date.slice(0, 7) || activeMonth,
      date,
      category,
      description,
      amount: num,
      beneficiary,
    });
    setDescription("");
    setAmount("");
    setBeneficiary("");
    setShowForm(false);
    onToast(t.settings.savedToast);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#123a63]">{t.expenses.title}</h1>
          <p className="text-xs text-[#5c6877] mt-1">
            {getBuildingDisplayName(building.id, lang)} · {formatMonthLabel(activeMonth, lang)} ·{" "}
            <span className="font-mono tabular-nums font-semibold text-[#b91c1c]">
              {formatCurrency(activeTotal, lang)}
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="h-10 px-4 rounded-lg bg-[#123a63] hover:bg-[#0c2845] text-white text-xs font-semibold inline-flex items-center gap-1.5 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>{t.expenses.addExpense}</span>
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-white border border-[#dde2e8] rounded-xl p-5 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#374151] mb-1">
                {t.expenses.dateLabel}
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
                className="w-full h-10 px-3 rounded-lg border border-[#d1d7df] font-mono text-sm focus:outline-none focus:border-[#123a63]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#374151] mb-1">
                {t.expenses.categoryLabel}
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ExpenseRecord["category"])}
                className="w-full h-10 px-3 rounded-lg border border-[#d1d7df] bg-white text-sm focus:outline-none focus:border-[#123a63]"
              >
                {Object.entries(t.expenses.categories).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#374151] mb-1">
                {t.expenses.amountLabel}
              </label>
              <input
                type="number"
                min="1"
                step="10"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-[#d1d7df] font-mono tabular-nums text-sm focus:outline-none focus:border-[#123a63]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#374151] mb-1">
                {t.expenses.beneficiaryLabel}
              </label>
              <input
                type="text"
                value={beneficiary}
                onChange={(e) => setBeneficiary(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-[#d1d7df] text-sm focus:outline-none focus:border-[#123a63]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#374151] mb-1">
              {t.expenses.descriptionLabel}
            </label>
            <input
              type="text"
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-[#d1d7df] text-sm focus:outline-none focus:border-[#123a63]"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 rounded-lg border border-[#d1d7df] text-xs font-semibold text-[#374151]"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#123a63] hover:bg-[#0c2845] text-white text-xs font-semibold"
            >
              {t.expenses.saveExpense}
            </button>
          </div>
        </form>
      )}

      <div className="bg-white border border-[#dde2e8] rounded-xl overflow-hidden">
        {monthExpenses.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Wallet className="w-9 h-9 text-[#9ca3af] mx-auto" />
            <div className="text-sm font-bold text-[#111827]">{t.expenses.emptyTitle}</div>
            <p className="text-xs text-[#5c6877] max-w-md mx-auto">{t.expenses.emptySubtitle}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse min-w-[680px]">
              <thead>
                <tr className="bg-[#f8fafc] border-b border-[#eaedf2] text-xs font-semibold text-[#4b5563]">
                  <th className="py-3 px-4 text-start">{t.expenses.dateLabel}</th>
                  <th className="py-3 px-4 text-start">{t.expenses.categoryLabel}</th>
                  <th className="py-3 px-4 text-start">{t.expenses.descriptionLabel}</th>
                  <th className="py-3 px-4 text-start">{t.expenses.beneficiaryLabel}</th>
                  <th className="py-3 px-4 text-end">{t.expenses.amountLabel}</th>
                  <th className="py-3 px-4 text-end">{t.common.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eef1f5]">
                {monthExpenses.map((e) => (
                  <tr
                    key={e.id}
                    className={e.status === "cancelled" ? "bg-[#fef2f2]/40 text-[#6b7280]" : "hover:bg-[#f8fafc]"}
                  >
                    <td className="py-3 px-4 font-mono tabular-nums text-xs">{e.date}</td>
                    <td className="py-3 px-4 text-xs font-medium">{t.expenses.categories[e.category]}</td>
                    <td className="py-3 px-4 font-medium text-[#111827]">{e.description}</td>
                    <td className="py-3 px-4 text-xs text-[#5c6877]">{e.beneficiary || "—"}</td>
                    <td
                      className={`py-3 px-4 text-end font-mono tabular-nums font-bold ${
                        e.status === "cancelled" ? "line-through text-[#9ca3af]" : "text-[#b91c1c]"
                      }`}
                    >
                      {formatCurrency(e.amount, lang)}
                    </td>
                    <td className="py-3 px-4 text-end">
                      {e.status === "active" ? (
                        <button
                          type="button"
                          onClick={() => onCancelExpense(building.id, e.id)}
                          title={t.expenses.cancelExpense}
                          className="p-1.5 rounded-lg border border-[#fecaca] text-[#b91c1c] hover:bg-[#fef2f2]"
                        >
                          <Ban className="w-3.5 h-3.5" />
                        </button>
                      ) : (
                        <span className="text-xs font-semibold text-[#b91c1c]">
                          {t.receipts.statusCancelled}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}

                <tr className="bg-[#edf2f7] font-bold text-[#123a63]">
                  <td colSpan={4} className="py-3 px-4">
                    {t.expenses.totalLabel}
                  </td>
                  <td className="py-3 px-4 text-end font-mono tabular-nums text-[#b91c1c]">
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
