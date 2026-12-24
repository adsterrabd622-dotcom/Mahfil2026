import React, { useState } from 'react';
import { RotateCcw, Loader2, X, CalendarDays, Check } from 'lucide-react';
import { DonationEntry } from '../types';
import {
  dateKeyToTimestamp,
  formatDateKeyBangla,
  formatPaidDateTimeCompact,
  formatTaka,
  getLocalDateKey,
  getTodayAndYesterdayKeys,
} from '../utils/format';

interface UndoPaidModalProps {
  entry: DonationEntry;
  onConfirmUndo: () => Promise<void>;
  onUpdatePaidDate: (newPaidAtMs: number) => Promise<void>;
  onCancel: () => void;
  isProcessing: boolean;
}

export const UndoPaidModal: React.FC<UndoPaidModalProps> = ({
  entry,
  onConfirmUndo,
  onUpdatePaidDate,
  onCancel,
  isProcessing,
}) => {
  const combinedTotal = entry.amount + (Number(entry.workAmount) || 0);
  const { todayKey, yesterdayKey } = getTodayAndYesterdayKeys();
  const initialDateKey =
    typeof entry.paidAtMs === 'number' && entry.paidAtMs > 0
      ? getLocalDateKey(entry.paidAtMs)
      : todayKey;

  const [selectedDateKey, setSelectedDateKey] = useState<string>(initialDateKey);

  const hasCurrentPaidDate =
    typeof entry.paidAtMs === 'number' && entry.paidAtMs > 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 bg-stone-950/50 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="animate-modal-enter bg-white w-full max-w-sm rounded-2xl border border-stone-200 p-5 shadow-lg space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
              <CalendarDays className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-bold text-stone-900 truncate">
                {entry.donorName}
              </h3>
              <p className="text-xs font-num font-bold text-emerald-700">
                {formatTaka(combinedTotal)} ·{' '}
                {hasCurrentPaidDate
                  ? formatPaidDateTimeCompact(entry)
                  : 'আগের পরিশোধ (তারিখ দেওয়া নেই)'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={isProcessing}
            aria-label="বন্ধ করুন"
            className="min-h-[36px] min-w-[36px] -mr-1.5 -mt-1.5 flex items-center justify-center rounded-lg text-stone-500 hover:bg-stone-100 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Quick Update Payment Date Section */}
        <div className="rounded-xl bg-emerald-50/70 border border-emerald-200/80 p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-emerald-900">
              কনফার্ম / পরিশোধের তারিখ ঠিক করুন
            </span>
            <span className="text-[11px] font-semibold text-emerald-700">
              {selectedDateKey === todayKey
                ? 'আজকে'
                : selectedDateKey === yesterdayKey
                ? 'গতকাল'
                : formatDateKeyBangla(selectedDateKey)}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={isProcessing}
              onClick={() => setSelectedDateKey(todayKey)}
              className={`h-8 px-2.5 rounded-lg text-xs font-bold border transition-all cursor-pointer shrink-0 ${
                selectedDateKey === todayKey
                  ? 'bg-emerald-600 border-emerald-600 text-white'
                  : 'bg-white border-emerald-200 text-emerald-800 hover:bg-emerald-100/70'
              }`}
            >
              আজকে
            </button>
            <button
              type="button"
              disabled={isProcessing}
              onClick={() => setSelectedDateKey(yesterdayKey)}
              className={`h-8 px-2.5 rounded-lg text-xs font-bold border transition-all cursor-pointer shrink-0 ${
                selectedDateKey === yesterdayKey
                  ? 'bg-indigo-600 border-indigo-600 text-white'
                  : 'bg-white border-emerald-200 text-stone-700 hover:bg-indigo-50'
              }`}
            >
              গতকাল
            </button>
            <input
              type="date"
              max={todayKey}
              value={selectedDateKey}
              onChange={(e) => {
                if (e.target.value) setSelectedDateKey(e.target.value);
              }}
              disabled={isProcessing}
              className="flex-1 min-w-0 h-8 px-2 text-xs font-semibold rounded-lg border border-emerald-200 bg-white text-stone-800 focus:outline-none focus:border-emerald-600"
            />
          </div>

          <button
            type="button"
            disabled={isProcessing}
            onClick={() => void onUpdatePaidDate(dateKeyToTimestamp(selectedDateKey))}
            className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-60 cursor-pointer transition-all"
          >
            {isProcessing ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>এই তারিখে সেভ করুন</span>
          </button>
        </div>

        {/* Undo Paid Section */}
        <div className="pt-2 border-t border-stone-200/80 space-y-2.5">
          <p className="text-xs text-stone-600 leading-relaxed flex items-start gap-1.5">
            <RotateCcw className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              টাকা প্রদান চিহ্নটি কি ভুলে চাপ লেগেছে? বাতিল করে আবার <strong>বাকি</strong> তালিকায় নিতে চাইলে নিচে ক্লিক করুন।
            </span>
          </p>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              disabled={isProcessing}
              onClick={onCancel}
              className="min-h-[40px] px-4 py-1.5 rounded-xl border border-stone-300 text-xs font-semibold text-stone-700 hover:bg-stone-50 cursor-pointer"
            >
              বন্ধ করুন
            </button>
            <button
              type="button"
              disabled={isProcessing}
              onClick={() => void onConfirmUndo()}
              className="min-h-[40px] px-4 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
            >
              {isProcessing ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  <span>অপেক্ষা...</span>
                </>
              ) : (
                <span>পরিশোধ বাতিল (বাকি)</span>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
