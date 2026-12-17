import React, { useState, useMemo } from 'react';
import { MessageSquareText, Copy, Check, X } from 'lucide-react';
import { DonationEntry, PaymentMethod } from '../types';
import { formatTaka } from '../utils/format';
import {
  buildConfirmationSms,
  copyTextToClipboard,
  MOSQUE_NAME,
} from '../utils/sms';

interface CopySmsModalProps {
  entry: DonationEntry;
  onCopied: (message: string) => void;
  onClose: () => void;
}

export const CopySmsModal: React.FC<CopySmsModalProps> = ({
  entry,
  onCopied,
  onClose,
}) => {
  const initialMethod: PaymentMethod =
    entry.paymentMethod === 'nagad' ? 'nagad' : 'bkash';
  const [method, setMethod] = useState<PaymentMethod>(initialMethod);
  const [trxInfo, setTrxInfo] = useState(entry.paymentRef || '');
  const [customText, setCustomText] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const generatedSms = useMemo(
    () => buildConfirmationSms(entry, method, trxInfo),
    [entry, method, trxInfo]
  );

  const smsText = customText ?? generatedSms;
  const combinedTotal = entry.amount + (Number(entry.workAmount) || 0);

  const handleMethodChange = (next: PaymentMethod) => {
    setMethod(next);
    setCustomText(null);
    setCopied(false);
  };

  const handleTrxChange = (val: string) => {
    setTrxInfo(val);
    setCustomText(null);
    setCopied(false);
  };

  const handleCopy = async () => {
    const success = await copyTextToClipboard(smsText);
    if (success) {
      setCopied(true);
      onCopied(`${entry.donorName}-এর কনফার্মেশন SMS কপি হয়েছে!`);
      window.setTimeout(() => {
        setCopied(false);
      }, 2200);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="sms-modal-title"
      className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div className="animate-sheet-enter bg-white w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl border border-slate-200/90 shadow-xl overflow-hidden max-h-[92dvh] flex flex-col">
        <div className="w-10 h-1 bg-slate-300 rounded-full mx-auto mt-2.5 sm:hidden" aria-hidden="true" />

        <div className="px-5 py-4 border-b border-slate-200/80 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-collection-gradient text-white flex items-center justify-center shrink-0 shadow-xs">
              <MessageSquareText className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h3 id="sms-modal-title" className="text-base font-bold text-slate-900 truncate">
                কনফার্মেশন SMS কপি
              </h3>
              <p className="text-xs text-slate-500 truncate">
                <span className="font-bold text-rose-600">{entry.donorName}</span>
                <span className="mx-1.5" aria-hidden="true">·</span>
                <span className="font-num font-bold text-blue-700">{formatTaka(combinedTotal)}</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="বন্ধ করুন"
            className="min-h-[40px] min-w-[40px] -mr-1.5 flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-3.5 overflow-y-auto">
          <div className="space-y-1.5">
            <p className="text-xs font-bold text-slate-700">পেমেন্ট মাধ্যম</p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleMethodChange('bkash')}
                className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-bold border transition-all active:scale-95 cursor-pointer ${
                  method === 'bkash'
                    ? 'bg-gradient-to-r from-[#d12053] to-[#e2136e] border-transparent text-white shadow-xs'
                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-rose-50/60'
                }`}
              >
                বিকাশ (bKash)
              </button>
              <button
                type="button"
                onClick={() => handleMethodChange('nagad')}
                className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-bold border transition-all active:scale-95 cursor-pointer ${
                  method === 'nagad'
                    ? 'bg-gradient-to-r from-orange-600 to-amber-500 border-transparent text-white shadow-xs'
                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-orange-50/60'
                }`}
              >
                নগদ (Nagad)
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="sms-trx-input"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              নম্বর বা TrxID (ঐচ্ছিক)
            </label>
            <input
              id="sms-trx-input"
              type="text"
              value={trxInfo}
              onChange={(e) => handleTrxChange(e.target.value)}
              placeholder="যেমন: শেষ ৪ ডিজিট 4589 বা TrxID..."
              className="w-full min-h-[40px] px-3 py-2 text-sm rounded-xl border border-slate-200 bg-slate-50/70 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
            />
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <label
                htmlFor="sms-preview-textarea"
                className="text-xs font-semibold text-slate-700"
              >
                মেসেজ প্রিভিউ ({MOSQUE_NAME})
              </label>
              {customText !== null && (
                <button
                  type="button"
                  onClick={() => setCustomText(null)}
                  className="text-[11px] font-semibold text-blue-700 hover:underline cursor-pointer"
                >
                  মূল লেখায় ফিরুন
                </button>
              )}
            </div>
            <textarea
              id="sms-preview-textarea"
              rows={7}
              value={smsText}
              onChange={(e) => {
                setCustomText(e.target.value);
                setCopied(false);
              }}
              className="w-full p-3 text-xs sm:text-sm leading-relaxed rounded-xl border border-blue-200/80 bg-blue-50/35 text-slate-800 focus:outline-none focus:bg-white focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 resize-none"
            />
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200/80 bg-slate-50/70 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            বন্ধ করুন
          </button>
          <button
            type="button"
            onClick={() => void handleCopy()}
            className={`min-h-[44px] px-5 py-2 rounded-xl text-white text-sm font-bold inline-flex items-center gap-2 shadow-sm active:scale-[0.98] transition-all cursor-pointer ${
              copied
                ? 'bg-emerald-600 hover:bg-emerald-700'
                : 'bg-brand-gradient hover:opacity-95'
            }`}
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>কপি হয়েছে!</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>SMS কপি করুন</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
