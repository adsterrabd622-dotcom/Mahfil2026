import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, MapPin, Plus, X } from 'lucide-react';

interface VillagePickerProps {
  idPrefix: string;
  villageOptions: string[];
  selectedVillage: string;
  customVillage: string;
  onSelectVillage: (village: string) => void;
  onCustomVillageChange: (value: string) => void;
  onAddVillage: (name: string) => void;
  onRemoveVillage: (name: string) => void;
  disabled?: boolean;
  tone?: 'blue' | 'emerald';
  compact?: boolean;
  label?: string;
  required?: boolean;
}

export const VillagePicker: React.FC<VillagePickerProps> = ({
  idPrefix,
  villageOptions,
  selectedVillage,
  customVillage,
  onSelectVillage,
  onCustomVillageChange,
  onAddVillage,
  onRemoveVillage,
  disabled = false,
  tone = 'blue',
  compact = false,
  label = 'গ্রাম',
  required = false,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const addInputRef = useRef<HTMLInputElement>(null);

  const isBlue = tone === 'blue';
  const trimmedCustom = customVillage.trim();
  const displaySelected = trimmedCustom || selectedVillage || 'গ্রাম নির্বাচন করুন';
  const hasValue = Boolean(trimmedCustom || selectedVillage);

  useEffect(() => {
    if (!isOpen) return;

    const handleOutsideClick = (event: MouseEvent | TouchEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('touchstart', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('touchstart', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const handleSelectOption = (option: string) => {
    onSelectVillage(option);
    onCustomVillageChange('');
    setIsOpen(false);
  };

  const handleAddClick = () => {
    const clean = customVillage.trim();
    if (!clean) return;
    onAddVillage(clean);
    onSelectVillage(clean);
    onCustomVillageChange('');
    setIsOpen(false);
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && customVillage.trim()) {
      e.preventDefault();
      handleAddClick();
    }
  };

  const handleRemove = (e: React.MouseEvent, target: string) => {
    e.stopPropagation();
    onRemoveVillage(target);
    if (selectedVillage === target && !trimmedCustom) {
      const nextFallback = villageOptions.find((v) => v !== target) || '';
      onSelectVillage(nextFallback);
    }
  };

  return (
    <div ref={containerRef} className="space-y-1.5 relative">
      <div className="flex items-baseline justify-between gap-2">
        <label
          htmlFor={`${idPrefix}-village-trigger`}
          className={`block font-semibold ${
            compact ? 'text-xs text-stone-700' : 'text-xs text-slate-700'
          }`}
        >
          {label} {required && <span className="text-rose-600">*</span>}
        </label>
        <span className="text-[11px] text-slate-500 whitespace-nowrap">
          মোট <span className="font-num font-semibold">{villageOptions.length}</span> টি
        </span>
      </div>

      {/* Dropdown Trigger Button */}
      <button
        id={`${idPrefix}-village-trigger`}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((prev) => !prev)}
        className={`w-full flex items-center justify-between gap-2 px-3 rounded-xl border text-left transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
          compact
            ? 'h-9 text-xs bg-white'
            : 'h-10 sm:h-11 text-sm bg-slate-50/70 hover:bg-white'
        } ${
          isOpen
            ? isBlue
              ? 'border-blue-600 bg-white ring-2 ring-blue-600/15'
              : 'border-emerald-700 bg-white ring-2 ring-emerald-700/15'
            : isBlue
            ? 'border-slate-200 hover:border-blue-300'
            : 'border-stone-200 hover:border-emerald-400'
        }`}
      >
        <span className="flex items-center gap-2 min-w-0 flex-1">
          <MapPin
            className={`w-4 h-4 shrink-0 ${
              hasValue
                ? isBlue
                  ? 'text-blue-600'
                  : 'text-emerald-700'
                : 'text-slate-400'
            }`}
            aria-hidden="true"
          />
          <span
            className={`truncate font-semibold ${
              hasValue ? 'text-slate-900' : 'text-slate-400'
            }`}
          >
            {displaySelected}
          </span>
        </span>
        <ChevronDown
          className={`w-4 h-4 shrink-0 text-slate-400 transition-transform duration-200 ${
            isOpen ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {/* Dropdown List Panel */}
      {isOpen && (
        <div
          role="listbox"
          aria-label="গ্রামের তালিকা"
          className="animate-panel-fade absolute left-0 right-0 top-full mt-1.5 z-50 bg-white rounded-2xl border border-slate-200/90 shadow-[0_14px_36px_-10px_rgba(15,23,42,0.22)] overflow-hidden"
        >
          {/* Scrollable Options List */}
          <div className="max-h-52 overflow-y-auto divide-y divide-slate-100">
            {villageOptions.length === 0 ? (
              <p className="px-3.5 py-4 text-xs text-slate-500 text-center">
                তালিকায় কোনো গ্রাম নেই — নিচে নতুন নাম লিখুন।
              </p>
            ) : (
              villageOptions.map((option) => {
                const active = selectedVillage === option && !trimmedCustom;
                const canRemove = villageOptions.length > 1;

                return (
                  <div
                    key={option}
                    role="option"
                    aria-selected={active}
                    className={`flex items-center justify-between gap-1 transition-colors ${
                      active
                        ? isBlue
                          ? 'bg-blue-50/85'
                          : 'bg-emerald-50/85'
                        : 'hover:bg-slate-50'
                    }`}
                  >
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => handleSelectOption(option)}
                      className="flex-1 min-w-0 px-3.5 py-2.5 flex items-center gap-2 text-left cursor-pointer"
                    >
                      <span
                        className={`w-4 h-4 flex items-center justify-center shrink-0 ${
                          active
                            ? isBlue
                              ? 'text-blue-700'
                              : 'text-emerald-700'
                            : 'text-transparent'
                        }`}
                      >
                        <Check className="w-4 h-4" strokeWidth={2.5} aria-hidden="true" />
                      </span>
                      <span
                        className={`truncate ${
                          compact ? 'text-xs' : 'text-sm'
                        } ${
                          active
                            ? isBlue
                              ? 'font-bold text-blue-800'
                              : 'font-bold text-emerald-900'
                            : 'font-medium text-slate-800'
                        }`}
                      >
                        {option}
                      </span>
                    </button>

                    {canRemove && (
                      <button
                        type="button"
                        disabled={disabled}
                        onClick={(e) => handleRemove(e, option)}
                        aria-label={`${option} তালিকা থেকে সরান`}
                        title={`${option} সরান`}
                        className="h-9 w-9 mr-1 flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer shrink-0"
                      >
                        <X className="w-4 h-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Add New Village Row inside Dropdown */}
          <div className="p-2 bg-slate-50 border-t border-slate-200/80 flex items-center gap-1.5">
            <input
              ref={addInputRef}
              id={`${idPrefix}-custom-village`}
              type="text"
              value={customVillage}
              onChange={(e) => onCustomVillageChange(e.target.value)}
              onKeyDown={handleInputKeyDown}
              placeholder="নতুন গ্রাম লিখে যোগ করুন..."
              disabled={disabled}
              autoComplete="off"
              className={`flex-1 min-w-0 h-9 px-3 text-xs sm:text-sm rounded-xl border bg-white text-slate-900 placeholder:text-slate-400 placeholder:text-xs focus:outline-none focus:ring-2 transition-all ${
                isBlue
                  ? 'border-slate-200 focus:border-blue-600 focus:ring-blue-600/15'
                  : 'border-stone-200 focus:border-emerald-700 focus:ring-emerald-700/15'
              }`}
            />
            <button
              type="button"
              disabled={disabled || !trimmedCustom}
              onClick={handleAddClick}
              className={`shrink-0 h-9 px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1 transition-all cursor-pointer active:scale-[0.97] disabled:opacity-45 disabled:cursor-not-allowed ${
                isBlue
                  ? trimmedCustom
                    ? 'bg-collection-gradient text-white shadow-xs hover:opacity-95'
                    : 'bg-slate-200/70 text-slate-500'
                  : trimmedCustom
                  ? 'bg-emerald-800 text-white shadow-xs hover:bg-emerald-900'
                  : 'bg-stone-200/70 text-stone-500'
              }`}
            >
              <Plus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>যোগ</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
