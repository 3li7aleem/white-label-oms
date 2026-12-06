import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';

const NEW_APK_URL = 'https://github.com/3li7aleem/white-label-oms/releases';

const NewAndroidAppCard: React.FC<{ isAr: boolean }> = ({ isAr }) => {
  const [qr, setQr] = useState('');
  useEffect(() => { QRCode.toDataURL(NEW_APK_URL, { margin: 1, width: 240 }).then(setQr).catch(() => {}); }, []);
  return (
    <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm">
      <h4 className="text-base font-bold text-slate-900 dark:text-white">
        {isAr ? 'تطبيق الأندرويد الجديد (تجريبي) - الإصدار 1.0.2' : 'New Android app (trial) - version 1.0.2'}
      </h4>
      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
        {isAr ? 'يفتح لوحة الإدارة ويدعم إشعارات الطلبات الجديدة. التطبيق القديم أعلاه يبقى كما هو.' : 'Opens the staff app and supports new-order notifications. The old app above stays as it is.'}
      </p>
      <div className="mt-4 flex items-center gap-4">
        {qr && <img src={qr} alt="QR" className="w-28 h-28 rounded-lg" />}
        <a href={NEW_APK_URL} className="px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-bold">
          {isAr ? 'تحميل التطبيق الجديد' : 'Download new app'}
        </a>
      </div>
    </div>
  );
};
export default NewAndroidAppCard;
