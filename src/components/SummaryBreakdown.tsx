import React from 'react';
import { ChevronRight } from 'lucide-react';
import { DonationEntry, GroupSummary } from '../types';
import { buildGroupSummaries, formatTaka } from '../utils/format';

interface SummaryBreakdownProps {
  entries: DonationEntry[];
  onSelectVillageFilter: (village: string) => void;
  onSelectCollectorFilter: (collector: string) => void;
}

const BreakdownCard: React.FC<{
  title: string;
  subtitle: string;
  items: GroupSummary[];
  onRowClick: (label: string) => void;
}> = ({ title, subtitle, items, onRowClick }) => {
  return (
    <section className="bg-white rounded-2xl border border-stone-200/90 p-5 sm:p-6">
      <div className="flex items-baseline justify-between gap-2 pb-4 border-b border-stone-200/70">
        <div>
          <h3 className="text-base font-bold text-stone-900">{title}</h3>
          <p className="text-xs text-stone-500 mt-0.5">{subtitle}</p>
        </div>
        <span className="text-xs text-stone-500 whitespace-nowrap">
          {items.length} টি গ্রুপ
        </span>
      </div>

      {items.length === 0 ? (
        <p className="py-8 text-sm text-stone-500 text-center">
          হিসাব দেখার জন্য এখনো কোনো এন্ট্রি যুক্ত করা হয়নি।
        </p>
      ) : (
        <ul className="divide-y divide-stone-100 mt-1">
          {items.map((item) => (
            <li key={item.label}>
              <button
                type="button"
                onClick={() => onRowClick(item.label)}
                className="w-full py-3.5 text-left group hover:bg-stone-50/70 -mx-2 px-2 rounded-xl transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-semibold text-stone-900 truncate">
                        {item.label}
                      </span>
                      <ChevronRight
                        className="w-3.5 h-3.5 text-stone-400 group-hover:text-emerald-700 transition-colors shrink-0"
                        aria-hidden="true"
                      />
                    </div>
                    <p className="text-xs text-stone-500 mt-0.5">
                      <span>{item.entryCount} জন দাতা</span>
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      <span className="font-num">{item.percentage}%</span>
                    </p>
                  </div>
                  <span className="font-num text-base font-bold text-emerald-800 whitespace-nowrap shrink-0">
                    {formatTaka(item.totalAmount)}
                  </span>
                </div>

                <div className="mt-2.5 h-1.5 w-full rounded-full bg-stone-100 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-emerald-700 transition-all duration-300"
                    style={{ width: `${Math.max(4, item.percentage)}%` }}
                  />
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

export const SummaryBreakdown: React.FC<SummaryBreakdownProps> = ({
  entries,
  onSelectVillageFilter,
  onSelectCollectorFilter,
}) => {
  const villageSummaries = buildGroupSummaries(entries, 'village');
  const collectorSummaries = buildGroupSummaries(entries, 'collector');

  return (
    <div className="grid grid-cols-1 gap-5">
      <BreakdownCard
        title="গ্রাম ভিত্তিক হিসাব"
        subtitle="যেকোনো গ্রামে ক্লিক করলে সেই গ্রামের তালিকা দেখাবে"
        items={villageSummaries}
        onRowClick={onSelectVillageFilter}
      />

      <BreakdownCard
        title="আদায়কারী ভিত্তিক হিসাব"
        subtitle="কে কত টাকা আদায় করেছে তার পূর্ণ বিবরণ"
        items={collectorSummaries}
        onRowClick={onSelectCollectorFilter}
      />
    </div>
  );
};
