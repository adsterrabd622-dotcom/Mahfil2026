import React from 'react';
import { Search, Trash2, Receipt, X } from 'lucide-react';
import { ExpenseEntry, PRESET_EXPENSE_CATEGORIES } from '../types';
import { formatTaka } from '../utils/format';

interface ExpenseListProps {
  expenses: ExpenseEntry[];
  isLoading: boolean;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  selectedCategory: string;
  onCategoryFilterChange: (c: string) => void;
  onDeleteExpense: (entry: ExpenseEntry) => void;
}

export const ExpenseList: React.FC<ExpenseListProps> = ({
  expenses,
  isLoading,
  searchQuery,
  onSearchChange,
  selectedCategory,
  onCategoryFilterChange,
  onDeleteExpense,
}) => {
  const allCategories = Array.from(
    new Set([
      ...PRESET_EXPENSE_CATEGORIES,
      ...expenses.map((e) => e.category).filter(Boolean),
    ])
  );

  const query = searchQuery.trim().toLowerCase();
  const filteredExpenses = expenses.filter((item) => {
    if (selectedCategory && item.category !== selectedCategory) return false;
    if (query) {
      const haystack = `${item.title} ${item.category} ${item.spender} ${item.note} ${item.id}`.toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    return true;
  });

  const totalExpenseAmount = filteredExpenses.reduce((sum, e) => sum + e.amount, 0);
  const hasFilters = Boolean(searchQuery || selectedCategory);

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_8px_28px_-10px_rgba(225,29,72,0.08)] overflow-hidden">
      {/* Filter Toolbar */}
      <div className="p-4 sm:p-5 border-b border-slate-200/80 space-y-3">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-slate-900">খরচের তালিকা</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            <span>{filteredExpenses.length} টি খরচ</span>
            <span className="mx-1.5" aria-hidden="true">·</span>
            <span className="font-num font-semibold text-rose-600">
              মোট ব্যয় {formatTaka(totalExpenseAmount)}
            </span>
          </p>
        </div>

        {/* Mobile Horizontal Quick Category Filter */}
        <div
          className="md:hidden flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5"
          role="group"
          aria-label="দ্রুত ক্যাটাগরি ফিল্টার"
        >
          <button
            type="button"
            onClick={() => onCategoryFilterChange('')}
            className={`min-h-[36px] px-3 py-1 rounded-xl text-xs font-semibold border whitespace-nowrap shrink-0 transition-all active:scale-95 cursor-pointer ${
              selectedCategory === ''
                ? 'bg-expense-gradient border-transparent text-white shadow-xs'
                : 'bg-slate-50 border-slate-200 text-slate-700'
            }`}
          >
            সকল ক্যাটাগরি
          </button>
          {allCategories.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => onCategoryFilterChange(active ? '' : cat)}
                className={`min-h-[36px] px-3 py-1 rounded-xl text-xs font-semibold border whitespace-nowrap shrink-0 transition-all active:scale-95 cursor-pointer ${
                  active
                    ? 'bg-expense-gradient border-transparent text-white shadow-xs'
                    : 'bg-slate-50 border-slate-200 text-slate-700'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          {/* Search Input */}
          <div className="sm:col-span-7 relative">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="খাত, ক্যাটাগরি বা প্রদানকারী খুঁজুন..."
              className="w-full min-h-[44px] pl-9 pr-3 py-2 text-base sm:text-sm rounded-xl border border-slate-200 bg-slate-50/70 text-slate-900 placeholder:text-slate-400 placeholder:text-sm focus:outline-none focus:bg-white focus:border-rose-600 focus:ring-2 focus:ring-rose-600/15"
            />
          </div>

          {/* Category Select */}
          <div className="hidden md:block sm:col-span-5">
            <select
              aria-label="ক্যাটাগরি অনুযায়ী ফিল্টার"
              value={selectedCategory}
              onChange={(e) => onCategoryFilterChange(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-sm rounded-xl border border-slate-200 bg-white text-slate-800 focus:outline-none focus:border-rose-600 focus:ring-2 focus:ring-rose-600/15"
            >
              <option value="">সকল ক্যাটাগরি</option>
              {allCategories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        {hasFilters && (
          <div className="flex items-center justify-end">
            <button
              type="button"
              onClick={() => {
                onSearchChange('');
                onCategoryFilterChange('');
              }}
              className="min-h-[36px] px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-50 rounded-lg inline-flex items-center gap-1 transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
              <span>ফিল্টার মুছুন</span>
            </button>
          </div>
        )}
      </div>

      {/* Loading Skeleton */}
      {isLoading && expenses.length === 0 ? (
        <div className="divide-y divide-slate-100 p-4 sm:p-5 space-y-4">
          {[1, 2, 3].map((item) => (
            <div key={item} className="pt-3 first:pt-0 animate-pulse flex justify-between gap-4">
              <div className="space-y-2 flex-1">
                <div className="h-4 bg-slate-200 rounded w-1/3" />
                <div className="h-3 bg-slate-100 rounded w-2/3" />
              </div>
              <div className="h-5 bg-slate-200 rounded w-20" />
            </div>
          ))}
        </div>
      ) : filteredExpenses.length === 0 ? (
        <div className="px-6 py-12 text-center animate-panel-fade">
          <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-500 flex items-center justify-center mx-auto">
            <Receipt className="w-6 h-6" aria-hidden="true" />
          </div>
          <h3 className="mt-4 text-base font-bold text-slate-900">
            {hasFilters ? 'এই ফিল্টারে কোনো খরচ পাওয়া যায়নি' : 'এখনো কোনো খরচ এন্ট্রি করা হয়নি'}
          </h3>
          <p className="mt-1 text-sm text-slate-500 max-w-sm mx-auto">
            {hasFilters
              ? 'ফিল্টার পরিবর্তন করে আবার চেষ্টা করুন।'
              : 'নতুন খরচ এন্ট্রি ফর্ম থেকে মাহফিলের প্যান্ডেল, সাউন্ড বা আপ্যায়নের খরচ যুক্ত করুন।'}
          </p>
        </div>
      ) : (
        <>
          {/* Mobile Card System */}
          <ul className="p-3 bg-slate-100/80 space-y-2.5 md:hidden">
            {filteredExpenses.map((entry) => (
              <li
                key={entry.localId}
                className="rounded-2xl border border-rose-200/70 bg-gradient-to-br from-rose-50/40 to-white p-3.5 shadow-[0_2px_10px_-4px_rgba(225,29,72,0.08)]"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-[16px] leading-snug font-bold text-slate-900 truncate">
                      {entry.title}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      <span className="font-semibold text-rose-600">{entry.category}</span>
                      <span className="mx-1.5 text-slate-300" aria-hidden="true">·</span>
                      <span>প্রদান: {entry.spender}</span>
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      <span>{entry.dateTime || 'তারিখ নেই'}</span>
                      {entry.note && (
                        <>
                          <span className="mx-1.5 text-slate-300" aria-hidden="true">·</span>
                          <span>{entry.note}</span>
                        </>
                      )}
                    </p>
                  </div>

                  <div className="shrink-0 text-right">
                    <span className="block font-num text-xl leading-none font-extrabold text-rose-600 whitespace-nowrap">
                      -{formatTaka(entry.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onDeleteExpense(entry)}
                      aria-label={`${entry.title} খরচ মুছুন`}
                      className="mt-2.5 min-h-[36px] px-2.5 py-1 rounded-lg border border-rose-200 bg-white text-rose-600 hover:bg-rose-50 text-xs font-semibold inline-flex items-center gap-1 transition-all cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>মুছুন</span>
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>

          {/* Desktop Table View */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                  <th className="py-3 pl-5 pr-3">খরচের খাত</th>
                  <th className="py-3 px-3">ক্যাটাগরি</th>
                  <th className="py-3 px-3">প্রদানকারী</th>
                  <th className="py-3 px-3 text-right">টাকা</th>
                  <th className="py-3 pl-3 pr-5 text-right">অ্যাকশন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredExpenses.map((entry) => (
                  <tr key={entry.localId} className="hover:bg-rose-50/35 transition-colors">
                    <td className="py-3.5 pl-5 pr-3">
                      <div className="font-bold text-slate-900">{entry.title}</div>
                      <div className="text-xs text-slate-400 mt-0.5">
                        <span>{entry.dateTime || '—'}</span>
                        {entry.note && (
                          <>
                            <span className="mx-1.5" aria-hidden="true">·</span>
                            <span>{entry.note}</span>
                          </>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-3 font-medium text-rose-600">{entry.category}</td>
                    <td className="py-3.5 px-3 text-slate-700">{entry.spender}</td>
                    <td className="py-3.5 px-3 text-right whitespace-nowrap">
                      <span className="font-num text-base font-extrabold text-rose-600">
                        -{formatTaka(entry.amount)}
                      </span>
                    </td>
                    <td className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onDeleteExpense(entry)}
                        aria-label={`${entry.title} খরচ মুছুন`}
                        className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 active:scale-[0.94] transition-all cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
};
