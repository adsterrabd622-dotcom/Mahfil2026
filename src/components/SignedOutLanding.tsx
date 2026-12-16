import React, { useState } from 'react';
import { Eye, EyeOff, Lock, AlertCircle } from 'lucide-react';
import { DEFAULT_PASSCODE, hasCustomPasscode, verifyPasscode } from '../utils/passcode';

interface SignedOutLandingProps {
  onUnlock: () => void;
}

export const SignedOutLanding: React.FC<SignedOutLandingProps> = ({ onUnlock }) => {
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);

  const customPassSet = hasCustomPasscode();

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);
    if (!password.trim()) {
      setPasswordError('পাসওয়ার্ড দিন।');
      return;
    }

    setIsVerifying(true);
    try {
      const ok = await verifyPasscode(password);
      if (!ok) {
        setPasswordError('ভুল পাসওয়ার্ড! সঠিক পাসওয়ার্ড দিয়ে আবার চেষ্টা করুন।');
        return;
      }
      setPassword('');
      onUnlock();
    } finally {
      setIsVerifying(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F7F5] flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm bg-white rounded-2xl border border-stone-200/90 p-7 sm:p-8 shadow-sm">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-emerald-800 text-white flex items-center justify-center mx-auto">
            <Lock className="w-5 h-5" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900">
            Mahfil 2026
          </h1>
          <p className="text-sm text-stone-500">প্রবেশ করতে পাসওয়ার্ড দিন</p>
        </div>

        <form onSubmit={handlePasswordSubmit} className="mt-7 space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="mahfil-password"
              className="block text-sm font-semibold text-stone-800"
            >
              পাসওয়ার্ড
            </label>
            <div className="relative">
              <input
                id="mahfil-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setPasswordError(null);
                }}
                placeholder="পাসওয়ার্ড লিখুন"
                autoFocus
                autoComplete="current-password"
                className="w-full min-h-[48px] pl-3.5 pr-12 py-2.5 text-base rounded-xl border border-stone-300 bg-white text-stone-900 placeholder:text-stone-400 focus:outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15 transition-colors"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'পাসওয়ার্ড লুকান' : 'পাসওয়ার্ড দেখুন'}
                className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] flex items-center justify-center text-stone-500 hover:text-stone-800 rounded-lg cursor-pointer"
              >
                {showPassword ? (
                  <EyeOff className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Eye className="w-4 h-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          {passwordError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-800"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" aria-hidden="true" />
              <span>{passwordError}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={isVerifying}
            className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 active:scale-[0.99] text-white text-sm font-bold transition-all disabled:opacity-60 cursor-pointer"
          >
            {isVerifying ? 'যাচাই হচ্ছে...' : 'লগইন করুন'}
          </button>

          {!customPassSet && (
            <p className="text-xs text-stone-500 text-center pt-1">
              ডিফল্ট পাসওয়ার্ড:{' '}
              <span className="font-num font-semibold text-stone-700">
                {DEFAULT_PASSCODE}
              </span>
            </p>
          )}
        </form>
      </div>
    </div>
  );
};
