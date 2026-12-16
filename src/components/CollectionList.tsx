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

type PaymentFilter = 'all' | 'paid' | 'unpaid';

interface CollectionListProps {
  entries: DonationEntry[];
  isLoading: boolean;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  selectedVillage: string;
  onVillageFilterChange: (v: string) => void;
  selectedCollector: string;
  onCollectorFilterChange: (c: string) => void;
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
  onTogglePaidClick,
  onEditEntry,
  onDeleteEntry,
  onExportCsv,
  onOpenScan,
}) => {
  const [paymentFilter, setPaymentFilter] = useState<PaymentFilter>('all');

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
    <div className="bg-white rounded-2xl border border-stone-200/90 overflow-hidden">
      {/* Filter Toolbar */}
      <div className="p-4 sm:p-5 border-b border-stone-200/80 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-stone-900">আদায়ের তালিকা</h2>
            <p className="text-xs text-stone-500 mt-0.5">
              <span>{filteredEntries.length} জন দাতা</span>
              <span className="mx-1.5" aria-hidden="true">·</span>
              <span className="font-num font-semibold text-red-700">
                মোট {formatTaka(filteredTotal)}
              </span>
              <span className="mx-1.5" aria-hidden="true">·</span>
              <span>টাকা দিলে ক্লিক করুন</span>
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenScan}
              className="min-h-[40px] px-3 py-1.5 rounded-lg border border-emerald-700/35 bg-emerald-50/70 hover:bg-emerald-100/80 text-xs font-bold text-emerald-900 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Camera className="w-3.5 h-3.5 text-emerald-800" aria-hidden="true" />
              <span>খাতা স্ক্যান</span>
            </button>

            {entries.length > 0 && (
              <button
                type="button"
                onClick={onExportCsv}
                className="min-h-[40px] px-3 py-1.5 rounded-lg border border-stone-200 hover:bg-stone-50 text-xs font-semibold text-stone-700 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>CSV</span>
              </button>
            )}
          </div>
        </div>

        {/* Payment Status Filter Segmented Buttons */}
        <div className="grid grid-cols-3 gap-1 p-1 bg-stone-100 rounded-xl">
          <button
            type="button"
            onClick={() => setPaymentFilter('all')}
            className={`min-h-[38px] px-2 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              paymentFilter === 'all'
                ? 'bg-white text-stone-900 shadow-xs'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            সকল ({entries.length})
          </button>
          <button
            type="button"
            onClick={() => setPaymentFilter('paid')}
            className={`min-h-[38px] px-2 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              paymentFilter === 'paid'
                ? 'bg-white text-red-700 shadow-xs'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            প্রদানকৃত ({paidCount})
          </button>
          <button
            type="button"
            onClick={() => setPaymentFilter('unpaid')}
            className={`min-h-[38px] px-2 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              paymentFilter === 'unpaid'
                ? 'bg-white text-stone-900 shadow-xs'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            বাকি ({unpaidCount})
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          {/* Search Input */}
          <div className="sm:col-span-5 relative">
            <Search
              className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="নাম, গ্রাম বা আদায়কারী খুঁজুন..."
              className="w-full min-h-[44px] pl-9 pr-3 py-2 text-sm rounded-xl border border-stone-300 bg-stone-50/50 text-stone-900 placeholder:text-stone-400 focus:outline-none focus:bg-white focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15"
            />
          </div>

          {/* Village Select */}
          <div className="sm:col-span-4">
            <select
              aria-label="গ্রাম অনুযায়ী ফিল্টার"
              value={selectedVillage}
              onChange={(e) => onVillageFilterChange(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-sm rounded-xl border border-stone-300 bg-white text-stone-800 focus:outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15"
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
          <div className="sm:col-span-3">
            <select
              aria-label="আদায়কারী অনুযায়ী ফিল্টার"
              value={selectedCollector}
              onChange={(e) => onCollectorFilterChange(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-sm rounded-xl border border-stone-300 bg-white text-stone-800 focus:outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15"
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
              className="min-h-[36px] px-2.5 py-1 text-xs font-semibold text-emerald-800 hover:bg-emerald-50 rounded-lg inline-flex items-center gap-1 transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
              <span>ফিল্টার মুছুন</span>
            </button>
          </div>
        )}
      </div>

      {/* Loading Skeleton */}
      {isLoading && entries.length === 0 ? (
        <div className="divide-y divide-stone-100 p-4 sm:p-5 space-y-4">
          {[1, 2, 3, 4].map((item) => (
            <div key={item} className="pt-3 first:pt-0 animate-pulse flex justify-between gap-4">
              <div className="space-y-2 flex-1">
                <div className="h-4 bg-stone-200 rounded w-1/3" />
                <div className="h-3 bg-stone-100 rounded w-2/3" />
              </div>
              <div className="h-5 bg-stone-200 rounded w-20" />
            </div>
          ))}
        </div>
      ) : filteredEntries.length === 0 ? (
        <div className="px-6 py-14 text-center">
          <div className="w-12 h-12 rounded-2xl bg-stone-100 text-stone-500 flex items-center justify-center mx-auto">
            <FileSpreadsheet className="w-6 h-6" aria-hidden="true" />
          </div>
          <h3 className="mt-4 text-base font-bold text-stone-900">
            {hasFilters ? 'এই ফিল্টারে কোনো তথ্য পাওয়া যায়নি' : 'এখনো কোনো এন্ট্রি নেই'}
          </h3>
          <p className="mt-1 text-sm text-stone-500 max-w-sm mx-auto">
            {hasFilters
              ? 'ফিল্টার পরিবর্তন করে আবার চেষ্টা করুন।'
              : 'নতুন চাঁদা এন্ট্রি ফর্ম থেকে প্রথম দাতার নাম, গ্রাম ও টাকা যুক্ত করুন — সব হিসাব এখানেই দেখা যাবে।'}
          </p>
        </div>
      ) : (
        <>
          {/* Mobile List View */}
          <ul className="divide-y divide-stone-200/70 md:hidden">
            {filteredEntries.map((entry) => {
              const rowTotal = entry.amount + (entry.workAmount || 0);
              return (
                <li
                  key={entry.localId}
                  className={`px-4 py-3.5 transition-colors ${
                    entry.paid ? 'bg-red-50/55' : 'bg-white hover:bg-stone-50/70'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2.5">
                    {/* Tappable Name + Mahfil/Kaj Breakdown + Details Area */}
                    <button
                      type="button"
                      onClick={() => onTogglePaidClick(entry)}
                      className="min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <p className="text-base font-bold text-red-700 truncate">
                        {entry.donorName}
                      </p>

                      {/* Separate Mahfil & Kaj amounts below donor name */}
                      <p className="mt-0.5 text-xs font-num font-semibold text-stone-800">
                        <span>মাহফিল: {formatTaka(entry.amount)}</span>
                        {entry.workAmount > 0 && (
                          <>
                            <span className="mx-1.5 text-stone-400 font-normal" aria-hidden="true">·</span>
                            <span className="text-emerald-800">
                              কাজ: {formatTaka(entry.workAmount)}
                            </span>
                          </>
                        )}
                      </p>

                      <p className="mt-0.5 text-xs text-stone-600 leading-relaxed">
                        <span className="font-medium text-stone-800">{entry.village}</span>
                        <span className="mx-1.5 text-stone-400" aria-hidden="true">·</span>
                        <span>
                          আদায়কারী:{' '}
                          <strong className="font-medium text-stone-800">{entry.collector}</strong>
                        </span>
                      </p>
                      <p className="mt-0.5 text-xs text-stone-500">
                        <span>{entry.dateTime || 'তারিখ নেই'}</span>
                        <span className="mx-1.5 text-stone-400" aria-hidden="true">·</span>
                        <span
                          className={
                            entry.syncedToSheet
                              ? 'text-emerald-700 font-medium'
                              : 'text-stone-500'
                          }
                        >
                          {entry.syncedToSheet ? 'শিটে ব্যাকআপ' : 'লোকাল সেভ'}
                        </span>
                        {entry.note && (
                          <>
                            <span className="mx-1.5 text-stone-400" aria-hidden="true">·</span>
                            <span>{entry.note}</span>
                          </>
                        )}
                      </p>
                    </button>

                    {/* Right Big Total + Actions */}
                    <div className="flex flex-col items-end shrink-0 gap-1.5">
                      <button
                        type="button"
                        onClick={() => onTogglePaidClick(entry)}
                        className={`font-num text-xl leading-tight font-extrabold cursor-pointer whitespace-nowrap text-right ${
                          entry.paid ? 'text-red-700' : 'text-stone-900'
                        }`}
                      >
                        {formatTaka(rowTotal)}
                      </button>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onTogglePaidClick(entry)}
                          className={`min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-bold inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                            entry.paid
                              ? 'bg-red-700 text-white hover:bg-red-800'
                              : 'border border-stone-300 bg-white text-stone-700 hover:border-red-400 hover:text-red-700'
                          }`}
                        >
                          {entry.paid && <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
                          <span>{entry.paid ? 'টাকা প্রদান করেছেন' : 'টাকা দিয়েছেন'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onEditEntry(entry)}
                          aria-label={`${entry.donorName} এর তথ্য সম্পাদনা`}
                          className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-stone-500 hover:text-emerald-800 hover:bg-emerald-50 transition-colors cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteEntry(entry)}
                          aria-label={`${entry.donorName} এর এন্ট্রি মুছুন`}
                          className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-stone-500 hover:text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>

          {/* Desktop Table View */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-stone-200 bg-stone-50/80 text-xs font-semibold text-stone-600">
                  <th className="py-3 pl-5 pr-3">দাতার নাম</th>
                  <th className="py-3 px-3">গ্রাম</th>
                  <th className="py-3 px-3">আদায়কারী</th>
                  <th className="py-3 px-3 text-right">মোট টাকা</th>
                  <th className="py-3 px-3">টাকা প্রদান</th>
                  <th className="py-3 pl-3 pr-5 text-right">অ্যাকশন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 text-sm">
                {filteredEntries.map((entry) => {
                  const rowTotal = entry.amount + (entry.workAmount || 0);
                  return (
                    <tr
                      key={entry.localId}
                      className={`transition-colors ${
                        entry.paid ? 'bg-red-50/55 hover:bg-red-50/80' : 'hover:bg-stone-50/70'
                      }`}
                    >
                      <td className="py-3.5 pl-5 pr-3">
                        <button
                          type="button"
                          onClick={() => onTogglePaidClick(entry)}
                          className="text-left font-bold text-red-700 cursor-pointer"
                        >
                          {entry.donorName}
                        </button>
                        <div className="text-xs font-num font-semibold text-stone-700 mt-0.5">
                          <span>মাহফিল: {formatTaka(entry.amount)}</span>
                          {entry.workAmount > 0 && (
                            <>
                              <span className="mx-1.5 text-stone-400 font-normal" aria-hidden="true">·</span>
                              <span className="text-emerald-800">
                                কাজ: {formatTaka(entry.workAmount)}
                              </span>
                            </>
                          )}
                        </div>
                        <div className="text-xs text-stone-500 mt-0.5">
                          <span>{entry.dateTime || '—'}</span>
                          {entry.note && (
                            <>
                              <span className="mx-1.5" aria-hidden="true">·</span>
                              <span>{entry.note}</span>
                            </>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 px-3 text-stone-700">{entry.village}</td>
                      <td className="py-3.5 px-3 text-stone-700">{entry.collector}</td>
                      <td className="py-3.5 px-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onTogglePaidClick(entry)}
                          className={`font-num text-lg font-extrabold cursor-pointer whitespace-nowrap ${
                            entry.paid ? 'text-red-700' : 'text-stone-900'
                          }`}
                        >
                          {formatTaka(rowTotal)}
                        </button>
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onTogglePaidClick(entry)}
                          className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                            entry.paid
                              ? 'bg-red-700 text-white hover:bg-red-800'
                              : 'border border-stone-300 bg-white text-stone-700 hover:border-red-400 hover:text-red-700'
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
                            className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg text-stone-500 hover:text-emerald-800 hover:bg-emerald-50 transition-colors cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteEntry(entry)}
                            aria-label={`${entry.donorName} এর এন্ট্রি মুছুন`}
                            className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg text-stone-500 hover:text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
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
