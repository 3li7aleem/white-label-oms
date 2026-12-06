import React, { useEffect, useState } from 'react';
import { Eye, RefreshCw } from 'lucide-react';
import { useTranslation } from '../../contexts/LanguageContext';
import { StoreVisitorService } from '../../src/dataService';

const StoreVisitorStatsPanel: React.FC = () => {
  const { language } = useTranslation();
  const isAr = language === 'ar';
  const [stats, setStats] = useState<{ total: number; today: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  const refresh = async () => {
    setLoading(true);
    try { setStats(await StoreVisitorService.getStats()); setFailed(false); }
    catch (error) { setFailed(true); console.warn('Could not load storefront visitor stats:', error); }
    finally { setLoading(false); }
  };

  useEffect(() => {
    void refresh();
  }, []);

  const number = (value: number) => new Intl.NumberFormat(isAr ? 'ar-BH-u-nu-latn' : 'en-US').format(value);
  return (
    <section className="mb-5 rounded-2xl border border-border bg-card p-4 shadow-sm dark:border-dark-border dark:bg-dark-card" aria-live="polite">
      <div className="mb-3 flex items-center gap-2">
        <Eye className="h-5 w-5 text-amber-500" />
        <h3 className="text-base font-bold text-text-primary dark:text-dark-text-primary">{isAr ? 'زوار المتجر' : 'Store visitors'}</h3>
        <button type="button" onClick={() => void refresh()} aria-label={isAr ? 'تحديث عدد الزوار' : 'Refresh visitor count'} className="ms-auto inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800">
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>
      {failed && <p role="status" className="mb-3 text-sm text-amber-700 dark:text-amber-300">{isAr ? 'تعذر تحميل الإحصاءات الآن. حاول التحديث لاحقاً.' : 'Visitor counts are unavailable right now. Try refreshing later.'}</p>}
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-900">
          <div className="text-xs text-text-secondary dark:text-dark-text-secondary">{isAr ? 'اليوم' : 'Today'}</div>
          <div className="mt-1 text-xl font-black tabular-nums">{stats ? number(stats.today) : loading ? '…' : '—'}</div>
        </div>
        <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-900">
          <div className="text-xs text-text-secondary dark:text-dark-text-secondary">{isAr ? 'الإجمالي' : 'Total'}</div>
          <div className="mt-1 text-xl font-black tabular-nums">{stats ? number(stats.total) : loading ? '…' : '—'}</div>
        </div>
      </div>
      <p className="mt-2 text-xs text-text-secondary dark:text-dark-text-secondary">{isAr ? 'زيارات فريدة لكل متصفح في اليوم' : 'Unique visits per browser per day'}</p>
    </section>
  );
};

export default StoreVisitorStatsPanel;
