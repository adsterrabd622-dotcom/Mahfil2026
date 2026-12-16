import React, { useState } from 'react';
import { X, Check, Loader2, AlertCircle } from 'lucide-react';
import { DonationEntry, PRESET_VILLAGES } from '../types';
import { formatTaka, normalizeDigits, parseAmount } from '../utils/format';

interface EditEntryModalProps {
  entry: DonationEntry;
  onConfirmUpdate: (updated: DonationEntry) => Promise<void>;
  onClose: () => void;
  isUpdating: boolean;
}

export const EditEntryModal: React.FC<EditEntryModalProps> = ({
  entry,
  onConfirmUpdate,
  onClose,
  isUpdating,
}) => {
  const [donorName, setDonorName] = useState(entry.donorName);
  const [village, setVillage] = useState(entry.village);
  const [customVillage, setCustomVillage] = useState(
    (PRESET_VILLAGES as readonly string[]).includes(entry.village) ? '' : entry.village
  );
  const [amountInput, setAmountInput] = useState(String(entry.amount));
  const [workAmountInput, setWorkAmountInput] = useState(
    entry.workAmount ? String(entry.workAmount) : ''
  );
  const [collector, setCollector] = useState(entry.collector);
  const [note, setNote] = useState(entry.note);
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState<'edit' | 'confirm'>('edit');

  const finalVillage = customVillage.trim() || village.trim();
  const finalAmount = parseAmount(amountInput);
  const finalWorkAmount = parseAmount(workAmountInput);

  const handleReviewStep = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!donorName.trim()) {
      setError('দাতার নাম লিখুন।');
      return;
    }
    if (!finalVillage) {
      setError('গ্রাম নির্বাচন বা টাইপ করুন।');
      return;
    }
    if (finalAmount <= 0 && finalWorkAmount <= 0) {
      setError('সঠিক টাকার পরিমাণ লিখুন।');
      return;
    }
    setStep('confirm');
  };

  const finalCollector = collector.trim() || 'কমেটি';

  const handleConfirm = async () => {
    await onConfirmUpdate({
      ...entry,
      donorName: donorName.trim(),
      village: finalVillage,
      amount: finalAmount,
      workAmount: finalWorkAmount,
      collector: finalCollector,
      note: note.trim(),
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 bg-stone-950/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div className="animate-sheet-enter bg-white w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl border border-stone-200 max-h-[92vh] overflow-y-auto p-6 shadow-lg">
        <div className="w-10 h-1 bg-stone-300 rounded-full mx-auto mb-3 sm:hidden" aria-hidden="true" />
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-stone-200">
          <h3 className="text-lg font-bold text-stone-900">
            {step === 'edit' ? 'তথ্য সম্পাদনা করুন' : 'গুগল শিট আপডেট নিশ্চিত করুন'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            disabled={isUpdating}
            aria-label="বন্ধ করুন"
            className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-stone-500 hover:bg-stone-100 hover:text-stone-900 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {step === 'edit' ? (
          <form onSubmit={handleReviewStep} className="mt-4 space-y-4">
            {error && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-sm text-red-800"
              >
                <AlertCircle className="w-4 h-4 shrink-0 text-red-600" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="edit-donor" className="block text-sm font-semibold text-stone-800">
                দাতার নাম
              </label>
              <input
                id="edit-donor"
                type="text"
                value={donorName}
                onChange={(e) => setDonorName(e.target.value)}
                className="w-full min-h-[46px] px-3.5 py-2 text-sm rounded-xl border border-stone-300 focus:outline-none focus:border-emerald-700"
              />
            </div>

            <div className="space-y-2">
              <label htmlFor="edit-village" className="block text-sm font-semibold text-stone-800">
                গ্রাম
              </label>
              <div className="grid grid-cols-2 gap-2">
                {PRESET_VILLAGES.map((preset) => {
                  const active = village === preset && !customVillage.trim();
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        setVillage(preset);
                        setCustomVillage('');
                      }}
                      className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-semibold border flex items-center justify-center gap-1 cursor-pointer ${
                        active
                          ? 'bg-emerald-800 border-emerald-800 text-white'
                          : 'bg-stone-50 border-stone-200 text-stone-800 hover:bg-stone-100'
                      }`}
                    >
                      {active && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                      <span>{preset}</span>
                    </button>
                  );
                })}
              </div>
              <input
                id="edit-village"
                type="text"
                value={customVillage}
                onChange={(e) => {
                  setCustomVillage(e.target.value);
                  if (e.target.value.trim()) setVillage(e.target.value.trim());
                }}
                placeholder="অন্য গ্রাম হলে এখানে লিখুন..."
                className="w-full min-h-[44px] px-3.5 py-2 text-sm rounded-xl border border-stone-300 focus:outline-none focus:border-emerald-700"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label htmlFor="edit-amount" className="block text-sm font-semibold text-stone-800">
                  টাকার পরিমাণ (৳)
                </label>
                <input
                  id="edit-amount"
                  type="text"
                  inputMode="numeric"
                  value={amountInput}
                  onChange={(e) =>
                    setAmountInput(normalizeDigits(e.target.value).replace(/[^0-9]/g, ''))
                  }
                  className="w-full min-h-[46px] px-3.5 py-2 text-base font-num font-bold rounded-xl border border-stone-300 focus:outline-none focus:border-emerald-700"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="edit-work-amount" className="block text-sm font-semibold text-stone-800">
                  কাজের টাকা (ঐচ্ছিক)
                </label>
                <input
                  id="edit-work-amount"
                  type="text"
                  inputMode="numeric"
                  value={workAmountInput}
                  onChange={(e) =>
                    setWorkAmountInput(normalizeDigits(e.target.value).replace(/[^0-9]/g, ''))
                  }
                  placeholder="0"
                  className="w-full min-h-[46px] px-3.5 py-2 text-base font-num font-bold rounded-xl border border-stone-300 focus:outline-none focus:border-emerald-700"
                />
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <label htmlFor="edit-collector" className="block text-sm font-semibold text-stone-800">
                  আদায়কারী
                </label>
                <input
                  id="edit-collector"
                  type="text"
                  value={collector}
                  onChange={(e) => setCollector(e.target.value)}
                  placeholder="খালি রাখলে কমেটি"
                  className="w-full min-h-[46px] px-3.5 py-2 text-sm rounded-xl border border-stone-300 focus:outline-none focus:border-emerald-700"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="edit-note" className="block text-xs font-medium text-stone-600">
                মন্তব্য (ঐচ্ছিক)
              </label>
              <input
                id="edit-note"
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 text-sm rounded-xl border border-stone-200 focus:outline-none focus:border-emerald-700"
              />
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[46px] px-4 py-2 rounded-xl border border-stone-300 text-sm font-semibold text-stone-700 hover:bg-stone-50 cursor-pointer"
              >
                বাতিল
              </button>
              <button
                type="submit"
                className="min-h-[46px] px-5 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-sm font-semibold cursor-pointer"
              >
                পর্যালোচনা করুন
              </button>
            </div>
          </form>
        ) : (
          <div className="mt-4 space-y-5">
            <p className="text-sm text-stone-700 leading-relaxed">
              {entry.syncedToSheet && entry.rowNumber
                ? `আপনি কি অ্যাপ এবং Google Sheet-এর সারি #${entry.rowNumber}-এর তথ্য নিচের নতুন তথ্য দিয়ে আপডেট করতে নিশ্চিত?`
                : 'আপনি কি নিচের নতুন তথ্য দিয়ে এই এন্ট্রিটি আপডেট করতে নিশ্চিত?'}
            </p>

            <div className="rounded-xl bg-stone-50 border border-stone-200 p-4 space-y-2 text-sm">
              <div className="flex justify-between gap-2">
                <span className="text-stone-500">দাতার নাম:</span>
                <span className="font-semibold text-stone-900">{donorName.trim()}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-stone-500">গ্রাম:</span>
                <span className="font-semibold text-stone-900">{finalVillage}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-stone-500">টাকার পরিমাণ:</span>
                <span className="font-num font-bold text-emerald-800">{formatTaka(finalAmount)}</span>
              </div>
              {finalWorkAmount > 0 && (
                <div className="flex justify-between gap-2">
                  <span className="text-stone-500">কাজের টাকা:</span>
                  <span className="font-num font-bold text-stone-900">{formatTaka(finalWorkAmount)}</span>
                </div>
              )}
              <div className="flex justify-between gap-2">
                <span className="text-stone-500">আদায়কারী:</span>
                <span className="font-semibold text-stone-900">{finalCollector}</span>
              </div>
              {note.trim() && (
                <div className="flex justify-between gap-2">
                  <span className="text-stone-500">মন্তব্য:</span>
                  <span className="text-stone-800">{note.trim()}</span>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={isUpdating}
                onClick={() => setStep('edit')}
                className="min-h-[46px] px-4 py-2 rounded-xl border border-stone-300 text-sm font-semibold text-stone-700 hover:bg-stone-50 cursor-pointer"
              >
                ফিরে যান
              </button>
              <button
                type="button"
                disabled={isUpdating}
                onClick={() => void handleConfirm()}
                className="min-h-[46px] px-5 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-60 cursor-pointer"
              >
                {isUpdating ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>আপডেট হচ্ছে...</span>
                  </>
                ) : (
                  <span>নিশ্চিত আপডেট করুন</span>
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
