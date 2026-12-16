import React, { useState, useRef } from 'react';
import { Check, Loader2, AlertCircle, Receipt } from 'lucide-react';
import { ExpenseFormValues, PRESET_EXPENSE_CATEGORIES, QUICK_AMOUNTS } from '../types';
import { formatTaka, normalizeDigits, parseAmount } from '../utils/format';

interface ExpenseEntryFormProps {
  defaultSpender: string;
  knownSpenders: string[];
  onSubmit: (values: ExpenseFormValues) => Promise<void>;
  isSubmitting: boolean;
}

const SPENDER_STORAGE_KEY = 'mahfil_last_spender';

export const ExpenseEntryForm: React.FC<ExpenseEntryFormProps> = ({
  defaultSpender,
  knownSpenders,
  onSubmit,
  isSubmitting,
}) => {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<string>(PRESET_EXPENSE_CATEGORIES[0]);
  const [customCategory, setCustomCategory] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [spender, setSpender] = useState<string>(() => {
    return localStorage.getItem(SPENDER_STORAGE_KEY) || defaultSpender;
  });
  const [note, setNote] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const titleInputRef = useRef<HTMLInputElement>(null);

  const isPresetCategory = (cat: string) => category === cat && customCategory.trim() === '';

  const handleSelectPresetCategory = (preset: string) => {
    setCategory(preset);
    setCustomCategory('');
    setValidationError(null);
  };

  const handleCustomCategoryChange = (value: string) => {
    setCustomCategory(value);
    if (value.trim()) {
      setCategory(value.trim());
    }
    setValidationError(null);
  };

  const handleAmountChange = (raw: string) => {
    const cleaned = normalizeDigits(raw).replace(/[^0-9]/g, '');
    setAmountInput(cleaned);
    setValidationError(null);
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    const finalTitle = title.trim();
    const finalCategory = customCategory.trim() || category.trim() || 'অন্যান্য';
    const finalAmount = parseAmount(amountInput);
    const finalSpender = spender.trim() || 'কমেটি';

    if (!finalTitle) {
      setValidationError('খরচের খাতের নাম লিখুন (যেমন: প্যান্ডেল ভাড়া)।');
      titleInputRef.current?.focus();
      return;
    }
    if (finalAmount <= 0) {
      setValidationError('সঠিক খরচের টাকার পরিমাণ লিখুন।');
      return;
    }

    if (spender.trim()) {
      localStorage.setItem(SPENDER_STORAGE_KEY, spender.trim());
    } else {
      localStorage.removeItem(SPENDER_STORAGE_KEY);
    }

    await onSubmit({
      title: finalTitle,
      category: finalCategory,
      amount: finalAmount,
      spender: finalSpender,
      note: note.trim(),
    });

    setTitle('');
    setAmountInput('');
    setNote('');
    titleInputRef.current?.focus();
  };

  const liveAmount = parseAmount(amountInput);

  const uniqueSpenderSuggestions = Array.from(
    new Set(
      [defaultSpender, ...knownSpenders].filter(
        (s) => s && s.trim().length > 0 && s.trim() !== 'কমেটি'
      )
    )
  ).slice(0, 5);

  return (
    <form
      onSubmit={handleFormSubmit}
      className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_8px_28px_-10px_rgba(225,29,72,0.1)] overflow-hidden"
    >
      {/* Coral-Crimson Header */}
      <div className="bg-expense-gradient px-4 py-3 sm:px-5 sm:py-3.5 text-white flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-sm sm:text-base font-bold truncate">নতুন খরচ এন্ট্রি</h2>
          <p className="hidden sm:block text-[11px] text-rose-100/90 mt-0.5">
            প্যান্ডেল, সাউন্ড, আপ্যায়ন বা অন্যান্য ব্যয় হিসাব রাখুন
          </p>
        </div>
        <span className="text-xs font-bold text-rose-100 whitespace-nowrap">ফান্ড ব্যয়</span>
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

        {/* Expense Title */}
        <div className="space-y-1">
          <label htmlFor="expense-title" className="block text-xs font-semibold text-slate-700">
            খরচের খাত / বিবরণ <span className="text-rose-600">*</span>
          </label>
          <input
            ref={titleInputRef}
            id="expense-title"
            type="text"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              setValidationError(null);
            }}
            placeholder="যেমন: প্যান্ডেল ও লাইটিং ভাড়া"
            disabled={isSubmitting}
            autoComplete="off"
            className="w-full h-10 sm:h-11 px-3.5 text-base rounded-xl border border-slate-200 bg-slate-50/70 text-slate-900 placeholder:text-slate-400 placeholder:text-sm focus:outline-none focus:bg-white focus:border-rose-600 focus:ring-2 focus:ring-rose-600/15 transition-all"
          />
        </div>

        {/* Category Selection */}
        <div className="space-y-1.5">
          <div className="flex items-baseline justify-between gap-2">
            <label className="block text-xs font-semibold text-slate-700">
              ক্যাটাগরি <span className="text-rose-600">*</span>
            </label>
            <span className="text-[11px] text-slate-500 truncate max-w-[190px]">
              নির্বাচিত · <strong className="text-rose-600">{customCategory.trim() || category}</strong>
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5" role="group" aria-label="খরচের ক্যাটাগরি">
            {PRESET_EXPENSE_CATEGORIES.map((preset) => {
              const active = isPresetCategory(preset);
              return (
                <button
                  key={preset}
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => handleSelectPresetCategory(preset)}
                  className={`h-9 px-2 rounded-xl text-xs font-semibold border transition-all active:scale-[0.97] flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap truncate ${
                    active
                      ? 'bg-expense-gradient border-transparent text-white shadow-xs'
                      : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-rose-50/50 hover:border-rose-200'
                  }`}
                >
                  {active && <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
                  <span className="truncate">{preset}</span>
                </button>
              );
            })}
          </div>

          <input
            type="text"
            value={customCategory}
            onChange={(e) => handleCustomCategoryChange(e.target.value)}
            placeholder="অন্য ক্যাটাগরি হলে এখানে লিখুন..."
            disabled={isSubmitting}
            className={`w-full h-9 sm:h-10 px-3.5 text-sm rounded-xl border bg-slate-50/70 text-slate-900 placeholder:text-slate-400 placeholder:text-xs focus:outline-none focus:bg-white focus:border-rose-600 transition-all ${
              customCategory.trim() ? 'border-rose-600 bg-white' : 'border-slate-200'
            }`}
          />
        </div>

        {/* Amount + Quick Amounts */}
        <div className="space-y-1.5">
          <label htmlFor="expense-amount" className="block text-xs font-semibold text-slate-700">
            খরচের পরিমাণ <span className="text-rose-600">*</span>
          </label>
          <div className="relative">
            <span
              aria-hidden="true"
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-base font-bold text-rose-600 select-none"
            >
              ৳
            </span>
            <input
              id="expense-amount"
              type="text"
              inputMode="numeric"
              value={amountInput}
              onChange={(e) => handleAmountChange(e.target.value)}
              placeholder="0"
              disabled={isSubmitting}
              className="w-full h-11 sm:h-12 pl-9 pr-4 text-xl font-bold font-num rounded-xl border border-slate-200 bg-slate-50/70 text-slate-900 placeholder:text-slate-300 focus:outline-none focus:bg-white focus:border-rose-600 focus:ring-2 focus:ring-rose-600/15 transition-all"
            />
          </div>

          <div className="grid grid-cols-6 gap-1 sm:gap-1.5" role="group" aria-label="দ্রুত টাকার পরিমাণ">
            {QUICK_AMOUNTS.map((amt) => {
              const isSelected = liveAmount === amt;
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
                      ? 'bg-expense-gradient border-transparent text-white shadow-xs'
                      : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-rose-50/50'
                  }`}
                >
                  {amt}
                </button>
              );
            })}
          </div>
        </div>

        {/* Spender + Note */}
        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <label htmlFor="spender-name" className="block text-xs font-semibold text-slate-700 truncate">
              প্রদানকারী
            </label>
            <input
              id="spender-name"
              type="text"
              list="known-spenders-list"
              value={spender}
              onChange={(e) => setSpender(e.target.value)}
              placeholder="খালি রাখলে কমেটি"
              disabled={isSubmitting}
              className="w-full h-9 sm:h-10 px-3 text-sm rounded-xl border border-slate-200 bg-slate-50/70 text-slate-900 placeholder:text-slate-400 placeholder:text-xs focus:outline-none focus:bg-white focus:border-rose-600 transition-all"
            />
            {uniqueSpenderSuggestions.length > 0 && (
              <datalist id="known-spenders-list">
                {uniqueSpenderSuggestions.map((name) => (
                  <option key={name} value={name} />
                ))}
              </datalist>
            )}
          </div>

          <div className="space-y-1">
            <label htmlFor="expense-note" className="block text-xs font-medium text-slate-600 truncate">
              ভাউচার / নোট
            </label>
            <input
              id="expense-note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="ভাউচার নং বা নোট"
              disabled={isSubmitting}
              className="w-full h-9 sm:h-10 px-3 text-sm rounded-xl border border-slate-200 bg-slate-50/70 text-slate-900 placeholder:text-slate-400 placeholder:text-xs focus:outline-none focus:bg-white focus:border-rose-600 transition-all"
            />
          </div>
        </div>

        {/* Gradient Submit CTA */}
        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full h-11 sm:h-12 px-5 rounded-xl bg-expense-gradient hover:opacity-95 active:scale-[0.985] text-white text-sm sm:text-base font-bold flex items-center justify-center gap-2 shadow-md transition-all disabled:opacity-60 cursor-pointer"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              <span>জমা হচ্ছে...</span>
            </>
          ) : (
            <>
              <Receipt className="w-4 h-4" aria-hidden="true" />
              <span>
                {liveAmount > 0 ? `খরচ জমা দিন · ${formatTaka(liveAmount)}` : 'খরচ জমা দিন'}
              </span>
            </>
          )}
        </button>
      </div>
    </form>
  );
};
