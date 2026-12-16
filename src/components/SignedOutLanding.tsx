import React, { useState } from 'react';
import { Eye, EyeOff, ShieldCheck, AlertCircle, ArrowRight } from 'lucide-react';
import { verifyPasscode } from '../utils/passcode';

interface SignedOutLandingProps {
  onUnlock: () => void;
}

export const SignedOutLanding: React.FC<SignedOutLandingProps> = ({ onUnlock }) => {
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);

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
    <div
      className="min-h-dvh bg-[#0b132b] flex items-center justify-center px-4 py-10"
      style={{
        backgroundImage:
          'radial-gradient(circle at 20% 15%, rgba(37, 99, 235, 0.3) 0%, transparent 48%), radial-gradient(circle at 85% 85%, rgba(14, 165, 233, 0.22) 0%, transparent 50%)',
      }}
    >
      <div className="animate-modal-enter w-full max-w-[390px] bg-white rounded-3xl shadow-[0_24px_60px_-15px_rgba(0,0,0,0.48)] overflow-hidden border border-white/20">
        <div className="bg-brand-gradient px-7 pt-7 pb-6 text-center text-white">
          <div className="w-12 h-12 rounded-2xl bg-white/15 backdrop-blur-xs border border-white/25 text-white flex items-center justify-center mx-auto shadow-xs">
            <ShieldCheck className="w-6 h-6 text-sky-300" aria-hidden="true" />
          </div>
          <h1 className="mt-3.5 font-display text-2xl font-extrabold tracking-tight text-white">
            Mahfil 2026
          </h1>
          <p className="mt-1 text-xs font-medium text-blue-100/90">
            মাহফিল ফান্ড কালেকশন ও খরচ হিসাব
          </p>
        </div>

        <form onSubmit={handlePasswordSubmit} className="p-6 sm:p-7 space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="mahfil-password"
              className="block text-xs font-semibold text-slate-700"
            >
              অ্যাপ পাসওয়ার্ড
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
                className="w-full min-h-[48px] pl-4 pr-12 py-2.5 text-base rounded-xl border border-slate-200 bg-slate-50/70 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 transition-all"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'পাসওয়ার্ড লুকান' : 'পাসওয়ার্ড দেখুন'}
                className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-400 hover:text-slate-700 rounded-lg transition-colors cursor-pointer"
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
              className="animate-panel-fade flex items-start gap-2 rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-800"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" aria-hidden="true" />
              <span>{passwordError}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={isVerifying}
            className="w-full min-h-[48px] px-5 py-2.5 rounded-xl bg-collection-gradient hover:opacity-95 active:scale-[0.985] text-white text-sm font-bold inline-flex items-center justify-center gap-2 shadow-md transition-all disabled:opacity-60 cursor-pointer"
          >
            <span>{isVerifying ? 'যাচাই হচ্ছে...' : 'প্রবেশ করুন'}</span>
            {!isVerifying && <ArrowRight className="w-4 h-4" aria-hidden="true" />}
          </button>
        </form>
      </div>
    </div>
  );
};
