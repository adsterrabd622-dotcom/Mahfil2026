import React from 'react';
import {
  ChevronRight,
  MapPin,
  Users,
  Receipt,
  TrendingUp,
  Award,
  Calculator,
  Percent,
  ArrowRightLeft,
  Banknote,
  Smartphone,
  Trash2,
  FileDown,
  CalendarDays,
} from 'lucide-react';
import {
  DonationEntry,
  ExpenseEntry,
  GroupSummary,
  WalletTransfer,
} from '../types';
import {
  buildGroupSummaries,
  computeDailyCollectionSummary,
  formatTaka,
  groupPaidEntriesByDate,
} from '../utils/format';

interface SummaryBreakdownProps {
  entries: DonationEntry[];
  expenses: ExpenseEntry[];
  transfers: WalletTransfer[];
  cashBalance: number;
  bkashBalance: number;
  nagadBalance: number;
  onOpenTransfer: (fromMethod: 'bkash' | 'nagad') => void;
  onDeleteTransfer: (transfer: WalletTransfer) => void;
  onSelectVillageFilter: (village: string) => void;
  onSelectCollectorFilter: (collector: string) => void;
  onSelectExpenseCategoryFilter: (category: string) => void;
  onOpenStatement?: () => void;
  onAssignTodayToEntries?: (localIds: string[]) => Promise<void> | void;
}

interface EnrichedGroupSummary extends GroupSummary {
  paidAmount?: number;
}

function buildPaidMap(
  entries: DonationEntry[],
  groupBy: 'village' | 'collector'
): Record<string, number> {
  const map: Record<string, number> = {};
  for (const e of entries) {
    if (!e.paid) continue;
    const key =
      (groupBy === 'village' ? e.village : e.collector).trim() ||
      (groupBy === 'village' ? 'অজানা গ্রাম' : 'অজানা আদায়কারী');
    map[key] = (map[key] || 0) + e.amount + (Number(e.workAmount) || 0);
  }
  return map;
}

function buildExpenseGroupSummaries(expenses: ExpenseEntry[]): GroupSummary[] {
  const total = expenses.reduce((sum, e) => sum + e.amount, 0);
  const map: Record<string, { total: number; count: number }> = {};
  for (const e of expenses) {
    const cat = e.category.trim() || 'অন্যান্য';
    if (!map[cat]) {
      map[cat] = { total: 0, count: 0 };
    }
    map[cat].total += e.amount;
    map[cat].count += 1;
  }
  const items = Object.entries(map).map(([label, data]) => ({
    label,
    totalAmount: data.total,
    entryCount: data.count,
    percentage: total > 0 ? Math.round((data.total / total) * 100) : 0,
  }));
  items.sort((a, b) => b.totalAmount - a.totalAmount);
  return items;
}

const BreakdownCard: React.FC<{
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  iconWrapClass?: string;
  barGradientClass?: string;
  items: EnrichedGroupSummary[];
  onRowClick: (label: string) => void;
}> = ({
  title,
  subtitle,
  icon,
  iconWrapClass = 'bg-blue-50 text-blue-700',
  barGradientClass = 'bg-gradient-to-r from-blue-600 to-sky-500',
  items,
  onRowClick,
}) => {
  return (
    <section className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_6px_22px_-8px_rgba(30,58,138,0.08)] p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3 pb-3.5 border-b border-slate-100">
        <div className="flex items-start gap-2.5 min-w-0">
          <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${iconWrapClass}`}>
            {icon}
          </div>
          <div className="min-w-0">
            <h3 className="text-base font-bold text-slate-900">{title}</h3>
            <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
          </div>
        </div>
        <span className="text-xs font-semibold text-slate-500 whitespace-nowrap pt-1">
          {items.length} টি খাত
        </span>
      </div>

      {items.length === 0 ? (
        <p className="py-8 text-sm text-slate-500 text-center">
          হিসাব দেখার জন্য এখনো কোনো এন্ট্রি যুক্ত করা হয়নি।
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-2.5 pt-3.5">
          {items.map((item, idx) => (
            <button
              key={item.label}
              type="button"
              onClick={() => onRowClick(item.label)}
              className="w-full p-3.5 rounded-xl border border-slate-200/70 bg-slate-50/60 hover:bg-white hover:border-blue-200 hover:shadow-xs text-left group active:scale-[0.99] transition-all cursor-pointer"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="font-num text-xs font-bold text-slate-400 w-5 shrink-0">
                      {idx + 1}.
                    </span>
                    <span className="text-sm font-bold text-slate-900 truncate">
                      {item.label}
                    </span>
                    <ChevronRight
                      className="w-3.5 h-3.5 text-slate-400 group-hover:text-blue-700 group-hover:translate-x-0.5 transition-all shrink-0"
                      aria-hidden="true"
                    />
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5 pl-6">
                    <span>{item.entryCount} টি এন্ট্রি</span>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span className="font-num font-semibold text-slate-700">{item.percentage}%</span>
                    {typeof item.paidAmount === 'number' && item.paidAmount > 0 && (
                      <>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span className="text-rose-600 font-semibold">
                          জমা <span className="font-num">{formatTaka(item.paidAmount)}</span>
                        </span>
                      </>
                    )}
                  </p>
                </div>
                <span className="font-num text-base font-extrabold text-slate-900 whitespace-nowrap shrink-0">
                  {formatTaka(item.totalAmount)}
                </span>
              </div>

              <div className="mt-2.5 pl-6">
                <div className="h-2 w-full rounded-full bg-slate-200/75 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${barGradientClass}`}
                    style={{ width: `${Math.max(4, item.percentage)}%` }}
                  />
                </div>
              </div>
            </button>
          ))}
        </div>
      )}
    </section>
  );
};

export const SummaryBreakdown: React.FC<SummaryBreakdownProps> = ({
  entries,
  expenses,
  transfers,
  cashBalance,
  bkashBalance,
  nagadBalance,
  onOpenTransfer,
  onDeleteTransfer,
  onSelectVillageFilter,
  onSelectCollectorFilter,
  onSelectExpenseCategoryFilter,
  onOpenStatement,
  onAssignTodayToEntries,
}) => {
  const villagePaidMap = buildPaidMap(entries, 'village');
  const collectorPaidMap = buildPaidMap(entries, 'collector');

  const villageSummaries: EnrichedGroupSummary[] = buildGroupSummaries(entries, 'village').map(
    (item) => ({
      ...item,
      paidAmount: villagePaidMap[item.label] || 0,
    })
  );
  const collectorSummaries: EnrichedGroupSummary[] = buildGroupSummaries(entries, 'collector').map(
    (item) => ({
      ...item,
      paidAmount: collectorPaidMap[item.label] || 0,
    })
  );
  const expenseSummaries: EnrichedGroupSummary[] = buildExpenseGroupSummaries(expenses);

  const mahfilTotal = entries.reduce((sum, e) => sum + e.amount, 0);
  const mahfilPaidTotal = entries.reduce((sum, e) => (e.paid ? sum + e.amount : sum), 0);
  const workTotal = entries.reduce((sum, e) => sum + (Number(e.workAmount) || 0), 0);
  const workPaidTotal = entries.reduce(
    (sum, e) => (e.paid ? sum + (Number(e.workAmount) || 0) : sum),
    0
  );
  const totalCollection = mahfilTotal + workTotal;
  const paidCount = entries.filter((e) => e.paid).length;
  const unpaidCount = entries.length - paidCount;
  const paidAmount = mahfilPaidTotal + workPaidTotal;
  const unpaidAmount = totalCollection - paidAmount;
  const totalExpense = expenses.reduce((sum, e) => sum + e.amount, 0);
  const netFundBalance = paidAmount - totalExpense;

  const collectionRate =
    totalCollection > 0 ? Math.min(100, Math.round((paidAmount / totalCollection) * 100)) : 0;
  const expenseRatio =
    paidAmount > 0
      ? Math.min(100, Math.round((totalExpense / paidAmount) * 100))
      : totalExpense > 0
      ? 100
      : 0;
  const avgDonation = entries.length > 0 ? Math.round(totalCollection / entries.length) : 0;

  const topVillage = villageSummaries[0] || null;
  const topCollector = collectorSummaries[0] || null;
  const paidOnlyEntries = entries.filter((e) => e.paid);
  const dailyGroups = groupPaidEntriesByDate(paidOnlyEntries);
  const dailySummary = computeDailyCollectionSummary(entries);

  return (
    <div className="grid grid-cols-1 gap-4">
      {/* Comprehensive Total Financial Analysis Hero Card */}
      <section className="bg-brand-gradient text-white rounded-2xl p-4 sm:p-6 shadow-[0_14px_34px_-12px_rgba(30,58,138,0.5)] space-y-4">
        <div className="space-y-1.5">
          <div className="flex items-start justify-between gap-2.5">
            <div className="min-w-0">
              <div className="inline-flex items-center gap-1.5 text-[11.5px] sm:text-xs font-semibold text-sky-300">
                <TrendingUp className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">নেট ব্যালেন্স (মোট আদায় − খরচ)</span>
              </div>
              <p
                className={`mt-1 font-num text-3xl sm:text-4xl font-extrabold tracking-tight leading-none ${
                  netFundBalance >= 0 ? 'text-white' : 'text-rose-300'
                }`}
              >
                {formatTaka(netFundBalance)}
              </p>
            </div>

            {onOpenStatement && (
              <button
                type="button"
                onClick={onOpenStatement}
                className="min-h-[36px] px-3 py-1.5 rounded-xl bg-white text-blue-900 hover:bg-sky-50 active:scale-[0.98] text-[11.5px] sm:text-xs font-bold inline-flex items-center gap-1.5 shadow-sm transition-all cursor-pointer shrink-0 whitespace-nowrap"
              >
                <FileDown className="w-3.5 h-3.5 text-blue-700 shrink-0" aria-hidden="true" />
                <span>স্টেটমেন্ট</span>
              </button>
            )}
          </div>

          <p className="text-[11.5px] sm:text-xs text-blue-100/85">
            মোট আদায় ({formatTaka(paidAmount)}) থেকে খরচ ({formatTaka(totalExpense)}) বাদ দিয়ে অবশিষ্ট
          </p>
        </div>

        {/* 6-Metric Financial Breakdown Grid: Today, Total, Mahfil, Work, Expense, Unpaid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          <div className="rounded-xl bg-emerald-400/15 border border-emerald-300/25 p-3">
            <p className="text-[11px] text-emerald-100/90 font-medium">আজকের টাকা</p>
            <p className="font-num text-base sm:text-lg font-extrabold text-emerald-300 mt-0.5 truncate">
              {formatTaka(dailySummary.todayTotal)}
            </p>
            <p className="text-[10.5px] text-emerald-100/80 mt-0.5 truncate">
              {dailySummary.todayCount} জন আজকে দিয়েছেন
            </p>
          </div>

          <div className="rounded-xl bg-white/10 border border-white/12 p-3">
            <p className="text-[11px] text-blue-100/85 font-medium">মোট টাকা (চাঁদা+কাজ)</p>
            <p className="font-num text-base sm:text-lg font-extrabold text-amber-300 mt-0.5 truncate">
              {formatTaka(totalCollection)}
            </p>
            <p className="text-[10.5px] text-blue-100/80 mt-0.5 truncate">
              {paidCount}/{entries.length} জন · {collectionRate}% আদায়
            </p>
          </div>

          <div className="rounded-xl bg-white/10 border border-white/12 p-3">
            <p className="text-[11px] text-blue-100/85 font-medium">মাহফিলের টাকা</p>
            <p className="font-num text-base sm:text-lg font-extrabold text-white mt-0.5 truncate">
              {formatTaka(mahfilTotal)}
            </p>
            <p className="text-[10.5px] text-sky-200/90 mt-0.5 truncate">
              আদায় <span className="font-num font-bold">{formatTaka(mahfilPaidTotal)}</span>
            </p>
          </div>

          <div className="rounded-xl bg-white/10 border border-white/12 p-3">
            <p className="text-[11px] text-blue-100/85 font-medium">কাজের টাকা</p>
            <p className="font-num text-base sm:text-lg font-extrabold text-sky-300 mt-0.5 truncate">
              {formatTaka(workTotal)}
            </p>
            <p className="text-[10.5px] text-sky-200/90 mt-0.5 truncate">
              আদায় <span className="font-num font-bold">{formatTaka(workPaidTotal)}</span>
            </p>
          </div>

          <div className="rounded-xl bg-white/10 border border-white/12 p-3">
            <p className="text-[11px] text-blue-100/85 font-medium">মোট খরচ</p>
            <p className="font-num text-base sm:text-lg font-extrabold text-rose-300 mt-0.5 truncate">
              {formatTaka(totalExpense)}
            </p>
            <p className="text-[10.5px] text-rose-200/90 mt-0.5 truncate">
              আদায়ের <span className="font-num font-bold">{expenseRatio}%</span> ব্যয়
            </p>
          </div>

          <div className="rounded-xl bg-white/10 border border-white/12 p-3">
            <p className="text-[11px] text-blue-100/85 font-medium">বাকি পাওনা</p>
            <p className="font-num text-base sm:text-lg font-extrabold text-amber-200 mt-0.5 truncate">
              {formatTaka(unpaidAmount)}
            </p>
            <p className="text-[10.5px] text-amber-100/85 mt-0.5 truncate">
              {unpaidCount} জন বাকি
            </p>
          </div>
        </div>

        {/* Dual Ratio Progress Bars */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <div className="space-y-1.5">
            <div className="flex justify-between text-[11px] text-blue-100/90">
              <span>চাঁদা আদায়ের অগ্রগতি</span>
              <span className="font-num font-bold">{collectionRate}%</span>
            </div>
            <div className="h-2 rounded-full bg-white/15 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-sky-300 to-cyan-300 transition-all duration-300"
                style={{ width: `${collectionRate}%` }}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-[11px] text-blue-100/90">
              <span>আদায়ের বিপরীতে খরচ</span>
              <span className="font-num font-bold">{expenseRatio}%</span>
            </div>
            <div className="h-2 rounded-full bg-white/15 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-rose-400 to-amber-300 transition-all duration-300"
                style={{ width: `${expenseRatio}%` }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Wallet Breakdown Card: Cash, bKash, Nagad & Transfer to Cash */}
      <section
        aria-label="বিকাশ, নগদ ও ক্যাশ ব্যালেন্স"
        className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_6px_22px_-8px_rgba(30,58,138,0.08)] p-4 sm:p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
              <ArrowRightLeft className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                বিকাশ, নগদ ও ক্যাশ ব্যালেন্স
              </h3>
              <p className="text-xs text-slate-500">
                বিকাশ বা নগদ থেকে ক্যাশ আউট করে হাতে ক্যাশে আনুন
              </p>
            </div>
          </div>

          {(bkashBalance > 0 || nagadBalance > 0) && (
            <button
              type="button"
              onClick={() => onOpenTransfer(bkashBalance > 0 ? 'bkash' : 'nagad')}
              className="min-h-[36px] px-3 py-1.5 rounded-xl bg-brand-gradient hover:opacity-95 active:scale-95 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs transition-all cursor-pointer shrink-0"
            >
              <ArrowRightLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>ক্যাশে ট্রান্সফার</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {/* Cash Balance */}
          <div className="rounded-xl border border-blue-200/80 bg-gradient-to-br from-blue-50/80 to-white p-3.5 flex flex-col justify-between gap-2">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-blue-900">হাতে ক্যাশ (Cash)</span>
                <Banknote className="w-4 h-4 text-blue-700 shrink-0" aria-hidden="true" />
              </div>
              <p
                className={`mt-1.5 font-num text-xl font-extrabold ${
                  cashBalance >= 0 ? 'text-slate-900' : 'text-rose-600'
                }`}
              >
                {formatTaka(cashBalance)}
              </p>
            </div>
            <p className="text-[11px] text-slate-500">
              ক্যাশ জমা + ট্রান্সফার − খরচ
            </p>
          </div>

          {/* bKash Balance */}
          <div className="rounded-xl border border-pink-200/90 bg-gradient-to-br from-pink-50/85 to-white p-3.5 flex flex-col justify-between gap-2">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#d12053]">বিকাশ (bKash)</span>
                <Smartphone className="w-4 h-4 text-[#d12053] shrink-0" aria-hidden="true" />
              </div>
              <p className="mt-1.5 font-num text-xl font-extrabold text-[#d12053]">
                {formatTaka(bkashBalance)}
              </p>
            </div>
            {bkashBalance > 0 ? (
              <button
                type="button"
                onClick={() => onOpenTransfer('bkash')}
                className="min-h-[34px] w-full px-2.5 py-1 rounded-lg bg-gradient-to-r from-[#d12053] to-[#e2136e] hover:opacity-95 active:scale-[0.98] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer"
              >
                <ArrowRightLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>ক্যাশে আনুন</span>
              </button>
            ) : (
              <p className="text-[11px] text-slate-400">বিকাশে কোনো ব্যালেন্স নেই</p>
            )}
          </div>

          {/* Nagad Balance */}
          <div className="rounded-xl border border-orange-200/90 bg-gradient-to-br from-orange-50/85 to-white p-3.5 flex flex-col justify-between gap-2">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-orange-700">নগদ (Nagad)</span>
                <Smartphone className="w-4 h-4 text-orange-600 shrink-0" aria-hidden="true" />
              </div>
              <p className="mt-1.5 font-num text-xl font-extrabold text-orange-600">
                {formatTaka(nagadBalance)}
              </p>
            </div>
            {nagadBalance > 0 ? (
              <button
                type="button"
                onClick={() => onOpenTransfer('nagad')}
                className="min-h-[34px] w-full px-2.5 py-1 rounded-lg bg-gradient-to-r from-orange-600 to-amber-500 hover:opacity-95 active:scale-[0.98] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer"
              >
                <ArrowRightLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>ক্যাশে আনুন</span>
              </button>
            ) : (
              <p className="text-[11px] text-slate-400">নগদে কোনো ব্যালেন্স নেই</p>
            )}
          </div>
        </div>

        {/* Recent Transfers History */}
        {transfers.length > 0 && (
          <div className="pt-2 border-t border-slate-100 space-y-2">
            <p className="text-xs font-bold text-slate-600">
              সাম্প্রতিক ট্রান্সফার ({transfers.length} টি)
            </p>
            <ul className="space-y-1.5 max-h-48 overflow-y-auto pr-0.5">
              {transfers.map((tr) => (
                <li
                  key={tr.localId}
                  className="flex items-center justify-between gap-2 rounded-xl bg-slate-50/90 border border-slate-200/70 px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-800 truncate">
                      <span
                        className={
                          tr.fromMethod === 'bkash' ? 'text-[#d12053]' : 'text-orange-600'
                        }
                      >
                        {tr.fromMethod === 'bkash' ? 'বিকাশ' : 'নগদ'}
                      </span>{' '}
                      → <span className="text-blue-700">ক্যাশ</span>
                      {tr.note && (
                        <span className="text-slate-500 font-normal"> · {tr.note}</span>
                      )}
                    </p>
                    <p className="text-[11px] text-slate-400">{tr.dateTime}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-num font-bold text-slate-900">
                      {formatTaka(tr.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onDeleteTransfer(tr)}
                      aria-label="ট্রান্সফার মুছুন"
                      className="min-h-[30px] min-w-[30px] flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* Analytical Insight Cards (4-Card System) */}
      <section aria-label="তাৎক্ষণিক বিশ্লেষণ" className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4">
          <div className="flex items-center justify-between gap-1 text-xs font-medium text-slate-500">
            <span>গড় চাঁদা</span>
            <Calculator className="w-3.5 h-3.5 text-blue-600 shrink-0" aria-hidden="true" />
          </div>
          <p className="mt-1.5 font-num text-xl font-extrabold text-slate-900 truncate">
            {formatTaka(avgDonation)}
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">জনপ্রতি গড় হিসাব</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4">
          <div className="flex items-center justify-between gap-1 text-xs font-medium text-slate-500">
            <span>আদায়ের হার</span>
            <Percent className="w-3.5 h-3.5 text-sky-600 shrink-0" aria-hidden="true" />
          </div>
          <p className="mt-1.5 font-num text-xl font-extrabold text-blue-700">
            {collectionRate}%
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">
            {entries.filter((e) => e.paid).length}/{entries.length} জন পরিশোধ
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4">
          <div className="flex items-center justify-between gap-1 text-xs font-medium text-slate-500">
            <span>সেরা গ্রাম</span>
            <MapPin className="w-3.5 h-3.5 text-indigo-600 shrink-0" aria-hidden="true" />
          </div>
          <p className="mt-1.5 text-sm font-extrabold text-slate-900 truncate">
            {topVillage ? topVillage.label : '—'}
          </p>
          <p className="text-[11px] font-num font-semibold text-indigo-700 mt-0.5 truncate">
            {topVillage ? formatTaka(topVillage.totalAmount) : 'তথ্য নেই'}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4">
          <div className="flex items-center justify-between gap-1 text-xs font-medium text-slate-500">
            <span>শীর্ষ আদায়কারী</span>
            <Award className="w-3.5 h-3.5 text-amber-600 shrink-0" aria-hidden="true" />
          </div>
          <p className="mt-1.5 text-sm font-extrabold text-slate-900 truncate">
            {topCollector ? topCollector.label : '—'}
          </p>
          <p className="text-[11px] font-num font-semibold text-amber-700 mt-0.5 truncate">
            {topCollector ? formatTaka(topCollector.totalAmount) : 'তথ্য নেই'}
          </p>
        </div>
      </section>

      {/* Daily Collection Breakdown (Today / Yesterday / By Date) */}
      <section className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_6px_22px_-8px_rgba(30,58,138,0.08)] p-4 sm:p-5 space-y-3.5">
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
              <CalendarDays className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-bold text-slate-900">তারিখ অনুযায়ী আদায়</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                কোন তারিখে কত টাকা আদায় হয়েছে তার পূর্ণ হিসাব
              </p>
            </div>
          </div>
          <span className="text-xs font-semibold text-slate-500 whitespace-nowrap pt-1">
            {dailyGroups.length} দিন
          </span>
        </div>

        {/* Today & Yesterday Highlight Boxes */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-xl bg-emerald-50/85 border border-emerald-200/80 p-3">
            <p className="text-[11px] font-bold text-emerald-700">আজকের আদায়</p>
            <p className="font-num text-lg sm:text-xl font-extrabold text-emerald-800 mt-0.5">
              {formatTaka(dailySummary.todayTotal)}
            </p>
            <p className="text-[10.5px] text-emerald-700/80 mt-0.5">
              {dailySummary.todayCount} জন প্রদান করেছেন
            </p>
          </div>
          <div className="rounded-xl bg-indigo-50/75 border border-indigo-200/80 p-3">
            <p className="text-[11px] font-bold text-indigo-700">গতকালকের আদায়</p>
            <p className="font-num text-lg sm:text-xl font-extrabold text-indigo-900 mt-0.5">
              {formatTaka(dailySummary.yesterdayTotal)}
            </p>
            <p className="text-[10.5px] text-indigo-700/80 mt-0.5">
              {dailySummary.yesterdayCount} জন প্রদান করেছেন
            </p>
          </div>
        </div>

        {dailyGroups.length === 0 ? (
          <p className="py-5 text-sm text-slate-500 text-center">
            এখনো কোনো পরিশোধিত আদায় নেই।
          </p>
        ) : (
          <div className="space-y-2">
            {dailyGroups.map((group) => {
              const parts: string[] = [];
              if (group.cashTotal > 0) parts.push(`ক্যাশ ${formatTaka(group.cashTotal)}`);
              if (group.bkashTotal > 0) parts.push(`বিকাশ ${formatTaka(group.bkashTotal)}`);
              if (group.nagadTotal > 0) parts.push(`নগদ ${formatTaka(group.nagadTotal)}`);

              return (
                <div
                  key={group.dateKey}
                  className={`rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-3 ${
                    group.isToday
                      ? 'bg-emerald-50/60 border-emerald-200/80'
                      : group.isYesterday
                      ? 'bg-indigo-50/50 border-indigo-200/70'
                      : 'bg-slate-50/70 border-slate-200/70'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-baseline gap-1.5 flex-wrap">
                      <span className="text-sm font-bold text-slate-900">
                        {group.label}
                      </span>
                      {group.subDate && (
                        <span className="text-[11px] text-slate-500">
                          ({group.subDate})
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      <span>{group.entries.length} জন</span>
                      {parts.length > 0 && (
                        <>
                          <span className="mx-1.5 text-slate-300" aria-hidden="true">·</span>
                          <span className="font-num">{parts.join(' · ')}</span>
                        </>
                      )}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {group.dateKey === 'unknown' && onAssignTodayToEntries && (
                      <button
                        type="button"
                        onClick={() =>
                          void onAssignTodayToEntries(group.entries.map((e) => e.localId))
                        }
                        className="min-h-[30px] px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 active:scale-[0.97] text-white text-[10.5px] font-bold whitespace-nowrap shadow-xs cursor-pointer"
                      >
                        আজকের আদায়ে নিন
                      </button>
                    )}
                    <span
                      className={`font-num text-sm sm:text-base font-extrabold whitespace-nowrap ${
                        group.isToday
                          ? 'text-emerald-700'
                          : group.isYesterday
                          ? 'text-indigo-800'
                          : 'text-slate-900'
                      }`}
                    >
                      {formatTaka(group.totalAmount)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <BreakdownCard
        title="গ্রাম ভিত্তিক বিশ্লেষণ"
        subtitle="গ্রামে ক্লিক করলে সেই গ্রামের তালিকা দেখাবে"
        icon={<MapPin className="w-4 h-4" aria-hidden="true" />}
        iconWrapClass="bg-blue-50 text-blue-700"
        barGradientClass="bg-gradient-to-r from-blue-600 to-sky-500"
        items={villageSummaries}
        onRowClick={onSelectVillageFilter}
      />

      <BreakdownCard
        title="আদায়কারী ভিত্তিক বিশ্লেষণ"
        subtitle="আদায়কারীর নাম অনুযায়ী পূর্ণ বিবরণ"
        icon={<Users className="w-4 h-4" aria-hidden="true" />}
        iconWrapClass="bg-indigo-50 text-indigo-700"
        barGradientClass="bg-gradient-to-r from-indigo-600 to-blue-500"
        items={collectorSummaries}
        onRowClick={onSelectCollectorFilter}
      />

      <BreakdownCard
        title="খরচের খাত ভিত্তিক বিশ্লেষণ"
        subtitle="খরচের ক্যাটাগরি অনুযায়ী পূর্ণ বিবরণ"
        icon={<Receipt className="w-4 h-4" aria-hidden="true" />}
        iconWrapClass="bg-rose-50 text-rose-600"
        barGradientClass="bg-gradient-to-r from-rose-600 to-orange-500"
        items={expenseSummaries}
        onRowClick={onSelectExpenseCategoryFilter}
      />
    </div>
  );
};
