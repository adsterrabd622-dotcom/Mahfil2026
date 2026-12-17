import React, { useState, useRef, useEffect } from 'react';
import {
  Search,
  Pencil,
  Trash2,
  X,
  FileSpreadsheet,
  Download,
  Check,
  Camera,
  MoreVertical,
  MessageSquareText,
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
  onCopySms: (entry: DonationEntry) => void;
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
  onCopySms,
  onExportCsv,
  onOpenScan,
}) => {
  const [internalPaymentFilter, setInternalPaymentFilter] = useState<PaymentFilter>('all');
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuContainerRef = useRef<HTMLDivElement | null>(null);

  const paymentFilter = controlledPaymentFilter ?? internalPaymentFilter;
  const setPaymentFilter = (next: PaymentFilter) => {
    setInternalPaymentFilter(next);
    onPaymentFilterChange?.(next);
  };

  useEffect(() => {
    if (!isMenuOpen) return;

    const handleOutside = (event: MouseEvent | TouchEvent) => {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(event.target as Node)
      ) {
        setIsMenuOpen(false);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isMenuOpen]);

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
  const hasMenuFilters = Boolean(
    selectedVillage || selectedCollector || paymentFilter !== 'all'
  );
  const hasFilters = Boolean(searchQuery || hasMenuFilters);

  const activeFilterSummary = [
    paymentFilter === 'paid' ? 'প্রদানকৃত' : paymentFilter === 'unpaid' ? 'বাকি' : '',
    selectedVillage,
    selectedCollector,
  ].filter(Boolean);

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_8px_28px_-10px_rgba(30,58,138,0.08)]">
      {/* Compact Header Toolbar */}
      <div className="px-3.5 py-3 sm:px-5 sm:py-4 border-b border-slate-200/80 space-y-2.5 rounded-t-2xl">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-[15px] sm:text-lg font-bold text-slate-900 leading-tight">
              আদায়ের তালিকা
            </h2>
            <p className="text-[11.5px] sm:text-xs text-slate-500 mt-0.5 truncate">
              <span>{filteredEntries.length} জন দাতা</span>
              <span className="mx-1.5" aria-hidden="true">·</span>
              <span className="font-num font-bold text-blue-700">
                মোট {formatTaka(filteredTotal)}
              </span>
            </p>
          </div>

          {/* 3-Dot Action & Filter Menu */}
          <div className="relative shrink-0" ref={menuContainerRef}>
            <button
              type="button"
              onClick={() => setIsMenuOpen((prev) => !prev)}
              aria-label="ফিল্টার ও অন্যান্য অপশন"
              aria-expanded={isMenuOpen}
              className={`relative min-h-[38px] min-w-[38px] px-2.5 rounded-xl border inline-flex items-center justify-center gap-1 transition-all active:scale-95 cursor-pointer ${
                isMenuOpen || hasMenuFilters
                  ? 'bg-collection-gradient border-transparent text-white shadow-xs'
                  : 'bg-slate-50 border-slate-200/90 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <MoreVertical className="w-4 h-4" aria-hidden="true" />
              {hasMenuFilters && !isMenuOpen && (
                <span className="w-2 h-2 rounded-full bg-amber-300 ring-2 ring-blue-600 absolute -top-0.5 -right-0.5" />
              )}
            </button>

            {isMenuOpen && (
              <div className="animate-panel-fade absolute right-0 top-full mt-2 w-[min(328px,calc(100vw-2rem))] rounded-2xl bg-white border border-slate-200/90 shadow-[0_18px_42px_-12px_rgba(15,23,42,0.28)] p-3.5 z-40 space-y-3.5">
                {/* Quick Actions: Scan & CSV */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setIsMenuOpen(false);
                      onOpenScan();
                    }}
                    className="min-h-[38px] px-3 py-1.5 rounded-xl border border-blue-200 bg-blue-50/80 hover:bg-blue-100/80 active:scale-[0.97] text-xs font-bold text-blue-800 flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5 text-blue-700 shrink-0" aria-hidden="true" />
                    <span>খাতা স্ক্যান</span>
                  </button>

                  {entries.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsMenuOpen(false);
                        onExportCsv();
                      }}
                      className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 active:scale-[0.97] text-xs font-semibold text-slate-700 flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>CSV ডাউনলোড</span>
                    </button>
                  )}
                </div>

                {/* Payment Status Filter */}
                <div className="space-y-1.5">
                  <p className="text-[11px] font-bold text-slate-500">টাকা পরিশোধের অবস্থা</p>
                  <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-xl">
                    <button
                      type="button"
                      onClick={() => setPaymentFilter('all')}
                      className={`min-h-[34px] px-1.5 py-1 rounded-lg text-[11px] font-semibold transition-all whitespace-nowrap cursor-pointer ${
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
                      className={`min-h-[34px] px-1.5 py-1 rounded-lg text-[11px] font-semibold transition-all whitespace-nowrap cursor-pointer ${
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
                      className={`min-h-[34px] px-1.5 py-1 rounded-lg text-[11px] font-semibold transition-all whitespace-nowrap cursor-pointer ${
                        paymentFilter === 'unpaid'
                          ? 'bg-amber-500 text-white shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      বাকি ({unpaidCount})
                    </button>
                  </div>
                </div>

                {/* Village Filter */}
                <div className="space-y-1.5">
                  <p className="text-[11px] font-bold text-slate-500">গ্রাম অনুযায়ী ফিল্টার</p>
                  <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto pr-0.5">
                    <button
                      type="button"
                      onClick={() => onVillageFilterChange('')}
                      className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-all cursor-pointer ${
                        selectedVillage === ''
                          ? 'bg-collection-gradient border-transparent text-white shadow-xs'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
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
                          className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-all cursor-pointer ${
                            active
                              ? 'bg-collection-gradient border-transparent text-white shadow-xs'
                              : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          {v}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Collector Filter */}
                <div className="space-y-1.5">
                  <p className="text-[11px] font-bold text-slate-500">আদায়কারী অনুযায়ী</p>
                  <select
                    aria-label="আদায়কারী অনুযায়ী ফিল্টার"
                    value={selectedCollector}
                    onChange={(e) => onCollectorFilterChange(e.target.value)}
                    className="w-full min-h-[38px] px-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-slate-50/70 text-slate-800 focus:outline-none focus:bg-white focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
                  >
                    <option value="">সকল আদায়কারী</option>
                    {allCollectors.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Footer Controls */}
                <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                  {hasFilters ? (
                    <button
                      type="button"
                      onClick={() => {
                        onSearchChange('');
                        onVillageFilterChange('');
                        onCollectorFilterChange('');
                        setPaymentFilter('all');
                        setIsMenuOpen(false);
                      }}
                      className="min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-semibold text-rose-600 hover:bg-rose-50 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>সব মুছুন</span>
                    </button>
                  ) : (
                    <span className="text-[11px] text-slate-400">ফিল্টার নির্বাচন করুন</span>
                  )}

                  <button
                    type="button"
                    onClick={() => setIsMenuOpen(false)}
                    className="min-h-[34px] px-3.5 py-1 rounded-lg bg-brand-gradient text-white text-xs font-bold cursor-pointer"
                  >
                    সম্পন্ন
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Slim Single-Row Search Bar */}
        <div className="relative">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="নাম, গ্রাম বা আদায়কারী খুঁজুন..."
            className="w-full h-[38px] pl-9 pr-3 text-base sm:text-sm rounded-xl border border-slate-200 bg-slate-50/70 text-slate-900 placeholder:text-slate-400 placeholder:text-xs sm:placeholder:text-sm focus:outline-none focus:bg-white focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
          />
        </div>

        {/* Active Filter Strip (Only visible when filtered via 3-dot menu) */}
        {hasMenuFilters && (
          <div className="flex items-center justify-between gap-2 rounded-lg bg-blue-50/70 border border-blue-200/70 px-2.5 py-1.5 text-[11px]">
            <span className="text-blue-800 font-semibold truncate">
              ফিল্টার: {activeFilterSummary.join(' · ')}
            </span>
            <button
              type="button"
              onClick={() => {
                onVillageFilterChange('');
                onCollectorFilterChange('');
                setPaymentFilter('all');
              }}
              className="text-blue-700 hover:text-rose-600 font-bold inline-flex items-center gap-0.5 shrink-0 cursor-pointer"
            >
              <X className="w-3 h-3" aria-hidden="true" />
              <span>মুছুন</span>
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
              const isDigitalPaid =
                entry.paid &&
                (entry.paymentMethod === 'bkash' || entry.paymentMethod === 'nagad');
              const paymentLabel =
                entry.paymentMethod === 'bkash'
                  ? 'বিকাশ'
                  : entry.paymentMethod === 'nagad'
                  ? 'নগদ'
                  : 'ক্যাশ';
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
                          entry.paid
                            ? entry.paymentMethod === 'bkash'
                              ? 'text-[#d12053]'
                              : entry.paymentMethod === 'nagad'
                              ? 'text-orange-600'
                              : 'text-rose-600'
                            : 'text-amber-700'
                        }`}
                      >
                        {entry.paid ? `পরিশোধিত · ${paymentLabel}` : 'বাকি'}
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
                      <span>
                        {entry.paid ? `প্রদান করেছেন (${paymentLabel})` : 'টাকা দিয়েছেন'}
                      </span>
                    </button>

                    {isDigitalPaid && (
                      <button
                        type="button"
                        onClick={() => onCopySms(entry)}
                        aria-label={`${entry.donorName} এর কনফার্মেশন SMS কপি`}
                        className={`min-h-[40px] px-2.5 flex items-center justify-center gap-1 rounded-xl border text-xs font-bold active:scale-[0.95] transition-all cursor-pointer shrink-0 ${
                          entry.paymentMethod === 'bkash'
                            ? 'border-pink-200 bg-pink-50 text-[#d12053] hover:bg-pink-100'
                            : 'border-orange-200 bg-orange-50 text-orange-700 hover:bg-orange-100'
                        }`}
                      >
                        <MessageSquareText className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>SMS</span>
                      </button>
                    )}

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
                  const isDigitalPaid =
                    entry.paid &&
                    (entry.paymentMethod === 'bkash' || entry.paymentMethod === 'nagad');
                  const paymentLabel =
                    entry.paymentMethod === 'bkash'
                      ? 'বিকাশ'
                      : entry.paymentMethod === 'nagad'
                      ? 'নগদ'
                      : 'ক্যাশ';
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
                          <span>
                            {entry.paid ? `প্রদান করেছেন (${paymentLabel})` : 'টাকা দিয়েছেন'}
                          </span>
                        </button>
                      </td>
                      <td className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {isDigitalPaid && (
                            <button
                              type="button"
                              onClick={() => onCopySms(entry)}
                              aria-label={`${entry.donorName} এর কনফার্মেশন SMS কপি`}
                              title="বিকাশ/নগদ কনফার্মেশন SMS কপি করুন"
                              className={`min-h-[36px] px-2.5 inline-flex items-center justify-center gap-1 rounded-lg border text-xs font-bold active:scale-[0.95] transition-all cursor-pointer mr-0.5 ${
                                entry.paymentMethod === 'bkash'
                                  ? 'border-pink-200 bg-pink-50 text-[#d12053] hover:bg-pink-100'
                                  : 'border-orange-200 bg-orange-50 text-orange-700 hover:bg-orange-100'
                              }`}
                            >
                              <MessageSquareText className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>SMS</span>
                            </button>
                          )}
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
