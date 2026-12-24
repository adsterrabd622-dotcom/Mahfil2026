import React, { useState } from 'react';
import {
  Banknote,
  Smartphone,
  Check,
  X,
  MessageSquareText,
  Loader2,
  AlertCircle,
  RotateCcw,
  CalendarDays,
} from 'lucide-react';
import { DonationEntry, PaymentMethod } from '../types';
import {
  dateKeyToTimestamp,
  formatDateKeyBangla,
  formatTaka,
  getTodayAndYesterdayKeys,
  normalizeDigits,
  parseAmount,
} from '../utils/format';

interface ConfirmPaidModalProps {
  entry: DonationEntry;
  onConfirm: (
    method: PaymentMethod,
    paymentRef: string,
    openSmsAfter: boolean,
    paidAmount: number,
    paidWorkAmount: number,
    paidAtMs: number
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
  const originalAmount = entry.amount || 0;
  const originalWorkAmount = Number(entry.workAmount) || 0;
  const originalTotal = originalAmount + originalWorkAmount;
  const hasWorkAmount = originalWorkAmount > 0;

  const { todayKey, yesterdayKey } = getTodayAndYesterdayKeys();

  const [method, setMethod] = useState<PaymentMethod>('cash');
  const [paymentRef, setPaymentRef] = useState('');
  const [paidDateKey, setPaidDateKey] = useState<string>(todayKey);
  const [amountInput, setAmountInput] = useState<string>(
    originalAmount > 0 ? String(originalAmount) : ''
  );
  const [workAmountInput, setWorkAmountInput] = useState<string>(
    originalWorkAmount > 0 ? String(originalWorkAmount) : ''
  );
  const [error, setError] = useState<string | null>(null);

  const parsedAmount = parseAmount(amountInput);
  const parsedWorkAmount = parseAmount(workAmountInput);
  const liveTotal = parsedAmount + parsedWorkAmount;
  const isAmountChanged =
    parsedAmount !== originalAmount || parsedWorkAmount !== originalWorkAmount;
  const isDigital = method === 'bkash' || method === 'nagad';

  const dateHumanLabel =
    paidDateKey === todayKey
      ? `আজকে (${formatDateKeyBangla(todayKey)})`
      : paidDateKey === yesterdayKey
      ? `গতকাল (${formatDateKeyBangla(yesterdayKey)})`
      : formatDateKeyBangla(paidDateKey);

  const handleResetAmounts = () => {
    setAmountInput(originalAmount > 0 ? String(originalAmount) : '');
    setWorkAmountInput(originalWorkAmount > 0 ? String(originalWorkAmount) : '');
    setError(null);
  };

  const handleSubmit = (openSmsAfter: boolean) => {
    if (parsedAmount <= 0 && parsedWorkAmount <= 0) {
      setError('কত টাকা দিয়েছেন তা সঠিকভাবে লিখুন।');
      return;
    }
    setError(null);
    const chosenPaidAtMs = dateKeyToTimestamp(paidDateKey || todayKey);
    void onConfirm(
      method,
      method === 'cash' ? '' : paymentRef.trim(),
      openSmsAfter,
      parsedAmount,
      parsedWorkAmount,
      chosenPaidAtMs
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-paid-title"
      className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div className="animate-sheet-enter bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-xl space-y-4 max-h-[92vh] overflow-y-auto">
        <div className="w-10 h-1 bg-slate-300 rounded-full mx-auto -mt-2 mb-1 sm:hidden" aria-hidden="true" />

        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 id="confirm-paid-title" className="text-base font-bold text-slate-900">
              টাকা পরিশোধ নিশ্চিত করুন
            </h3>
            <p className="text-xs text-slate-500 mt-0.5 truncate">
              <strong className="text-rose-600">{entry.donorName}</strong>
              <span className="mx-1.5" aria-hidden="true">·</span>
              <span>{entry.village}</span>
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

        {/* Editable Amount Given */}
        <div className="rounded-xl bg-slate-50/90 border border-slate-200/80 p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="paid-amount-input"
              className="text-xs font-bold text-slate-800"
            >
              কত টাকা দিয়েছেন?
            </label>
            {isAmountChanged ? (
              <button
                type="button"
                disabled={isProcessing}
                onClick={handleResetAmounts}
                className="text-[11px] font-semibold text-blue-700 hover:text-blue-900 inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                <span>আগের পরিমাণ ({formatTaka(originalTotal)})</span>
              </button>
            ) : (
              <span className="text-[11px] text-slate-500">
                নির্ধারিত: <strong className="font-num text-slate-700">{formatTaka(originalTotal)}</strong>
              </span>
            )}
          </div>

          <div className={`grid gap-2.5 ${hasWorkAmount ? 'grid-cols-2' : 'grid-cols-1'}`}>
            <div className="space-y-1">
              {hasWorkAmount && (
                <label
                  htmlFor="paid-amount-input"
                  className="block text-[11px] font-semibold text-slate-600"
                >
                  মাহফিল চাঁদা
                </label>
              )}
              <div className="relative">
                <span
                  aria-hidden="true"
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-base font-bold text-blue-600 select-none"
                >
                  ৳
                </span>
                <input
                  id="paid-amount-input"
                  type="text"
                  inputMode="numeric"
                  value={amountInput}
                  onChange={(e) => {
                    setAmountInput(normalizeDigits(e.target.value).replace(/[^0-9]/g, ''));
                    setError(null);
                  }}
                  placeholder="0"
                  disabled={isProcessing}
                  autoFocus
                  className="w-full h-11 pl-8 pr-3 text-lg font-num font-extrabold rounded-xl border border-slate-200 bg-white text-slate-900 placeholder:text-slate-300 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
                />
              </div>
            </div>

            {hasWorkAmount && (
              <div className="space-y-1">
                <label
                  htmlFor="paid-work-amount-input"
                  className="block text-[11px] font-semibold text-slate-600"
                >
                  কাজের টাকা
                </label>
                <div className="relative">
                  <span
                    aria-hidden="true"
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-base font-bold text-emerald-600 select-none"
                  >
                    ৳
                  </span>
                  <input
                    id="paid-work-amount-input"
                    type="text"
                    inputMode="numeric"
                    value={workAmountInput}
                    onChange={(e) => {
                      setWorkAmountInput(
                        normalizeDigits(e.target.value).replace(/[^0-9]/g, '')
                      );
                      setError(null);
                    }}
                    placeholder="0"
                    disabled={isProcessing}
                    className="w-full h-11 pl-8 pr-3 text-lg font-num font-extrabold rounded-xl border border-slate-200 bg-white text-slate-900 placeholder:text-slate-300 focus:outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15"
                  />
                </div>
              </div>
            )}
          </div>

          {hasWorkAmount && (
            <div className="flex items-center justify-between pt-0.5 text-xs">
              <span className="text-slate-500 font-medium">মোট জমা হবে:</span>
              <span className="font-num font-extrabold text-emerald-700 text-sm">
                {formatTaka(liveTotal)}
              </span>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="flex items-center gap-1.5 text-xs font-semibold text-rose-700 pt-0.5"
            >
              <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}
        </div>

        {/* Confirmation Date Selector (Defaults to Today — never old entry creation date) */}
        <div className="rounded-xl bg-emerald-50/75 border border-emerald-200/80 p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="paid-date-input"
              className="text-xs font-bold text-emerald-900 inline-flex items-center gap-1.5"
            >
              <CalendarDays className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
              <span>টাকা নেওয়ার তারিখ</span>
            </label>
            <span className="text-[11px] font-bold text-emerald-700 truncate">
              {dateHumanLabel}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={isProcessing}
              onClick={() => setPaidDateKey(todayKey)}
              className={`h-9 px-3 rounded-lg text-xs font-bold border transition-all cursor-pointer shrink-0 ${
                paidDateKey === todayKey
                  ? 'bg-emerald-600 border-emerald-600 text-white shadow-xs'
                  : 'bg-white border-emerald-200 text-emerald-800 hover:bg-emerald-100/70'
              }`}
            >
              আজকে
            </button>
            <button
              type="button"
              disabled={isProcessing}
              onClick={() => setPaidDateKey(yesterdayKey)}
              className={`h-9 px-3 rounded-lg text-xs font-bold border transition-all cursor-pointer shrink-0 ${
                paidDateKey === yesterdayKey
                  ? 'bg-indigo-600 border-indigo-600 text-white shadow-xs'
                  : 'bg-white border-emerald-200 text-slate-700 hover:bg-indigo-50'
              }`}
            >
              গতকাল
            </button>
            <input
              id="paid-date-input"
              type="date"
              max={todayKey}
              value={paidDateKey}
              onChange={(e) => {
                if (e.target.value) setPaidDateKey(e.target.value);
              }}
              disabled={isProcessing}
              className="flex-1 min-w-0 h-9 px-2.5 text-xs font-semibold rounded-lg border border-emerald-200 bg-white text-slate-800 focus:outline-none focus:border-emerald-600"
            />
          </div>
        </div>

        {/* Payment Method Options (Cash Default) */}
        <div className="space-y-1.5">
          <span className="block text-xs font-semibold text-slate-700">
            পরিশোধের মাধ্যম
          </span>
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
              onClick={() => handleSubmit(true)}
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
              onClick={() => handleSubmit(false)}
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
