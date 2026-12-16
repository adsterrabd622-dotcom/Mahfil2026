import React, { useState } from 'react';
import {
  Search,
  Pencil,
  Trash2,
  X,
  FileSpreadsheet,
  Download,
  Check,
  Camera,
} from 'lucide-react';
import { DonationEntry, PRESET_VILLAGES } from '../types';
import { formatTaka } from '../utils/format';

export type PaymentFilter = 'all' | 'paid' | 'unpaid';

interface CollectionListProps {
  entries: DonationEntry[];
  isLoading: boolean;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  selectedVillage: string;
  onVillageFilterChange: (v: string) => void;
  selectedCollector: string;
  onCollectorFilterChange: (c: string) => void;
  paymentFilter?: PaymentFilter;
  onPaymentFilterChange?: (filter: PaymentFilter) => void;
  onTogglePaidClick: (entry: DonationEntry) => void;
  onEditEntry: (entry: DonationEntry) => void;
  onDeleteEntry: (entry: DonationEntry) => void;
  onExportCsv: () => void;
  onOpenScan: () => void;
}

export const CollectionList: React.FC<CollectionListProps> = ({
  entries,
  isLoading,
  searchQuery,
  onSearchChange,
  selectedVillage,
  onVillageFilterChange,
  selectedCollector,
  onCollectorFilterChange,
  paymentFilter: controlledPaymentFilter,
  onPaymentFilterChange,
  onTogglePaidClick,
  onEditEntry,
  onDeleteEntry,
  onExportCsv,
  onOpenScan,
}) => {
  const [internalPaymentFilter, setInternalPaymentFilter] = useState<PaymentFilter>('all');
  const paymentFilter = controlledPaymentFilter ?? internalPaymentFilter;
  const setPaymentFilter = (next: PaymentFilter) => {
    setInternalPaymentFilter(next);
    onPaymentFilterChange?.(next);
  };

  const allVillages = Array.from(
    new Set([
      ...PRESET_VILLAGES,
      ...entries.map((e) => e.village).filter(Boolean),
    ])
  );

  const allCollectors = Array.from(
    new Set(entries.map((e) => e.collector).filter(Boolean))
  ).sort((a, b) => a.localeCompare(b));

  const query = searchQuery.trim().toLowerCase();
  const filteredEntries = entries.filter((entry) => {
    if (paymentFilter === 'paid' && !entry.paid) return false;
    if (paymentFilter === 'unpaid' && entry.paid) return false;
    if (selectedVillage && entry.village !== selectedVillage) return false;
    if (selectedCollector && entry.collector !== selectedCollector) return false;
    if (query) {
      const haystack = `${entry.donorName} ${entry.village} ${entry.collector} ${entry.note} ${entry.id}`.toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    return true;
  });

  const filteredTotal = filteredEntries.reduce(
    (sum, e) => sum + e.amount + (Number(e.workAmount) || 0),
    0
  );
  const paidCount = entries.filter((e) => e.paid).length;
  const unpaidCount = entries.length - paidCount;
  const hasFilters = Boolean(
    searchQuery || selectedVillage || selectedCollector || paymentFilter !== 'all'
  );

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_8px_28px_-10px_rgba(30,58,138,0.08)] overflow-hidden">
      {/* Filter Toolbar */}
      <div className="p-4 sm:p-5 border-b border-slate-200/80 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900">আদায়ের তালিকা</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              <span>{filteredEntries.length} জন দাতা</span>
              <span className="mx-1.5" aria-hidden="true">·</span>
              <span className="font-num font-semibold text-blue-700">
                মোট {formatTaka(filteredTotal)}
              </span>
              <span className="mx-1.5" aria-hidden="true">·</span>
              <span>পরিশোধ করলে নামে ক্লিক করুন</span>
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenScan}
              className="min-h-[40px] px-3 py-1.5 rounded-xl border border-blue-200 bg-blue-50/80 hover:bg-blue-100/80 active:scale-[0.97] text-xs font-bold text-blue-800 flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap"
            >
              <Camera className="w-3.5 h-3.5 text-blue-700" aria-hidden="true" />
              <span>খাতা স্ক্যান</span>
            </button>

            {entries.length > 0 && (
              <button
                type="button"
                onClick={onExportCsv}
                className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 active:scale-[0.97] text-xs font-semibold text-slate-700 flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>CSV</span>
              </button>
            )}
          </div>
        </div>

        {/* Payment Status Filter Segmented Buttons */}
        <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-xl">
          <button
            type="button"
            onClick={() => setPaymentFilter('all')}
            className={`min-h-[38px] px-2 py-1.5 rounded-lg text-xs font-semibold transition-all active:scale-[0.98] whitespace-nowrap cursor-pointer ${
              paymentFilter === 'all'
                ? 'bg-collection-gradient text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            সকল ({entries.length})
          </button>
          <button
            type="button"
            onClick={() => setPaymentFilter('paid')}
            className={`min-h-[38px] px-2 py-1.5 rounded-lg text-xs font-semibold transition-all active:scale-[0.98] whitespace-nowrap cursor-pointer ${
              paymentFilter === 'paid'
                ? 'bg-expense-gradient text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            প্রদানকৃত ({paidCount})
          </button>
          <button
            type="button"
            onClick={() => setPaymentFilter('unpaid')}
            className={`min-h-[38px] px-2 py-1.5 rounded-lg text-xs font-semibold transition-all active:scale-[0.98] whitespace-nowrap cursor-pointer ${
              paymentFilter === 'unpaid'
                ? 'bg-amber-500 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            বাকি ({unpaidCount})
          </button>
        </div>

        {/* Mobile Horizontal Quick Village Filter */}
        <div
          className="md:hidden flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5"
          role="group"
          aria-label="দ্রুত গ্রাম ফিল্টার"
        >
          <button
            type="button"
            onClick={() => onVillageFilterChange('')}
            className={`min-h-[36px] px-3 py-1 rounded-xl text-xs font-semibold border whitespace-nowrap shrink-0 transition-all active:scale-95 cursor-pointer ${
              selectedVillage === ''
                ? 'bg-collection-gradient border-transparent text-white shadow-xs'
                : 'bg-slate-50 border-slate-200 text-slate-700'
            }`}
          >
            সকল গ্রাম
          </button>
          {allVillages.map((v) => {
            const active = selectedVillage === v;
            return (
              <button
                key={v}
                type="button"
                onClick={() => onVillageFilterChange(active ? '' : v)}
                className={`min-h-[36px] px-3 py-1 rounded-xl text-xs font-semibold border whitespace-nowrap shrink-0 transition-all active:scale-95 cursor-pointer ${
                  active
                    ? 'bg-collection-gradient border-transparent text-white shadow-xs'
                    : 'bg-slate-50 border-slate-200 text-slate-700'
                }`}
              >
                {v}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          {/* Search Input */}
          <div className="sm:col-span-5 relative">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="নাম, গ্রাম বা আদায়কারী খুঁজুন..."
              className="w-full min-h-[44px] pl-9 pr-3 py-2 text-base sm:text-sm rounded-xl border border-slate-200 bg-slate-50/70 text-slate-900 placeholder:text-slate-400 placeholder:text-sm focus:outline-none focus:bg-white focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
            />
          </div>

          {/* Village Select */}
          <div className="hidden md:block sm:col-span-4">
            <select
              aria-label="গ্রাম অনুযায়ী ফিল্টার"
              value={selectedVillage}
              onChange={(e) => onVillageFilterChange(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-sm rounded-xl border border-slate-200 bg-white text-slate-800 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
            >
              <option value="">সকল গ্রাম</option>
              {allVillages.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </div>

          {/* Collector Select */}
          <div className="sm:col-span-7 md:col-span-3">
            <select
              aria-label="আদায়কারী অনুযায়ী ফিল্টার"
              value={selectedCollector}
              onChange={(e) => onCollectorFilterChange(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-sm rounded-xl border border-slate-200 bg-white text-slate-800 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
            >
              <option value="">সকল আদায়কারী</option>
              {allCollectors.map((c) => (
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
                onVillageFilterChange('');
                onCollectorFilterChange('');
                setPaymentFilter('all');
              }}
              className="min-h-[36px] px-2.5 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-50 rounded-lg inline-flex items-center gap-1 transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
              <span>ফিল্টার মুছুন</span>
            </button>
          </div>
        )}
      </div>

      {/* Loading Skeleton */}
      {isLoading && entries.length === 0 ? (
        <div className="divide-y divide-slate-100 p-4 sm:p-5 space-y-4">
          {[1, 2, 3, 4].map((item) => (
            <div key={item} className="pt-3 first:pt-0 animate-pulse flex justify-between gap-4">
              <div className="space-y-2 flex-1">
                <div className="h-4 bg-slate-200 rounded w-1/3" />
                <div className="h-3 bg-slate-100 rounded w-2/3" />
              </div>
              <div className="h-5 bg-slate-200 rounded w-20" />
            </div>
          ))}
        </div>
      ) : filteredEntries.length === 0 ? (
        <div className="px-6 py-12 text-center animate-panel-fade">
          <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
            <FileSpreadsheet className="w-6 h-6" aria-hidden="true" />
          </div>
          <h3 className="mt-4 text-base font-bold text-slate-900">
            {hasFilters ? 'এই ফিল্টারে কোনো তথ্য পাওয়া যায়নি' : 'এখনো কোনো এন্ট্রি নেই'}
          </h3>
          <p className="mt-1 text-sm text-slate-500 max-w-sm mx-auto">
            {hasFilters
              ? 'ফিল্টার পরিবর্তন করে আবার চেষ্টা করুন।'
              : 'নতুন চাঁদা এন্ট্রি ফর্ম থেকে প্রথম দাতার নাম, গ্রাম ও টাকা যুক্ত করুন অথবা খাতার ছবি স্ক্যান করুন।'}
          </p>
          {!hasFilters && (
            <button
              type="button"
              onClick={onOpenScan}
              className="mt-4 min-h-[44px] px-4 py-2 rounded-xl bg-collection-gradient hover:opacity-95 active:scale-[0.98] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-all cursor-pointer"
            >
              <Camera className="w-4 h-4" aria-hidden="true" />
              <span>খাতা স্ক্যান করে যোগ করুন</span>
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Mobile Card System */}
          <ul className="p-3 bg-slate-100/80 space-y-2.5 md:hidden">
            {filteredEntries.map((entry) => {
              const rowTotal = entry.amount + (entry.workAmount || 0);
              return (
                <li
                  key={entry.localId}
                  className={`rounded-2xl border p-3.5 shadow-[0_2px_10px_-4px_rgba(30,58,138,0.08)] transition-all ${
                    entry.paid
                      ? 'bg-gradient-to-br from-rose-50/90 to-white border-rose-200/80'
                      : 'bg-white border-slate-200/90'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => onTogglePaidClick(entry)}
                      className="min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <p className="text-[17px] leading-snug font-bold text-rose-600 truncate">
                        {entry.donorName}
                      </p>

                      <p className="mt-1 text-xs font-num font-semibold text-slate-800">
                        <span>মাহফিল {formatTaka(entry.amount)}</span>
                        {entry.workAmount > 0 && (
                          <>
                            <span className="mx-1.5 text-slate-300 font-normal" aria-hidden="true">·</span>
                            <span className="text-blue-700">
                              কাজ {formatTaka(entry.workAmount)}
                            </span>
                          </>
                        )}
                      </p>

                      <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                        <span className="font-medium text-slate-700">{entry.village}</span>
                        <span className="mx-1.5 text-slate-300" aria-hidden="true">·</span>
                        <span>আদায়: {entry.collector}</span>
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        <span>{entry.dateTime || 'তারিখ নেই'}</span>
                        <span className="mx-1.5 text-slate-300" aria-hidden="true">·</span>
                        <span className={entry.syncedToSheet ? 'text-blue-600 font-medium' : ''}>
                          {entry.syncedToSheet ? 'শিটে ব্যাকআপ' : 'সেভড'}
                        </span>
                        {entry.note && (
                          <>
                            <span className="mx-1.5 text-slate-300" aria-hidden="true">·</span>
                            <span>{entry.note}</span>
                          </>
                        )}
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => onTogglePaidClick(entry)}
                      className="shrink-0 text-right cursor-pointer"
                    >
                      <span
                        className={`block font-num text-[21px] leading-none font-extrabold whitespace-nowrap ${
                          entry.paid ? 'text-rose-600' : 'text-slate-900'
                        }`}
                      >
                        {formatTaka(rowTotal)}
                      </span>
                      <span
                        className={`mt-1 block text-[11px] font-semibold ${
                          entry.paid ? 'text-rose-600' : 'text-amber-700'
                        }`}
                      >
                        {entry.paid ? 'পরিশোধিত' : 'বাকি'}
                      </span>
                    </button>
                  </div>

                  <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onTogglePaidClick(entry)}
                      className={`flex-1 min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all active:scale-[0.97] cursor-pointer whitespace-nowrap ${
                        entry.paid
                          ? 'bg-expense-gradient text-white shadow-xs'
                          : 'border border-blue-200 bg-blue-50/70 text-blue-800 hover:bg-rose-50 hover:border-rose-300 hover:text-rose-700'
                      }`}
                    >
                      {entry.paid && <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
                      <span>{entry.paid ? 'টাকা প্রদান করেছেন' : 'টাকা দিয়েছেন'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onEditEntry(entry)}
                      aria-label={`${entry.donorName} এর তথ্য সম্পাদনা`}
                      className="min-h-[40px] min-w-[44px] flex items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:text-blue-700 hover:border-blue-200 hover:bg-blue-50 active:scale-[0.94] transition-all cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteEntry(entry)}
                      aria-label={`${entry.donorName} এর এন্ট্রি মুছুন`}
                      className="min-h-[40px] min-w-[44px] flex items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:text-rose-600 hover:border-rose-200 hover:bg-rose-50 active:scale-[0.94] transition-all cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>

          {/* Desktop Table View */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                  <th className="py-3 pl-5 pr-3">দাতার নাম</th>
                  <th className="py-3 px-3">গ্রাম</th>
                  <th className="py-3 px-3">আদায়কারী</th>
                  <th className="py-3 px-3 text-right">মোট টাকা</th>
                  <th className="py-3 px-3">টাকা প্রদান</th>
                  <th className="py-3 pl-3 pr-5 text-right">অ্যাকশন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredEntries.map((entry) => {
                  const rowTotal = entry.amount + (entry.workAmount || 0);
                  return (
                    <tr
                      key={entry.localId}
                      className={`transition-colors ${
                        entry.paid ? 'bg-rose-50/45 hover:bg-rose-50/75' : 'hover:bg-blue-50/30'
                      }`}
                    >
                      <td className="py-3.5 pl-5 pr-3">
                        <button
                          type="button"
                          onClick={() => onTogglePaidClick(entry)}
                          className="text-left font-bold text-rose-600 cursor-pointer"
                        >
                          {entry.donorName}
                        </button>
                        <div className="text-xs font-num font-semibold text-slate-700 mt-0.5">
                          <span>মাহফিল {formatTaka(entry.amount)}</span>
                          {entry.workAmount > 0 && (
                            <>
                              <span className="mx-1.5 text-slate-300 font-normal" aria-hidden="true">·</span>
                              <span className="text-blue-700">
                                কাজ {formatTaka(entry.workAmount)}
                              </span>
                            </>
                          )}
                        </div>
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
                      <td className="py-3.5 px-3 text-slate-700">{entry.village}</td>
                      <td className="py-3.5 px-3 text-slate-700">{entry.collector}</td>
                      <td className="py-3.5 px-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onTogglePaidClick(entry)}
                          className={`font-num text-base font-extrabold cursor-pointer whitespace-nowrap ${
                            entry.paid ? 'text-rose-600' : 'text-slate-900'
                          }`}
                        >
                          {formatTaka(rowTotal)}
                        </button>
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onTogglePaidClick(entry)}
                          className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-all active:scale-[0.96] cursor-pointer whitespace-nowrap ${
                            entry.paid
                              ? 'bg-expense-gradient text-white shadow-xs'
                              : 'border border-blue-200 bg-blue-50/70 text-blue-800 hover:bg-rose-50 hover:border-rose-300 hover:text-rose-700'
                          }`}
                        >
                          {entry.paid && <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
                          <span>{entry.paid ? 'টাকা প্রদান করেছেন' : 'টাকা দিয়েছেন'}</span>
                        </button>
                      </td>
                      <td className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onEditEntry(entry)}
                            aria-label={`${entry.donorName} এর তথ্য সম্পাদনা`}
                            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-blue-700 hover:bg-blue-50 active:scale-[0.94] transition-all cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteEntry(entry)}
                            aria-label={`${entry.donorName} এর এন্ট্রি মুছুন`}
                            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 active:scale-[0.94] transition-all cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
};
