import React, { useState, useEffect, useRef } from 'react';
import { Check, Loader2, Send, AlertCircle, Camera } from 'lucide-react';
import { DonationFormValues, PRESET_VILLAGES, QUICK_AMOUNTS } from '../types';
import { normalizeDigits, parseAmount } from '../utils/format';

interface DonationEntryFormProps {
  defaultCollector: string;
  knownCollectors: string[];
  onSubmit: (values: DonationFormValues) => Promise<void>;
  onOpenScan: () => void;
  isSubmitting: boolean;
}

const COLLECTOR_STORAGE_KEY = 'mahfil_last_collector';
const VILLAGE_STORAGE_KEY = 'mahfil_last_village';

export const DonationEntryForm: React.FC<DonationEntryFormProps> = ({
  defaultCollector,
  knownCollectors,
  onSubmit,
  onOpenScan,
  isSubmitting,
}) => {
  const [donorName, setDonorName] = useState('');
  const [village, setVillage] = useState<string>(() => {
    return localStorage.getItem(VILLAGE_STORAGE_KEY) || PRESET_VILLAGES[0];
  });
  const [customVillage, setCustomVillage] = useState<string>(() => {
    const saved = localStorage.getItem(VILLAGE_STORAGE_KEY) || '';
    return saved && !(PRESET_VILLAGES as readonly string[]).includes(saved) ? saved : '';
  });
  const [amountInput, setAmountInput] = useState('');
  const [workAmountInput, setWorkAmountInput] = useState('');
  const [collector, setCollector] = useState<string>(() => {
    return localStorage.getItem(COLLECTOR_STORAGE_KEY) || defaultCollector;
  });
  const [note, setNote] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const donorInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!collector && defaultCollector) {
      setCollector(defaultCollector);
    }
  }, [defaultCollector, collector]);

  const isPresetSelected = (v: string) => village === v && customVillage.trim() === '';

  const handleSelectPresetVillage = (preset: string) => {
    setVillage(preset);
    setCustomVillage('');
    setValidationError(null);
  };

  const handleCustomVillageChange = (value: string) => {
    setCustomVillage(value);
    if (value.trim()) {
      setVillage(value.trim());
    }
    setValidationError(null);
  };

  const handleAmountChange = (raw: string) => {
    const cleaned = normalizeDigits(raw).replace(/[^0-9]/g, '');
    setAmountInput(cleaned);
    setValidationError(null);
  };

  const handleWorkAmountChange = (raw: string) => {
    const cleaned = normalizeDigits(raw).replace(/[^0-9]/g, '');
    setWorkAmountInput(cleaned);
    setValidationError(null);
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    const finalDonor = donorName.trim();
    const finalVillage = customVillage.trim() || village.trim();
    const finalAmount = parseAmount(amountInput);
    const finalWorkAmount = parseAmount(workAmountInput);
    const finalCollector = collector.trim() || 'কমেটি';

    if (!finalDonor) {
      setValidationError('দাতার নাম লিখুন।');
      donorInputRef.current?.focus();
      return;
    }
    if (!finalVillage) {
      setValidationError('গ্রাম সিলেক্ট করুন অথবা গ্রামের নাম লিখুন।');
      return;
    }
    if (finalAmount <= 0 && finalWorkAmount <= 0) {
      setValidationError('সঠিক টাকার পরিমাণ লিখুন।');
      return;
    }

    if (collector.trim()) {
      localStorage.setItem(COLLECTOR_STORAGE_KEY, collector.trim());
    } else {
      localStorage.removeItem(COLLECTOR_STORAGE_KEY);
    }
    localStorage.setItem(VILLAGE_STORAGE_KEY, finalVillage);

    await onSubmit({
      donorName: finalDonor,
      village: finalVillage,
      amount: finalAmount,
      workAmount: finalWorkAmount,
      collector: finalCollector,
      note: note.trim(),
    });

    setDonorName('');
    setAmountInput('');
    setWorkAmountInput('');
    setNote('');
    donorInputRef.current?.focus();
  };

  const uniqueCollectorSuggestions = Array.from(
    new Set(
      [defaultCollector, ...knownCollectors].filter(
        (c) => c && c.trim().length > 0 && c.trim() !== 'কমেটি'
      )
    )
  ).slice(0, 5);

  return (
    <form
      onSubmit={handleFormSubmit}
      className="bg-white rounded-2xl border border-stone-200/90 p-3.5 sm:p-5 lg:p-6 space-y-2 lg:space-y-3.5"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm lg:text-lg font-bold text-stone-900">নতুন চাঁদা এন্ট্রি</h2>
        <button
          type="button"
          onClick={onOpenScan}
          disabled={isSubmitting}
          className="h-8 lg:h-9 px-2.5 lg:px-3 rounded-lg border border-emerald-700/35 bg-emerald-50/70 hover:bg-emerald-100/80 text-emerald-900 text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Camera className="w-3.5 h-3.5 text-emerald-800 shrink-0" aria-hidden="true" />
          <span>খাতা স্ক্যান</span>
        </button>
      </div>

      {validationError && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs sm:text-sm text-red-800"
        >
          <AlertCircle className="w-4 h-4 shrink-0 text-red-600" aria-hidden="true" />
          <span>{validationError}</span>
        </div>
      )}

      {/* Donor Name */}
      <div className="space-y-1">
        <label htmlFor="donor-name" className="block text-xs sm:text-sm font-semibold text-stone-800">
          দাতার নাম <span className="text-red-600">*</span>
        </label>
        <input
          ref={donorInputRef}
          id="donor-name"
          type="text"
          value={donorName}
          onChange={(e) => {
            setDonorName(e.target.value);
            setValidationError(null);
          }}
          placeholder="যেমন: মোঃ আব্দুর রহমান"
          disabled={isSubmitting}
          autoComplete="off"
          className="w-full h-10 sm:h-11 px-3.5 text-sm sm:text-base rounded-xl border border-stone-300 bg-white text-stone-900 placeholder:text-stone-400 focus:outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15 transition-colors"
        />
      </div>

      {/* Village Selection + Custom Typing */}
      <div className="space-y-1">
        <div className="flex items-baseline justify-between gap-2">
          <label htmlFor="custom-village" className="block text-xs sm:text-sm font-semibold text-stone-800">
            গ্রাম <span className="text-red-600">*</span>
          </label>
          <span className="text-[11px] sm:text-xs text-stone-500 truncate max-w-[180px]">
            নির্বাচিত: <strong className="text-emerald-800">{customVillage.trim() || village}</strong>
          </span>
        </div>

        <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="গ্রাম নির্বাচন করুন">
          {PRESET_VILLAGES.map((preset) => {
            const active = isPresetSelected(preset);
            return (
              <button
                key={preset}
                type="button"
                disabled={isSubmitting}
                onClick={() => handleSelectPresetVillage(preset)}
                className={`h-9 sm:h-10 px-2.5 rounded-xl text-xs sm:text-sm font-medium border transition-colors flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap truncate ${
                  active
                    ? 'bg-emerald-800 border-emerald-800 text-white'
                    : 'bg-stone-50 border-stone-200 text-stone-800 hover:bg-stone-100 hover:border-stone-300'
                }`}
              >
                {active && <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
                <span className="truncate">{preset}</span>
              </button>
            );
          })}
        </div>

        <input
          id="custom-village"
          type="text"
          value={customVillage}
          onChange={(e) => handleCustomVillageChange(e.target.value)}
          placeholder="অন্য গ্রাম হলে এখানে টাইপ করুন..."
          disabled={isSubmitting}
          className={`w-full h-9 sm:h-10 px-3.5 text-xs sm:text-sm rounded-xl border bg-white text-stone-900 placeholder:text-stone-400 focus:outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15 transition-colors ${
            customVillage.trim() ? 'border-emerald-700 bg-emerald-50/30' : 'border-stone-300'
          }`}
        />
      </div>

      {/* Amount + Quick Amount Buttons */}
      <div className="space-y-1.5">
        <label htmlFor="donation-amount" className="block text-xs sm:text-sm font-semibold text-stone-800">
          টাকার পরিমাণ <span className="text-red-600">*</span>
        </label>
        <div className="relative">
          <span
            aria-hidden="true"
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-lg font-bold text-emerald-800 select-none"
          >
            ৳
          </span>
          <input
            id="donation-amount"
            type="text"
            inputMode="numeric"
            value={amountInput}
            onChange={(e) => handleAmountChange(e.target.value)}
            placeholder="0"
            disabled={isSubmitting}
            className="w-full h-10 sm:h-11 pl-9 pr-4 text-lg sm:text-xl font-bold font-num rounded-xl border border-stone-300 bg-white text-stone-900 placeholder:text-stone-300 focus:outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15 transition-colors"
          />
        </div>

        <div className="grid grid-cols-6 gap-1 sm:gap-1.5" role="group" aria-label="দ্রুত টাকার পরিমাণ">
          {QUICK_AMOUNTS.map((amt) => {
            const isSelected = parseAmount(amountInput) === amt;
            return (
              <button
                key={amt}
                type="button"
                disabled={isSubmitting}
                onClick={() => {
                  setAmountInput(String(amt));
                  setValidationError(null);
                }}
                className={`h-8 sm:h-9 px-1 rounded-lg text-[11px] sm:text-xs font-num font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                  isSelected
                    ? 'bg-emerald-50 border-emerald-700 text-emerald-900'
                    : 'bg-white border-stone-200 text-stone-700 hover:bg-stone-50'
                }`}
              >
                {amt}
              </button>
            );
          })}
        </div>
      </div>

      {/* Work Taka Amount (Optional) directly below টাকার পরিমাণ */}
      <div className="space-y-1">
        <div className="flex items-baseline justify-between gap-2">
          <label htmlFor="work-amount" className="block text-xs sm:text-sm font-semibold text-stone-700">
            কাজের টাকার পরিমাণ
          </label>
          <span className="text-[11px] text-stone-400">ঐচ্ছিক</span>
        </div>
        <div className="relative">
          <span
            aria-hidden="true"
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-base font-bold text-stone-500 select-none"
          >
            ৳
          </span>
          <input
            id="work-amount"
            type="text"
            inputMode="numeric"
            value={workAmountInput}
            onChange={(e) => handleWorkAmountChange(e.target.value)}
            placeholder="0 (ঐচ্ছিক)"
            disabled={isSubmitting}
            className="w-full h-10 px-9 pr-4 text-base font-bold font-num rounded-xl border border-stone-200 bg-stone-50/60 text-stone-900 placeholder:text-stone-400 placeholder:font-normal placeholder:text-xs focus:outline-none focus:bg-white focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15 transition-colors"
          />
        </div>
      </div>

      {/* Collector + Optional Note side-by-side */}
      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1">
          <label htmlFor="collector-name" className="block text-xs sm:text-sm font-semibold text-stone-800 truncate">
            আদায়কারী
          </label>
          <input
            id="collector-name"
            type="text"
            list="known-collectors-list"
            value={collector}
            onChange={(e) => {
              setCollector(e.target.value);
              setValidationError(null);
            }}
            placeholder="খালি রাখলে কমেটি"
            disabled={isSubmitting}
            className="w-full h-10 px-3 text-xs sm:text-sm rounded-xl border border-stone-300 bg-white text-stone-900 placeholder:text-stone-400 focus:outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15 transition-colors"
          />
          {uniqueCollectorSuggestions.length > 0 && (
            <datalist id="known-collectors-list">
              {uniqueCollectorSuggestions.map((name) => (
                <option key={name} value={name} />
              ))}
            </datalist>
          )}
        </div>

        <div className="space-y-1">
          <label htmlFor="donation-note" className="block text-xs sm:text-sm font-medium text-stone-600 truncate">
            মন্তব্য (ঐচ্ছিক)
          </label>
          <input
            id="donation-note"
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="রশিদ / নোট"
            disabled={isSubmitting}
            className="w-full h-10 px-3 text-xs sm:text-sm rounded-xl border border-stone-200 bg-stone-50/50 text-stone-900 placeholder:text-stone-400 focus:outline-none focus:bg-white focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15 transition-colors"
          />
        </div>
      </div>

      {/* 1-Click Submit CTA */}
      <button
        type="submit"
        disabled={isSubmitting}
        className="w-full h-11 sm:h-12 px-5 rounded-xl bg-emerald-800 hover:bg-emerald-900 active:scale-[0.99] text-white text-sm sm:text-base font-bold flex items-center justify-center gap-2 transition-all disabled:opacity-60 cursor-pointer"
      >
        {isSubmitting ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            <span>জমা হচ্ছে...</span>
          </>
        ) : (
          <>
            <Send className="w-4 h-4" aria-hidden="true" />
            <span>এন্ট্রি জমা দিন</span>
          </>
        )}
      </button>
    </form>
  );
};
