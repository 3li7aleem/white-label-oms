import React, { useState, useEffect } from 'react';
import { useTranslation } from '../../contexts/LanguageContext';
import { useAppContext } from '../../contexts/AppContext';
import { KeyRound, Delete, ArrowRight, ArrowLeft, ShieldCheck, CheckCircle2, AlertCircle } from 'lucide-react';
import Logo from '../layout/Logo';

interface PinLoginViewProps {
  onSuccess?: () => void;
  onSwitchToEmail?: () => void;
  isModal?: boolean;
}

const PinLoginView: React.FC<PinLoginViewProps> = ({ onSuccess, onSwitchToEmail, isModal = false }) => {
  const { t, language } = useTranslation();
  
  
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const { users, loginWithPin } = useAppContext();
  const [success, setSuccess] = useState(false);
  const [selectedUser, setSelectedUser] = useState<string | null>(null);

  const isRtl = language === 'ar';
  // Web staff PINs: 6 digits for sellers, 8 digits for admins (checked server-side).
  const MAX_PIN_LENGTH = 8;
  const MAX_FAILED_ATTEMPTS = 5;
  const LOCKOUT_MS = 60_000;

  const [failedAttempts, setFailedAttempts] = useState<number>(() => {
    try { return Number(localStorage.getItem('oms_pin_failed_attempts') || '0') || 0; } catch { return 0; }
  });
  const [lockoutUntil, setLockoutUntil] = useState<number>(() => {
    try { return Number(localStorage.getItem('oms_pin_lockout_until') || '0') || 0; } catch { return 0; }
  });
  const [remainingLockSec, setRemainingLockSec] = useState<number>(0);

  useEffect(() => {
    const tick = () => {
      const diff = Math.max(0, Math.ceil((lockoutUntil - Date.now()) / 1000));
      setRemainingLockSec(diff);
      if (diff === 0 && lockoutUntil > 0) {
        setLockoutUntil(0);
        setFailedAttempts(0);
        try {
          localStorage.removeItem('oms_pin_lockout_until');
          localStorage.removeItem('oms_pin_failed_attempts');
        } catch {}
      }
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [lockoutUntil]);

  const isLockedOut = remainingLockSec > 0;

  const handleKeyPress = (num: string) => {
    if (isLockedOut || isLoading) return;
    if (pin.length < MAX_PIN_LENGTH) {
      setError('');
      setPin(prev => prev + num);
    }
  };

  const handleDelete = () => {
    if (isLockedOut || isLoading) return;
    setError('');
    setPin(prev => prev.slice(0, -1));
  };

  const handleClear = () => {
    setError('');
    setPin('');
  };

  // Auto-submit on 6 digits (or 4 digits only if a legacy 4-digit PIN exists for an active user)
  useEffect(() => {
    if (isLockedOut || isLoading) return;
    if (pin.length === 8) handlePinSubmit(pin);
  }, [pin, isLockedOut]);

  const handlePinSubmit = async (pinToSubmit: string) => {
    if (isLockedOut) return;
    if (pinToSubmit.length !== 6 && pinToSubmit.length !== 8) {
      setError(language === 'ar' ? 'يرجى إدخال رمز PIN (6 أرقام للبائع و8 للمدير)' : 'Enter your PIN (6 digits for sellers, 8 for admins)');
      return;
    }
    setIsLoading(true);
    setError('');

    try {
      if (typeof window !== 'undefined' && (window as any).omsDesktop) {
        // Desktop: the Electron main process calls the server PIN check and opens the session.
        await loginWithPin(pinToSubmit);
      } else {
        await (await import('../../src/supabaseStaffAuth')).sellerPin('login', pinToSubmit);
      }
      setFailedAttempts(0);
      setLockoutUntil(0);
      try {
        localStorage.removeItem('oms_pin_failed_attempts');
        localStorage.removeItem('oms_pin_lockout_until');
      } catch {}
      setSuccess(true);
      setTimeout(() => {
        if (onSuccess) {
          onSuccess();
        }
      }, 400);
    } catch (err: any) {
      const message = String(err?.message || '').replace(/^Error invoking remote method '[^']*': (Error: )?/, '');
      const wrongPin = message.startsWith('رمز الدخول غير صحيح');
      const tooMany = message.startsWith('محاولات كثيرة');
      const lock = () => {
        const until = Date.now() + LOCKOUT_MS;
        setLockoutUntil(until);
        try { localStorage.setItem('oms_pin_lockout_until', String(until)); } catch {}
        setError(language === 'ar'
          ? 'تم تجاوز الحد المسموح للمحاولات الخاطئة. تم قفل الدخول بالرمز لمدة دقيقة واحدة.'
          : 'Too many failed attempts. PIN sign-in is locked for 1 minute.');
      };
      if (wrongPin) {
        const nextAttempts = failedAttempts + 1;
        setFailedAttempts(nextAttempts);
        try { localStorage.setItem('oms_pin_failed_attempts', String(nextAttempts)); } catch {}
        if (nextAttempts >= MAX_FAILED_ATTEMPTS) lock();
        else {
          const left = MAX_FAILED_ATTEMPTS - nextAttempts;
          setError(language === 'ar'
            ? `رمز الدخول غير صحيح. المحاولات المتبقية: ${left} من ${MAX_FAILED_ATTEMPTS}.`
            : `Wrong PIN. Attempts remaining: ${left} of ${MAX_FAILED_ATTEMPTS}.`);
        }
      } else if (tooMany) {
        lock();
      } else {
        setError(message || (language === 'ar' ? 'تعذر الاتصال بخدمة الدخول.' : 'Sign-in service unavailable.'));
      }
      setPin('');
    } finally {
      setIsLoading(false);
    }
  };

  // Keyboard support (0-9, Backspace, Enter, Escape)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isLockedOut) return;
      if (/^[0-9]$/.test(e.key)) {
        handleKeyPress(e.key);
      } else if (e.key === 'Backspace') {
        handleDelete();
      } else if (e.key === 'Enter' && pin.length >= 6) {
        e.preventDefault();
        handlePinSubmit(pin);
      } else if (e.key === 'Escape') {
        handleClear();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [pin, isLockedOut]);

  // List of active users with PIN or names for quick selection
  const activeStaff = users.filter(u => u.status === 'Active');

  return (
    <div className="flex flex-col items-center justify-center w-full max-w-sm mx-auto select-none">
      {/* Visual Header */}
      <div className="flex flex-col items-center mb-6 text-center">
        <div className="w-14 h-14 rounded-2xl bg-primary/10 dark:bg-primary/20 text-primary flex items-center justify-center mb-3 shadow-inner ring-4 ring-primary/5">
          <KeyRound className="w-7 h-7 animate-pulse" />
        </div>
        <h3 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white">
          {language === 'ar' ? 'الدخول السريع برمز PIN' : 'Quick PIN Login'}
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-xs">
          {language === 'ar' 
            ? 'أدخل رمز المرور (6 أرقام للبائع، 8 للمدير) للوصول إلى النظام' 
            : 'Enter your security PIN (6 digits seller, 8 digits admin) to access the terminal'}
        </p>
      </div>

      {/* PIN Dots Indicator (6 slots) */}
      <div className={`flex items-center justify-center gap-2.5 my-4 py-2 transition-all ${error ? 'animate-shake' : ''}`}>
        {Array.from({ length: MAX_PIN_LENGTH }, (_, index) => index).map((index) => {
          const isFilled = pin.length > index;
          return (
            <div
              key={index}
              className={`w-3.5 h-3.5 rounded-full transition-all duration-200 border-2 ${
                isFilled
                  ? 'bg-primary border-primary scale-125 shadow-md shadow-primary/40'
                  : 'bg-transparent border-slate-300 dark:border-slate-700'
              }`}
            />
          );
        })}
      </div>

      {/* Lockout / Error / Success Feedback */}
      <div className="min-h-[28px] mb-2 flex items-center justify-center text-center px-2">
        {isLockedOut && (
          <div className="flex items-center gap-1.5 text-xs font-bold text-amber-600 dark:text-amber-400">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>
              {language === 'ar'
                ? `تم قفل الدخول مؤقتاً — حاول بعد ${Math.floor(remainingLockSec / 60)}:${String(remainingLockSec % 60).padStart(2, '0')} دقيقة`
                : `Temporarily locked — retry in ${Math.floor(remainingLockSec / 60)}:${String(remainingLockSec % 60).padStart(2, '0')}`}
            </span>
          </div>
        )}
        {!isLockedOut && error && (
          <div className="flex items-center gap-1.5 text-xs font-semibold text-rose-500 dark:text-rose-400 animate-shake">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {success && (
          <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400 animate-bounce">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>{language === 'ar' ? 'تم الدخول بنجاح!' : 'Access Granted!'}</span>
          </div>
        )}
      </div>

      {/* Numeric Keypad Grid */}
      <div className="grid grid-cols-3 gap-3 w-full max-w-[280px]">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
          <button
            key={digit}
            type="button"
            onClick={() => handleKeyPress(digit)}
            disabled={isLoading}
            className="h-14 rounded-2xl bg-slate-100 hover:bg-slate-200/90 active:scale-95 dark:bg-slate-800/80 dark:hover:bg-slate-700 dark:text-white text-xl font-bold text-slate-800 transition-all shadow-sm border border-slate-200/60 dark:border-slate-700/60 flex items-center justify-center"
          >
            {digit}
          </button>
        ))}

        {/* Clear Button */}
        <button
          type="button"
          onClick={handleClear}
          disabled={isLoading || pin.length === 0}
          className="h-14 rounded-2xl bg-transparent hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold text-slate-500 dark:text-slate-400 transition-all active:scale-95 disabled:opacity-30 flex items-center justify-center uppercase tracking-wider"
        >
          {language === 'ar' ? 'مسح' : 'Clear'}
        </button>

        {/* '0' Button */}
        <button
          type="button"
          onClick={() => handleKeyPress('0')}
          disabled={isLoading}
          className="h-14 rounded-2xl bg-slate-100 hover:bg-slate-200/90 active:scale-95 dark:bg-slate-800/80 dark:hover:bg-slate-700 dark:text-white text-xl font-bold text-slate-800 transition-all shadow-sm border border-slate-200/60 dark:border-slate-700/60 flex items-center justify-center"
        >
          0
        </button>

        {/* Delete Single Digit */}
        <button
          type="button"
          onClick={handleDelete}
          disabled={isLoading || pin.length === 0}
          className="h-14 rounded-2xl bg-slate-100/60 hover:bg-slate-200 dark:bg-slate-800/50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 transition-all active:scale-95 disabled:opacity-30 flex items-center justify-center"
        >
          <Delete className="w-5 h-5" />
        </button>
      </div>

      {/* Explicit Login Submit Button (works for both 4-digit legacy & 6-digit PINs) */}
      <button
        type="button"
        onClick={() => handlePinSubmit(pin)}
        disabled={isLoading || isLockedOut || pin.length < 6}
        className="mt-4 w-full max-w-[280px] py-3 rounded-2xl bg-slate-900 hover:bg-slate-800 dark:bg-amber-500 dark:hover:bg-amber-400 text-white dark:text-slate-950 font-black text-sm shadow-md transition active:scale-98 disabled:opacity-40 cursor-pointer"
      >
        {isLoading
          ? (language === 'ar' ? 'جاري التحقق...' : 'Verifying...')
          : (language === 'ar' ? 'تسجيل الدخول' : 'Sign In')}
      </button>

      {/* Switch to Email Login if requested */}
      {onSwitchToEmail && (
        <div className="mt-6 pt-4 border-t border-slate-200 dark:border-slate-800 w-full text-center">
          <button
            type="button"
            onClick={onSwitchToEmail}
            className="text-xs font-semibold text-primary hover:text-primary-hover transition flex items-center justify-center gap-1.5 mx-auto"
          >
            <span>{language === 'ar' ? 'تسجيل الدخول بالبريد الإلكتروني وكلمة المرور' : 'Login with Email and Password'}</span>
            {isRtl ? <ArrowLeft className="w-3.5 h-3.5" /> : <ArrowRight className="w-3.5 h-3.5" />}
          </button>
        </div>
      )}

      {/* Staff Quick Avatars hint (if staff members exist) */}
      {activeStaff.length > 0 && (
        <div className="mt-4 flex items-center gap-2 overflow-x-auto max-w-full py-1">
          <span className="text-[10px] text-slate-400 dark:text-slate-500 font-medium whitespace-nowrap">
            {language === 'ar' ? 'المستخدمون النشطون:' : 'Active Staff:'}
          </span>
          <div className="flex items-center -space-x-1 rtl:space-x-reverse">
            {activeStaff.slice(0, 4).map((user) => (
              <div
                key={user.id}
                title={`${user.name} (${user.role})`}
                className="w-6 h-6 rounded-full bg-primary/20 text-primary border-2 border-white dark:border-slate-900 flex items-center justify-center text-[10px] font-bold"
              >
                {user.name.charAt(0)}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default PinLoginView;
