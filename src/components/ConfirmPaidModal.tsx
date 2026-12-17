import React, { useState } from 'react';
import {
  Banknote,
  Smartphone,
  Check,
  X,
  MessageSquareText,
  Loader2,
} from 'lucide-react';
import { DonationEntry, PaymentMethod } from '../types';
import { formatTaka } from '../utils/format';

interface ConfirmPaidModalProps {
  entry: DonationEntry;
  onConfirm: (
    method: PaymentMethod,
    paymentRef: string,
    openSmsAfter: boolean
  ) => Promise<void> | void;
  onCancel: () => void;
  isProcessing?: boolean;
}

export const ConfirmPaidModal: React.FC<ConfirmPaidModalProps> = ({
  entry,
  onConfirm,
  onCancel,
  isProcessing = false,
}) => {
  const [method, setMethod] = useState<PaymentMethod>('cash');
  const [paymentRef, setPaymentRef] = useState('');

  const combinedTotal = entry.amount + (Number(entry.workAmount) || 0);
  const isDigital = method === 'bkash' || method === 'nagad';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-paid-title"
      className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div className="animate-sheet-enter bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-xl space-y-4">
        <div className="w-10 h-1 bg-slate-300 rounded-full mx-auto -mt-2 mb-1 sm:hidden" aria-hidden="true" />

        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 id="confirm-paid-title" className="text-base font-bold text-slate-900">
              টাকা পরিশোধের মাধ্যম
            </h3>
            <p className="text-xs text-slate-500 mt-0.5 truncate">
              <strong className="text-rose-600">{entry.donorName}</strong>
              <span className="mx-1.5" aria-hidden="true">·</span>
              <span className="font-num font-bold text-blue-700">{formatTaka(combinedTotal)}</span>
            </p>
          </div>

          <button
            type="button"
            onClick={onCancel}
            disabled={isProcessing}
            aria-label="বন্ধ করুন"
            className="min-h-[40px] min-w-[40px] -mr-2 -mt-2 flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Payment Method Options (Cash Default) */}
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            disabled={isProcessing}
            onClick={() => setMethod('cash')}
            className={`min-h-[54px] px-2 py-2 rounded-xl border text-xs font-bold flex flex-col items-center justify-center gap-1 transition-all active:scale-95 cursor-pointer ${
              method === 'cash'
                ? 'bg-brand-gradient border-transparent text-white shadow-sm'
                : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Banknote className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>ক্যাশ (Cash)</span>
          </button>

          <button
            type="button"
            disabled={isProcessing}
            onClick={() => setMethod('bkash')}
            className={`min-h-[54px] px-2 py-2 rounded-xl border text-xs font-bold flex flex-col items-center justify-center gap-1 transition-all active:scale-95 cursor-pointer ${
              method === 'bkash'
                ? 'bg-gradient-to-r from-[#d12053] to-[#e2136e] border-transparent text-white shadow-sm'
                : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-rose-50/70'
            }`}
          >
            <Smartphone className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>বিকাশ (bKash)</span>
          </button>

          <button
            type="button"
            disabled={isProcessing}
            onClick={() => setMethod('nagad')}
            className={`min-h-[54px] px-2 py-2 rounded-xl border text-xs font-bold flex flex-col items-center justify-center gap-1 transition-all active:scale-95 cursor-pointer ${
              method === 'nagad'
                ? 'bg-gradient-to-r from-orange-600 to-amber-500 border-transparent text-white shadow-sm'
                : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-orange-50/70'
            }`}
          >
            <Smartphone className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>নগদ (Nagad)</span>
          </button>
        </div>

        {/* Optional TrxID / Sender digits for bKash or Nagad */}
        {isDigital && (
          <div className="animate-panel-fade space-y-1.5">
            <label
              htmlFor="paid-ref-input"
              className="block text-xs font-semibold text-slate-700"
            >
              {method === 'bkash' ? 'বিকাশ' : 'নগদ'} নম্বর / TrxID (ঐচ্ছিক)
            </label>
            <input
              id="paid-ref-input"
              type="text"
              value={paymentRef}
              onChange={(e) => setPaymentRef(e.target.value)}
              placeholder="যেমন: শেষ ৪ ডিজিট 4589 বা TrxID..."
              className="w-full min-h-[42px] px-3 py-2 text-sm rounded-xl border border-slate-200 bg-slate-50/70 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
            />
            <p className="text-[11px] text-slate-500">
              {method === 'bkash' ? 'বিকাশ' : 'নগদ'} দিলে তালিকায় কনফার্মেশন SMS অপশন দেখাবে।
            </p>
          </div>
        )}

        {/* Action Buttons */}
        <div className="pt-1 flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            disabled={isProcessing}
            onClick={onCancel}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            বাতিল
          </button>

          {isDigital ? (
            <button
              type="button"
              disabled={isProcessing}
              onClick={() => void onConfirm(method, paymentRef.trim(), true)}
              className={`min-h-[44px] px-5 py-2 rounded-xl text-white text-sm font-bold inline-flex items-center gap-1.5 shadow-sm active:scale-[0.98] transition-all cursor-pointer ${
                method === 'bkash'
                  ? 'bg-gradient-to-r from-[#d12053] to-[#e2136e]'
                  : 'bg-gradient-to-r from-orange-600 to-amber-500'
              }`}
            >
              {isProcessing ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <MessageSquareText className="w-4 h-4" aria-hidden="true" />
              )}
              <span>সেভ ও SMS কপি</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={isProcessing}
              onClick={() => void onConfirm('cash', '', false)}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-brand-gradient hover:opacity-95 text-white text-sm font-bold inline-flex items-center gap-1.5 shadow-sm active:scale-[0.98] transition-all cursor-pointer"
            >
              {isProcessing ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Check className="w-4 h-4" aria-hidden="true" />
              )}
              <span>সেভ করুন (ক্যাশ)</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
