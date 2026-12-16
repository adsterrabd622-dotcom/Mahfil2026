import React, { useState, useEffect, useRef } from 'react';
import { Check, Loader2, Send, AlertCircle, Camera } from 'lucide-react';
import { DonationFormValues, PRESET_VILLAGES, QUICK_AMOUNTS } from '../types';
import { formatTaka, normalizeDigits, parseAmount } from '../utils/format';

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

  const liveMahfilAmount = parseAmount(amountInput);
  const liveWorkAmount = parseAmount(workAmountInput);
  const liveTotal = liveMahfilAmount + liveWorkAmount;

  return (
    <form
      onSubmit={handleFormSubmit}
      className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_8px_28px_-10px_rgba(30,58,138,0.1)] overflow-hidden"
    >
      {/* Royal Sapphire Header */}
      <div className="bg-collection-gradient px-4 py-3 sm:px-5 sm:py-3.5 text-white flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-sm sm:text-base font-bold truncate">নতুন চাঁদা এন্ট্রি</h2>
          <p className="hidden sm:block text-[11px] text-blue-100/90 mt-0.5">
            দাতার নাম, গ্রাম ও চাঁদার পরিমাণ লিখে জমা দিন
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenScan}
          disabled={isSubmitting}
          className="h-8 sm:h-9 px-3 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 active:scale-[0.97] text-white text-xs font-bold inline-flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Camera className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>খাতা স্ক্যান</span>
        </button>
      </div>

      <div className="p-3.5 sm:p-5 space-y-2.5 lg:space-y-3.5">
        {validationError && (
          <div
            role="alert"
            className="animate-panel-fade flex items-center gap-2 rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs sm:text-sm text-rose-800"
          >
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" aria-hidden="true" />
            <span>{validationError}</span>
          </div>
        )}

        {/* Donor Name */}
        <div className="space-y-1">
          <label htmlFor="donor-name" className="block text-xs font-semibold text-slate-700">
            দাতার নাম <span className="text-rose-600">*</span>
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
            className="w-full h-10 sm:h-11 px-3.5 text-base rounded-xl border border-slate-200 bg-slate-50/70 text-slate-900 placeholder:text-slate-400 placeholder:text-sm focus:outline-none focus:bg-white focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 transition-all"
          />
        </div>

        {/* Village Selection */}
        <div className="space-y-1.5">
          <div className="flex items-baseline justify-between gap-2">
            <label htmlFor="custom-village" className="block text-xs font-semibold text-slate-700">
              গ্রাম <span className="text-rose-600">*</span>
            </label>
            <span className="text-[11px] text-slate-500 truncate max-w-[190px]">
              নির্বাচিত · <strong className="text-blue-700">{customVillage.trim() || village}</strong>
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
                  className={`h-9 sm:h-10 px-2.5 rounded-xl text-xs sm:text-sm font-semibold border transition-all active:scale-[0.97] flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap truncate ${
                    active
                      ? 'bg-collection-gradient border-transparent text-white shadow-xs'
                      : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-blue-50/50 hover:border-blue-200'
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
            placeholder="অন্য গ্রাম হলে এখানে লিখুন..."
            disabled={isSubmitting}
            className={`w-full h-9 sm:h-10 px-3.5 text-sm rounded-xl border bg-slate-50/70 text-slate-900 placeholder:text-slate-400 placeholder:text-xs focus:outline-none focus:bg-white focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 transition-all ${
              customVillage.trim() ? 'border-blue-600 bg-white' : 'border-slate-200'
            }`}
          />
        </div>

        {/* Amount + Quick Amount Buttons */}
        <div className="space-y-1.5">
          <label htmlFor="donation-amount" className="block text-xs font-semibold text-slate-700">
            চাঁদার পরিমাণ <span className="text-rose-600">*</span>
          </label>
          <div className="relative">
            <span
              aria-hidden="true"
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-base font-bold text-blue-600 select-none"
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
              className="w-full h-11 sm:h-12 pl-9 pr-4 text-xl font-bold font-num rounded-xl border border-slate-200 bg-slate-50/70 text-slate-900 placeholder:text-slate-300 focus:outline-none focus:bg-white focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 transition-all"
            />
          </div>

          <div className="grid grid-cols-6 gap-1 sm:gap-1.5" role="group" aria-label="দ্রুত টাকার পরিমাণ">
            {QUICK_AMOUNTS.map((amt) => {
              const isSelected = liveMahfilAmount === amt;
              return (
                <button
                  key={amt}
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => {
                    setAmountInput(String(amt));
                    setValidationError(null);
                  }}
                  className={`h-8 sm:h-9 px-1 rounded-lg text-[11px] sm:text-xs font-num font-bold border transition-all active:scale-[0.95] cursor-pointer whitespace-nowrap ${
                    isSelected
                      ? 'bg-collection-gradient border-transparent text-white shadow-xs'
                      : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-blue-50/60'
                  }`}
                >
                  {amt}
                </button>
              );
            })}
          </div>
        </div>

        {/* Work Taka Amount */}
        <div className="flex items-center justify-between gap-2.5 rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-1.5 focus-within:bg-white focus-within:border-blue-600 transition-all">
          <div className="min-w-0">
            <label htmlFor="work-amount" className="block text-xs font-semibold text-slate-800 truncate">
              কাজের টাকা <span className="text-slate-400 font-normal">(ঐচ্ছিক)</span>
            </label>
          </div>
          <div className="relative w-32 sm:w-36 shrink-0">
            <span
              aria-hidden="true"
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 select-none"
            >
              ৳
            </span>
            <input
              id="work-amount"
              type="text"
              inputMode="numeric"
              value={workAmountInput}
              onChange={(e) => handleWorkAmountChange(e.target.value)}
              placeholder="0"
              disabled={isSubmitting}
              className="w-full h-8 pl-6 pr-2.5 text-sm font-bold font-num rounded-lg border border-slate-200 bg-white text-slate-900 placeholder:text-slate-300 focus:outline-none focus:border-blue-600 text-right"
            />
          </div>
        </div>

        {/* Collector + Note */}
        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <label htmlFor="collector-name" className="block text-xs font-semibold text-slate-700 truncate">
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
              className="w-full h-9 sm:h-10 px-3 text-sm rounded-xl border border-slate-200 bg-slate-50/70 text-slate-900 placeholder:text-slate-400 placeholder:text-xs focus:outline-none focus:bg-white focus:border-blue-600 transition-all"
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
            <label htmlFor="donation-note" className="block text-xs font-medium text-slate-600 truncate">
              মন্তব্য (ঐচ্ছিক)
            </label>
            <input
              id="donation-note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="রশিদ / নোট"
              disabled={isSubmitting}
              className="w-full h-9 sm:h-10 px-3 text-sm rounded-xl border border-slate-200 bg-slate-50/70 text-slate-900 placeholder:text-slate-400 placeholder:text-xs focus:outline-none focus:bg-white focus:border-blue-600 transition-all"
            />
          </div>
        </div>

        {/* Gradient Submit CTA */}
        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full h-11 sm:h-12 px-5 rounded-xl bg-collection-gradient hover:opacity-95 active:scale-[0.985] text-white text-sm sm:text-base font-bold flex items-center justify-center gap-2 shadow-md transition-all disabled:opacity-60 cursor-pointer"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              <span>জমা হচ্ছে...</span>
            </>
          ) : (
            <>
              <Send className="w-4 h-4" aria-hidden="true" />
              <span>
                {liveTotal > 0 ? `এন্ট্রি জমা দিন · ${formatTaka(liveTotal)}` : 'এন্ট্রি জমা দিন'}
              </span>
            </>
          )}
        </button>
      </div>
    </form>
  );
};
