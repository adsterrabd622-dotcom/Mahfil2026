import React from 'react';
import { RotateCcw, Loader2, X } from 'lucide-react';
import { DonationEntry } from '../types';
import { formatTaka } from '../utils/format';

interface UndoPaidModalProps {
  entry: DonationEntry;
  onConfirmUndo: () => Promise<void>;
  onCancel: () => void;
  isProcessing: boolean;
}

export const UndoPaidModal: React.FC<UndoPaidModalProps> = ({
  entry,
  onConfirmUndo,
  onCancel,
  isProcessing,
}) => {
  const combinedTotal = entry.amount + (Number(entry.workAmount) || 0);

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 bg-stone-950/50 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="animate-modal-enter bg-white w-full max-w-xs sm:max-w-sm rounded-2xl border border-stone-200 p-5 shadow-lg space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
            </div>
            <h3 className="text-base font-bold text-stone-900">
              ভুলে চাপ লেগেছে?
            </h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={isProcessing}
            aria-label="বন্ধ করুন"
            className="min-h-[36px] min-w-[36px] -mr-1.5 -mt-1.5 flex items-center justify-center rounded-lg text-stone-500 hover:bg-stone-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-sm text-stone-600 leading-relaxed">
          <strong className="text-red-700">{entry.donorName}</strong>{' '}
          (<span className="font-num font-bold text-red-700">{formatTaka(combinedTotal)}</span>)
          -এর <strong className="text-stone-900">টাকা প্রদান করেছেন</strong> চিহ্নটি কি ভুলে চাপ লেগেছে? বাতিল করতে <strong className="text-stone-900">ওকে</strong> দিন।
        </p>

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            disabled={isProcessing}
            onClick={onCancel}
            className="min-h-[42px] px-4 py-2 rounded-xl border border-stone-300 text-sm font-semibold text-stone-700 hover:bg-stone-50 cursor-pointer"
          >
            না
          </button>
          <button
            type="button"
            disabled={isProcessing}
            onClick={() => void onConfirmUndo()}
            className="min-h-[42px] px-5 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-sm font-bold inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
          >
            {isProcessing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>অপেক্ষা...</span>
              </>
            ) : (
              <span>ওকে</span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
