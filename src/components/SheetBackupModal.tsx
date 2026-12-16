import React, { useState } from 'react';
import {
  X,
  FileSpreadsheet,
  FilePlus2,
  Link2,
  CloudUpload,
  RefreshCw,
  ExternalLink,
  AlertCircle,
  Loader2,
  LogOut,
  CheckCircle2,
} from 'lucide-react';
import { SheetConfig } from '../types';

interface SheetBackupModalProps {
  isGoogleConnected: boolean;
  userEmail: string | null;
  sheetConfig: SheetConfig | null;
  totalEntries: number;
  unsyncedCount: number;
  isSigningIn: boolean;
  isBackingUp: boolean;
  isPulling: boolean;
  authNotice: string | null;
  onGoogleSignIn: () => Promise<void>;
  onGoogleDisconnect: () => Promise<void>;
  onCreateSheet: (title: string) => Promise<void>;
  onConnectSheet: (urlOrId: string) => Promise<void>;
  onBackupAllPending: () => Promise<void>;
  onPullFromSheet: () => Promise<void>;
  onClearSheetConfig: () => void;
  onClose: () => void;
}

export const SheetBackupModal: React.FC<SheetBackupModalProps> = ({
  isGoogleConnected,
  userEmail,
  sheetConfig,
  totalEntries,
  unsyncedCount,
  isSigningIn,
  isBackingUp,
  isPulling,
  authNotice,
  onGoogleSignIn,
  onGoogleDisconnect,
  onCreateSheet,
  onConnectSheet,
  onBackupAllPending,
  onPullFromSheet,
  onClearSheetConfig,
  onClose,
}) => {
  const [newSheetTitle, setNewSheetTitle] = useState('মাহফিল ২০২৬ ফান্ড ব্যাকআপ');
  const [existingUrl, setExistingUrl] = useState('');
  const [activeAction, setActiveAction] = useState<'create' | 'connect' | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setActiveAction('create');
    try {
      await onCreateSheet(newSheetTitle.trim() || 'মাহফিল ২০২৬ ফান্ড ব্যাকআপ');
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'নতুন শিট তৈরি করা যায়নি।');
    } finally {
      setActiveAction(null);
    }
  };

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    if (!existingUrl.trim()) {
      setLocalError('Google Sheet-এর লিংক অথবা ID দিন।');
      return;
    }
    setActiveAction('connect');
    try {
      await onConnectSheet(existingUrl.trim());
      setExistingUrl('');
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'শিট সংযুক্ত করা যায়নি।');
    } finally {
      setActiveAction(null);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 bg-stone-950/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div className="animate-sheet-enter bg-white w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl border border-stone-200 max-h-[92vh] overflow-y-auto p-6 shadow-lg space-y-5">
        <div className="w-10 h-1 bg-stone-300 rounded-full mx-auto -mt-2 mb-1 sm:hidden" aria-hidden="true" />
        {/* Header */}
        <div className="flex items-start justify-between gap-3 pb-4 border-b border-stone-200">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-800 flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-base font-bold text-stone-900">
                Google Sheet ব্যাকআপ
              </h3>
              <p className="text-xs text-stone-500">
                মোট {totalEntries} টি এন্ট্রি ·{' '}
                {unsyncedCount > 0 ? (
                  <span className="text-amber-700 font-semibold">
                    {unsyncedCount} টি ব্যাকআপ বাকি
                  </span>
                ) : (
                  <span className="text-emerald-700 font-semibold">
                    সব ব্যাকআপ সম্পন্ন
                  </span>
                )}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="বন্ধ করুন"
            className="min-h-[44px] min-w-[44px] -mr-2 -mt-2 flex items-center justify-center rounded-xl text-stone-500 hover:bg-stone-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {(localError || authNotice) && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl bg-red-50 border border-red-200 px-3.5 py-3 text-xs text-red-800"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" aria-hidden="true" />
            <span>{localError || authNotice}</span>
          </div>
        )}

        {/* State 1: Not Connected to Google yet */}
        {!isGoogleConnected ? (
          <div className="space-y-4">
            <p className="text-sm text-stone-600 leading-relaxed">
              অ্যাপের সব চাঁদার হিসাব নিরাপদ ব্যাকআপ হিসেবে আপনার{' '}
              <strong className="text-stone-900">Google Sheets</strong>-এ সংরক্ষণ করতে Google অ্যাকাউন্ট সংযুক্ত করুন। সংযুক্ত থাকলে প্রতিটি নতুন এন্ট্রি স্বয়ংক্রিয়ভাবে শিটে ব্যাকআপ হবে।
            </p>

            <div className="flex justify-center pt-1">
              <button
                type="button"
                disabled={isSigningIn}
                onClick={() => void onGoogleSignIn()}
                className="gsi-material-button"
              >
                <div className="gsi-material-button-content-wrapper">
                  <div className="gsi-material-button-icon">
                    <svg
                      version="1.1"
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 48 48"
                      style={{ display: 'block' }}
                      aria-hidden="true"
                    >
                      <path
                        fill="#EA4335"
                        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                      />
                      <path
                        fill="#4285F4"
                        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                      />
                      <path
                        fill="#34A853"
                        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                      />
                      <path fill="none" d="M0 0h48v48H0z" />
                    </svg>
                  </div>
                  <span className="gsi-material-button-contents">
                    {isSigningIn ? 'সংযুক্ত হচ্ছে...' : 'Sign in with Google'}
                  </span>
                </div>
              </button>
            </div>
          </div>
        ) : !sheetConfig ? (
          /* State 2: Signed in with Google, choose/create backup sheet */
          <div className="space-y-5">
            <div className="flex items-center justify-between text-xs text-stone-600">
              <span>
                অ্যাকাউন্ট: <strong className="text-stone-900">{userEmail}</strong>
              </span>
              <button
                type="button"
                onClick={() => void onGoogleDisconnect()}
                className="text-red-700 hover:underline font-semibold cursor-pointer"
              >
                অ্যাকাউন্ট বদলান
              </button>
            </div>

            <form onSubmit={handleCreate} className="space-y-2.5">
              <div className="flex items-center gap-2 text-sm font-bold text-stone-900">
                <FilePlus2 className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                <span>নতুন ব্যাকআপ Google Sheet তৈরি করুন</span>
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={newSheetTitle}
                  onChange={(e) => setNewSheetTitle(e.target.value)}
                  disabled={activeAction !== null}
                  className="flex-1 min-h-[44px] px-3 py-2 text-sm rounded-xl border border-stone-300 focus:outline-none focus:border-emerald-700"
                />
                <button
                  type="submit"
                  disabled={activeAction !== null}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-60 whitespace-nowrap cursor-pointer"
                >
                  {activeAction === 'create' ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      <span>তৈরি হচ্ছে...</span>
                    </>
                  ) : (
                    <span>তৈরি করুন</span>
                  )}
                </button>
              </div>
            </form>

            <div className="flex items-center gap-3">
              <div className="h-px flex-1 bg-stone-200" />
              <span className="text-xs text-stone-500">অথবা</span>
              <div className="h-px flex-1 bg-stone-200" />
            </div>

            <form onSubmit={handleConnect} className="space-y-2.5">
              <div className="flex items-center gap-2 text-sm font-bold text-stone-900">
                <Link2 className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                <span>আগের Google Sheet লিংক করুন</span>
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={existingUrl}
                  onChange={(e) => setExistingUrl(e.target.value)}
                  placeholder="https://docs.google.com/spreadsheets/d/..."
                  disabled={activeAction !== null}
                  className="flex-1 min-h-[44px] px-3 py-2 text-sm rounded-xl border border-stone-300 focus:outline-none focus:border-emerald-700"
                />
                <button
                  type="submit"
                  disabled={activeAction !== null}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-60 whitespace-nowrap cursor-pointer"
                >
                  {activeAction === 'connect' ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      <span>যুক্ত হচ্ছে...</span>
                    </>
                  ) : (
                    <span>যুক্ত করুন</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        ) : (
          /* State 3: Connected to Google Sheet Backup */
          <div className="space-y-4">
            <div className="rounded-xl bg-stone-50 border border-stone-200 p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-stone-900 truncate">
                  {sheetConfig.spreadsheetTitle}
                </span>
                <a
                  href={sheetConfig.spreadsheetUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-semibold text-emerald-800 hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  <span>শিট খুলুন</span>
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              </div>
              <p className="text-xs text-stone-600">
                <span>অ্যাকাউন্ট: {userEmail}</span>
                <span className="mx-1.5" aria-hidden="true">·</span>
                <span>ট্যাব: {sheetConfig.sheetName}</span>
              </p>
            </div>

            {/* Backup Pending Action */}
            {unsyncedCount > 0 ? (
              <button
                type="button"
                disabled={isBackingUp || isPulling}
                onClick={() => void onBackupAllPending()}
                className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-sm font-bold inline-flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
              >
                {isBackingUp ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>ব্যাকআপ হচ্ছে...</span>
                  </>
                ) : (
                  <>
                    <CloudUpload className="w-4 h-4" aria-hidden="true" />
                    <span>এক ক্লিকে ব্যাকআপ করুন ({unsyncedCount} টি এন্ট্রি)</span>
                  </>
                )}
              </button>
            ) : (
              <div className="flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-3 text-xs font-medium text-emerald-900">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
                <span>অ্যাপের সব এন্ট্রি Google Sheet-এ ব্যাকআপ করা আছে।</span>
              </div>
            )}

            {/* Pull/Restore from Sheet */}
            <button
              type="button"
              disabled={isBackingUp || isPulling}
              onClick={() => void onPullFromSheet()}
              className="w-full min-h-[46px] px-4 py-2.5 rounded-xl border border-stone-300 bg-white hover:bg-stone-50 text-stone-800 text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
            >
              <RefreshCw
                className={`w-4 h-4 ${isPulling ? 'animate-spin text-emerald-700' : ''}`}
                aria-hidden="true"
              />
              <span>
                {isPulling ? 'শিট থেকে সিঙ্ক হচ্ছে...' : 'Google Sheet থেকে তথ্য সিঙ্ক করুন'}
              </span>
            </button>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-stone-200 text-xs">
              <button
                type="button"
                onClick={onClearSheetConfig}
                className="min-h-[40px] px-2 font-semibold text-stone-600 hover:text-stone-900 cursor-pointer"
              >
                অন্য শিট বাছাই করুন
              </button>
              <button
                type="button"
                onClick={() => void onGoogleDisconnect()}
                className="min-h-[40px] px-2 font-semibold text-red-700 hover:text-red-800 inline-flex items-center gap-1 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Google ডিসকানেক্ট</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
