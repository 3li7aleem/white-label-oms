import React, { useEffect, useState } from 'react';
import { disableStaffPush, enableStaffPush, getPushState } from '../../src/webPush';

const PushNotificationsCard: React.FC<{ isAr: boolean }> = ({ isAr }) => {
  const [state, setState] = useState<'unsupported' | 'denied' | 'on' | 'off'>('off');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { getPushState().then(setState).catch(() => setState('unsupported')); }, []);
  const toggle = async () => {
    setBusy(true); setError('');
    try {
      if (state === 'on') await disableStaffPush(); else await enableStaffPush();
      setState(await getPushState());
    } catch (e: any) { setError(String(e?.message || e)); }
    setBusy(false);
  };
  const label: Record<string, string> = isAr
    ? { unsupported: 'غير مدعوم على هذا الجهاز', denied: 'الإشعارات محظورة من إعدادات الجهاز', on: 'مفعّلة', off: 'غير مفعّلة' }
    : { unsupported: 'Not supported on this device', denied: 'Blocked in device settings', on: 'On', off: 'Off' };
  return (
    <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm">
      <h4 className="text-base font-bold text-slate-900 dark:text-white">
        {isAr ? 'إشعارات الطلبات الجديدة من المتجر' : 'New store order notifications'}
      </h4>
      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
        {isAr ? 'للموظفين فقط. تصل على هذا الجهاز عند وصول طلب جديد من المتجر.' : 'Staff only. Arrives on this device when a new store order comes in.'}
      </p>
      <div className="mt-4 flex items-center gap-3">
        <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">{label[state]}</span>
        {(state === 'on' || state === 'off') && (
          <button onClick={toggle} disabled={busy} className="px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-bold disabled:opacity-50">
            {state === 'on' ? (isAr ? 'إيقاف' : 'Turn off') : (isAr ? 'تفعيل' : 'Turn on')}
          </button>
        )}
      </div>
      {error && <p className="text-xs text-red-600 mt-2">{error}</p>}
    </div>
  );
};
export default PushNotificationsCard;
