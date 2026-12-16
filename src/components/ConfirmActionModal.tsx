import React from 'react';
import { AlertTriangle, Loader2, X } from 'lucide-react';
import { DonationEntry } from '../types';
import { formatTaka } from '../utils/format';

interface ConfirmActionModalProps {
  entry: DonationEntry;
  onConfirm: () => Promise<void>;
  onCancel: () => void;
  isProcessing: boolean;
}

export const ConfirmActionModal: React.FC<ConfirmActionModalProps> = ({
  entry,
  onConfirm,
  onCancel,
  isProcessing,
}) => {
  const combinedTotal = entry.amount + (Number(entry.workAmount) || 0);

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 bg-stone-950/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div className="animate-sheet-enter bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl border border-stone-200 p-6 shadow-lg space-y-5">
        <div className="w-10 h-1 bg-stone-300 rounded-full mx-auto -mt-2 mb-1 sm:hidden" aria-hidden="true" />
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-red-50 text-red-700 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-base font-bold text-stone-900">
                এন্ট্রি মুছে ফেলবেন?
              </h3>
              <p className="text-xs text-stone-500">
                {entry.syncedToSheet && entry.rowNumber
                  ? 'এই এন্ট্রিটি অ্যাপ এবং Google Sheet উভয় জায়গা থেকে মুছে যাবে'
                  : 'এই এন্ট্রিটি অ্যাপের তালিকা থেকে স্থায়ীভাবে মুছে যাবে'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={isProcessing}
            aria-label="বন্ধ করুন"
            className="min-h-[44px] min-w-[44px] -mr-2 -mt-2 flex items-center justify-center rounded-xl text-stone-500 hover:bg-stone-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="rounded-xl bg-stone-50 border border-stone-200 p-4 space-y-1.5 text-sm">
          <div className="flex justify-between gap-2">
            <span className="text-stone-500">দাতার নাম:</span>
            <span className="font-semibold text-stone-900">{entry.donorName}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-stone-500">গ্রাম:</span>
            <span className="font-medium text-stone-800">{entry.village}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-stone-500">আদায়কারী:</span>
            <span className="font-medium text-stone-800">{entry.collector}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-stone-500">মোট টাকা:</span>
            <span className="font-num font-bold text-red-700">{formatTaka(combinedTotal)}</span>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={isProcessing}
            onClick={onCancel}
            className="min-h-[46px] px-4 py-2 rounded-xl border border-stone-300 text-sm font-semibold text-stone-700 hover:bg-stone-50 cursor-pointer"
          >
            বাতিল
          </button>
          <button
            type="button"
            disabled={isProcessing}
            onClick={() => void onConfirm()}
            className="min-h-[46px] px-5 py-2 rounded-xl bg-red-700 hover:bg-red-800 text-white text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-60 cursor-pointer"
          >
            {isProcessing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>মুছে ফেলা হচ্ছে...</span>
              </>
            ) : (
              <span>নিশ্চিত মুছুন</span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
