import React, { useState } from 'react';
import { Mail, Lock, User as UserIcon, ShieldCheck } from 'lucide-react';
import { useAppContext } from '../../contexts/AppContext';
import { useTranslation } from '../../contexts/LanguageContext';

const url = String(import.meta.env.VITE_SUPABASE_URL || '').trim();
const key = String(import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

async function rpc(name: string, body: object) {
  const res = await fetch(new URL(`/rest/v1/rpc/${name}`, url), {
    method: 'POST',
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(20000),
  });
  const text = await res.text();
  let data: any = null;
  try { data = text ? JSON.parse(text) : null; } catch {}
  if (!res.ok) throw new Error(String(data?.message || 'Request failed'));
  return data;
}

/** True when this install has no administrator yet. Fails closed (false) on any error. */
export async function checkSetupRequired(): Promise<boolean> {
  try {
    if (!url || !key) return false;
    return (await rpc('oms_setup_required', {})) === true;
  } catch {
    return false;
  }
}

const inputCls = 'bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-sm rounded-xl focus:ring-2 focus:ring-primary block w-full ps-10 p-3';
const labelCls = 'block mb-1.5 text-xs font-bold text-slate-700 dark:text-slate-300';

const FirstAdminForm: React.FC = () => {
  const { login } = useAppContext();
  const { language } = useTranslation();
  const ar = language === 'ar';
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!name.trim() || !email.trim()) return setError(ar ? 'أدخل الاسم والبريد الإلكتروني.' : 'Enter your name and email.');
    if (password.length < 8) return setError(ar ? 'كلمة المرور يجب ألا تقل عن 8 أحرف.' : 'Password must be at least 8 characters.');
    if (password !== confirm) return setError(ar ? 'كلمتا المرور غير متطابقتين.' : 'Passwords do not match.');
    setBusy(true);
    try {
      await rpc('create_first_admin', { p_email: email, p_password: password, p_name: name });
      await login(email, password);
    } catch (err: any) {
      const m = String(err?.message || '');
      setError(/already completed/i.test(m)
        ? (ar ? 'تم إنشاء المدير مسبقاً. أعد تحميل الصفحة وسجّل الدخول.' : 'An administrator already exists. Reload the page and sign in.')
        : (m || (ar ? 'تعذر إنشاء الحساب.' : 'Could not create the account.')));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="w-full flex justify-center">
      <form onSubmit={submit} dir={ar ? 'rtl' : 'ltr'}
        className="bg-white/95 dark:bg-slate-900/95 border border-slate-200/90 dark:border-slate-800 rounded-3xl shadow-2xl w-full max-w-md p-7 space-y-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-[#14213D] text-amber-400 rounded-2xl"><ShieldCheck className="w-5 h-5" /></div>
          <div>
            <h3 className="text-xl font-black text-slate-900 dark:text-white">{ar ? 'إنشاء حساب المدير' : 'Create the administrator'}</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {ar ? 'خطوة لمرة واحدة. اختر بريدك وكلمة مرورك.' : 'One-time step. Choose your own email and password.'}
            </p>
          </div>
        </div>
        {error && <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 text-center font-medium">{error}</div>}
        <div>
          <label className={labelCls}>{ar ? 'الاسم' : 'Full name'}</label>
          <div className="relative"><UserIcon className="absolute start-3.5 top-3.5 w-4 h-4 text-slate-400" />
            <input id="admin-name" className={inputCls} value={name} onChange={e => setName(e.target.value)} autoComplete="name" required /></div>
        </div>
        <div>
          <label className={labelCls}>{ar ? 'البريد الإلكتروني' : 'Email'}</label>
          <div className="relative"><Mail className="absolute start-3.5 top-3.5 w-4 h-4 text-slate-400" />
            <input id="admin-email" type="email" className={inputCls} value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" required /></div>
        </div>
        <div>
          <label className={labelCls}>{ar ? 'كلمة المرور (8 أحرف على الأقل)' : 'Password (min 8 characters)'}</label>
          <div className="relative"><Lock className="absolute start-3.5 top-3.5 w-4 h-4 text-slate-400" />
            <input id="admin-password" type="password" className={inputCls} value={password} onChange={e => setPassword(e.target.value)} autoComplete="new-password" required /></div>
        </div>
        <div>
          <label className={labelCls}>{ar ? 'تأكيد كلمة المرور' : 'Confirm password'}</label>
          <div className="relative"><Lock className="absolute start-3.5 top-3.5 w-4 h-4 text-slate-400" />
            <input id="admin-confirm" type="password" className={inputCls} value={confirm} onChange={e => setConfirm(e.target.value)} autoComplete="new-password" required /></div>
        </div>
        <button type="submit" disabled={busy}
          className="w-full text-white bg-primary hover:bg-primary-hover font-bold rounded-xl text-sm py-3.5 disabled:opacity-50">
          {busy ? (ar ? 'جارٍ الإنشاء...' : 'Creating...') : (ar ? 'إنشاء الحساب والدخول' : 'Create account and sign in')}
        </button>
      </form>
    </div>
  );
};

export default FirstAdminForm;
