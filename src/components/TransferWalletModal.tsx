import React, { useState } from 'react';
import { ArrowRightLeft, Banknote, Smartphone, X, Check, Loader2 } from 'lucide-react';
import { formatTaka, parseAmount } from '../utils/format';

interface TransferWalletModalProps {
  initialFrom?: 'bkash' | 'nagad';
  bkashBalance: number;
  nagadBalance: number;
  onTransfer: (
    fromMethod: 'bkash' | 'nagad',
    amount: number,
    note: string
  ) => Promise<void> | void;
  onClose: () => void;
}

export const TransferWalletModal: React.FC<TransferWalletModalProps> = ({
  initialFrom,
  bkashBalance,
  nagadBalance,
  onTransfer,
  onClose,
}) => {
  const defaultFrom: 'bkash' | 'nagad' =
    initialFrom || (bkashBalance > 0 ? 'bkash' : nagadBalance > 0 ? 'nagad' : 'bkash');

  const [fromMethod, setFromMethod] = useState<'bkash' | 'nagad'>(defaultFrom);
  const available = fromMethod === 'bkash' ? bkashBalance : nagadBalance;

  const [amountInput, setAmountInput] = useState(() =>
    available > 0 ? String(available) : ''
  );
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleMethodSwitch = (next: 'bkash' | 'nagad') => {
    setFromMethod(next);
    const nextAvail = next === 'bkash' ? bkashBalance : nagadBalance;
    setAmountInput(nextAvail > 0 ? String(nextAvail) : '');
    setError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = parseAmount(amountInput);

    if (available <= 0) {
      setError(
        `${fromMethod === 'bkash' ? 'বিকাশে' : 'নগদে'} কোনো টাকা অবশিষ্ট নেই।`
      );
      return;
    }
    if (numericAmount <= 0) {
      setError('সঠিক টাকার পরিমাণ লিখুন।');
      return;
    }
    if (numericAmount > available) {
      setError(
        `সর্বোচ্চ ${formatTaka(available)} পর্যন্ত ক্যাশে ট্রান্সফার করা যাবে।`
      );
      return;
    }

    setError('');
    setIsSubmitting(true);
    try {
      await onTransfer(fromMethod, numericAmount, note.trim());
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="transfer-wallet-title"
      className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div className="animate-sheet-enter bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-xl space-y-4">
        <div className="w-10 h-1 bg-slate-300 rounded-full mx-auto -mt-2 mb-1 sm:hidden" aria-hidden="true" />

        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-brand-gradient text-white flex items-center justify-center shrink-0">
              <ArrowRightLeft className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h3 id="transfer-wallet-title" className="text-base font-bold text-slate-900">
                ক্যাশে টাকা ট্রান্সফার
              </h3>
              <p className="text-xs text-slate-500">
                বিকাশ বা নগদ থেকে ক্যাশ আউট করে হাতে নগদে আনুন
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="বন্ধ করুন"
            className="min-h-[40px] min-w-[40px] -mr-2 -mt-2 flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          {/* Source Wallet Toggle */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => handleMethodSwitch('bkash')}
              className={`p-3 rounded-xl border text-left transition-all active:scale-[0.98] cursor-pointer ${
                fromMethod === 'bkash'
                  ? 'bg-gradient-to-br from-[#d12053] to-[#e2136e] border-transparent text-white shadow-sm'
                  : 'bg-slate-50 border-slate-200 text-slate-800 hover:bg-rose-50/60'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs font-bold">বিকাশ → ক্যাশ</span>
                <Smartphone className="w-3.5 h-3.5 shrink-0 opacity-85" aria-hidden="true" />
              </div>
              <p
                className={`mt-1 font-num text-base font-extrabold ${
                  fromMethod === 'bkash' ? 'text-white' : 'text-[#d12053]'
                }`}
              >
                {formatTaka(bkashBalance)}
              </p>
            </button>

            <button
              type="button"
              onClick={() => handleMethodSwitch('nagad')}
              className={`p-3 rounded-xl border text-left transition-all active:scale-[0.98] cursor-pointer ${
                fromMethod === 'nagad'
                  ? 'bg-gradient-to-br from-orange-600 to-amber-500 border-transparent text-white shadow-sm'
                  : 'bg-slate-50 border-slate-200 text-slate-800 hover:bg-orange-50/60'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs font-bold">নগদ → ক্যাশ</span>
                <Smartphone className="w-3.5 h-3.5 shrink-0 opacity-85" aria-hidden="true" />
              </div>
              <p
                className={`mt-1 font-num text-base font-extrabold ${
                  fromMethod === 'nagad' ? 'text-white' : 'text-orange-600'
                }`}
              >
                {formatTaka(nagadBalance)}
              </p>
            </button>
          </div>

          {/* Amount Input */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <label
                htmlFor="transfer-amount-input"
                className="text-xs font-semibold text-slate-700"
              >
                ট্রান্সফারের পরিমাণ (টাকা)
              </label>
              {available > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setAmountInput(String(available));
                    setError('');
                  }}
                  className="text-[11px] font-bold text-blue-700 hover:underline cursor-pointer"
                >
                  পুরো {formatTaka(available)} নিন
                </button>
              )}
            </div>
            <input
              id="transfer-amount-input"
              type="text"
              inputMode="numeric"
              value={amountInput}
              onChange={(e) => {
                setAmountInput(e.target.value);
                setError('');
              }}
              placeholder="কত টাকা ক্যাশে আনবেন"
              className="w-full min-h-[44px] px-3.5 py-2 text-base font-num font-bold rounded-xl border border-slate-200 bg-slate-50/70 text-slate-900 focus:outline-none focus:bg-white focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
            />
          </div>

          {/* Optional Note */}
          <div>
            <label
              htmlFor="transfer-note-input"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              বিবরণ / নোট (ঐচ্ছিক)
            </label>
            <input
              id="transfer-note-input"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="যেমন: এজেন্ট থেকে ক্যাশ আউট"
              className="w-full min-h-[40px] px-3 py-2 text-sm rounded-xl border border-slate-200 bg-slate-50/70 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
            />
          </div>

          {error && (
            <p role="alert" className="text-xs font-semibold text-rose-600 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
              {error}
            </p>
          )}

          {/* Actions */}
          <div className="pt-1 flex items-center justify-end gap-2.5">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              বাতিল
            </button>
            <button
              type="submit"
              disabled={isSubmitting || available <= 0}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-brand-gradient hover:opacity-95 text-white text-sm font-bold inline-flex items-center gap-1.5 shadow-sm disabled:opacity-50 active:scale-[0.98] transition-all cursor-pointer"
            >
              {isSubmitting ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Banknote className="w-4 h-4" aria-hidden="true" />
              )}
              <span>ক্যাশে আনুন</span>
              <Check className="w-3.5 h-3.5 opacity-80" aria-hidden="true" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
