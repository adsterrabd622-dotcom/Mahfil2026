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
} from 'lucide-react';
import { DonationEntry, ExpenseEntry, GroupSummary } from '../types';
import { buildGroupSummaries, formatTaka } from '../utils/format';

interface SummaryBreakdownProps {
  entries: DonationEntry[];
  expenses: ExpenseEntry[];
  onSelectVillageFilter: (village: string) => void;
  onSelectCollectorFilter: (collector: string) => void;
  onSelectExpenseCategoryFilter: (category: string) => void;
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
  onSelectVillageFilter,
  onSelectCollectorFilter,
  onSelectExpenseCategoryFilter,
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
  const workTotal = entries.reduce((sum, e) => sum + (Number(e.workAmount) || 0), 0);
  const totalCollection = mahfilTotal + workTotal;
  const paidAmount = entries.reduce(
    (sum, e) => (e.paid ? sum + e.amount + (Number(e.workAmount) || 0) : sum),
    0
  );
  const unpaidAmount = totalCollection - paidAmount;
  const totalExpense = expenses.reduce((sum, e) => sum + e.amount, 0);
  const netFundBalance = totalCollection - totalExpense;
  const cashInHand = paidAmount - totalExpense;

  const collectionRate =
    totalCollection > 0 ? Math.min(100, Math.round((paidAmount / totalCollection) * 100)) : 0;
  const expenseRatio =
    totalCollection > 0 ? Math.min(100, Math.round((totalExpense / totalCollection) * 100)) : 0;
  const avgDonation = entries.length > 0 ? Math.round(totalCollection / entries.length) : 0;

  const topVillage = villageSummaries[0] || null;
  const topCollector = collectorSummaries[0] || null;

  return (
    <div className="grid grid-cols-1 gap-4">
      {/* Comprehensive Total Financial Analysis Hero Card */}
      <section className="bg-brand-gradient text-white rounded-2xl p-5 sm:p-6 shadow-[0_14px_34px_-12px_rgba(30,58,138,0.5)] space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-300">
              <TrendingUp className="w-3.5 h-3.5" aria-hidden="true" />
              <span>মোট তহবিল ও ক্যাশ বিশ্লেষণ</span>
            </div>
            <p
              className={`mt-1.5 font-num text-3xl sm:text-4xl font-extrabold tracking-tight ${
                netFundBalance >= 0 ? 'text-white' : 'text-rose-300'
              }`}
            >
              {formatTaka(netFundBalance)}
            </p>
            <p className="text-xs text-blue-100/85 mt-1">
              মোট আদায়যোগ্য তহবিল থেকে মোট খরচ বাদ দিয়ে নিট ব্যালেন্স
            </p>
          </div>

          <div className="rounded-xl bg-white/10 backdrop-blur-xs border border-white/15 px-4 py-2.5 text-right">
            <p className="text-[11px] text-blue-100/85 font-medium">হাতে নগদ ক্যাশ (জমা − খরচ)</p>
            <p
              className={`font-num text-xl font-extrabold mt-0.5 ${
                cashInHand >= 0 ? 'text-amber-300' : 'text-rose-300'
              }`}
            >
              {formatTaka(cashInHand)}
            </p>
          </div>
        </div>

        {/* 4-Metric Financial Breakdown Strip inside Hero */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="rounded-xl bg-white/10 border border-white/10 p-3">
            <p className="text-[11px] text-blue-100/80">মোট আদায় (চাঁদা+কাজ)</p>
            <p className="font-num text-base font-bold text-white mt-0.5">{formatTaka(totalCollection)}</p>
            {workTotal > 0 && (
              <p className="text-[10px] text-sky-200/90 mt-0.5">
                মাহফিল {formatTaka(mahfilTotal)} · কাজ {formatTaka(workTotal)}
              </p>
            )}
          </div>
          <div className="rounded-xl bg-white/10 border border-white/10 p-3">
            <p className="text-[11px] text-blue-100/80">নগদ জমা পেয়েছেন</p>
            <p className="font-num text-base font-bold text-sky-300 mt-0.5">{formatTaka(paidAmount)}</p>
            <p className="text-[10px] text-sky-200/90 mt-0.5">
              আদায়ের হার <span className="font-num font-bold">{collectionRate}%</span>
            </p>
          </div>
          <div className="rounded-xl bg-white/10 border border-white/10 p-3">
            <p className="text-[11px] text-blue-100/80">বাকি পাওনা</p>
            <p className="font-num text-base font-bold text-amber-300 mt-0.5">{formatTaka(unpaidAmount)}</p>
            <p className="text-[10px] text-amber-200/90 mt-0.5">
              {entries.filter((e) => !e.paid).length} জন বাকি
            </p>
          </div>
          <div className="rounded-xl bg-white/10 border border-white/10 p-3">
            <p className="text-[11px] text-blue-100/80">মোট খরচ</p>
            <p className="font-num text-base font-bold text-rose-300 mt-0.5">{formatTaka(totalExpense)}</p>
            <p className="text-[10px] text-rose-200/90 mt-0.5">
              মোটের <span className="font-num font-bold">{expenseRatio}%</span> ব্যয়
            </p>
          </div>
        </div>

        {/* Dual Ratio Progress Bars */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <div className="space-y-1.5">
            <div className="flex justify-between text-[11px] text-blue-100/90">
              <span>চাঁদা পরিশোধের অগ্রগতি</span>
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
              <span>ফান্ড খরচের অনুপাত</span>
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
