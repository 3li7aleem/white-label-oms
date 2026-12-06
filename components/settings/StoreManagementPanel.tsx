import React, { useState, useEffect } from 'react';
import {
  Store, Globe, Truck, CreditCard, History, Eye, Save, Rocket, RotateCcw,
  Monitor, Smartphone, Clock, CheckCircle2, AlertTriangle, Plus, Trash2,
  ExternalLink, ShieldAlert, CalendarClock, Sparkles, RefreshCw, Tag, Ticket, Layers, Palette, Package, FileText, BarChart3, ShoppingBag, ShieldCheck
} from 'lucide-react';
import { useStoreConfig } from '../../contexts/StoreConfigContext';
import { useAppContext } from '../../contexts/AppContext';
import { useTranslation } from '../../contexts/LanguageContext';
import { StoreConfigData, StoreDeliveryZone } from '../../types';
import { STOREFRONT_ORIGIN } from '../../lib/surfaceMode';
import { bahrainDateTimeLocalToISO, formatBahrainDateTime, getBahrainDateTimeLocalString } from '../../lib/utils';
import StorePromotionsBundlesTab from './StorePromotionsBundlesTab';
import StoreDesignProductsPagesTab from './StoreDesignProductsPagesTab';
import StoreOrdersReportsGovernanceTab from './StoreOrdersReportsGovernanceTab';

type StoreSubTab = 'dashboard' | 'general' | 'design' | 'products' | 'promotions' | 'coupons' | 'bundles' | 'orders' | 'payment_delivery' | 'pages' | 'governance' | 'publish_history';

const StoreManagementPanel: React.FC = () => {
  const {
    storeDoc,
    isSaving,
    syncStatus,
    saveDraft,
    publishDraft,
    schedulePublish,
    discardDraft,
    restoreRevision,
  } = useStoreConfig();
  const { currentUser } = useAppContext();
  const { language } = useTranslation();
  const isAr = language === 'ar';

  const [subTab, setSubTab] = useState<StoreSubTab>('dashboard');
  const [form, setForm] = useState<StoreConfigData>(storeDoc.draft);
  const [isDirty, setIsDirty] = useState(false);
  const [publishNote, setPublishNote] = useState('');
  const [scheduleInput, setScheduleInput] = useState(() => storeDoc.scheduledPublishAt ? getBahrainDateTimeLocalString(new Date(storeDoc.scheduledPublishAt)) : '');
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [showInlinePreview, setShowInlinePreview] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);

  const actorName = currentUser?.name || currentUser?.email || 'Admin';
  const actorId = currentUser?.id || 'system_admin';

  // Sync local form when storeDoc.draft updates from outside (e.g. restore revision / discard)
  useEffect(() => {
    setForm(storeDoc.draft);
    setScheduleInput(storeDoc.scheduledPublishAt ? getBahrainDateTimeLocalString(new Date(storeDoc.scheduledPublishAt)) : '');
    setIsDirty(false);
  }, [storeDoc.lastUpdatedAt]);

  const showNotice = (type: 'success' | 'error' | 'info', text: string) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback(null), 4000);
  };

  const updateField = <K extends keyof StoreConfigData>(key: K, value: StoreConfigData[K]) => {
    setForm(prev => ({ ...prev, [key]: value }));
    setIsDirty(true);
  };

  const handleSaveDraft = async () => {
    try {
      await saveDraft(form, actorName, actorId);
      setIsDirty(false);
      showNotice('success', isAr ? 'تم حفظ المسودة بنجاح (لم تُنشر للزوار بعد).' : 'Draft saved successfully (not yet live).');
    } catch {
      showNotice('error', isAr ? 'تعذر حفظ المسودة على السحابة. تحقق من الاتصال ثم أعد المحاولة.' : 'Could not save the draft to the cloud. Check your connection and try again.');
    }
  };

  const handlePublishNow = async () => {
    try {
      await publishDraft(actorName, publishNote.trim() || undefined, actorId, form);
      setPublishNote('');
      setIsDirty(false);
      showNotice('success', isAr ? 'تم نشر التعديلات على المتجر الإلكتروني مباشرة! 🚀' : 'Storefront changes published live! 🚀');
    } catch {
      showNotice('error', isAr ? 'لم يتم النشر. تعذر حفظ التغييرات على السحابة؛ تحقق من الاتصال ثم أعد المحاولة.' : 'Not published. The changes could not be saved to the cloud; check your connection and try again.');
    }
  };

  const handleSchedule = async () => {
    if (!scheduleInput) {
      showNotice('error', isAr ? 'يرجى تحديد تاريخ ووقت النشر أولاً.' : 'Please pick a publish date and time first.');
      return;
    }
    try {
      await schedulePublish(bahrainDateTimeLocalToISO(scheduleInput), actorName, actorId, isDirty ? form : undefined);
      setIsDirty(false);
      showNotice('info', isAr ? 'تمت جدولة نشر التعديلات تلقائياً.' : 'Scheduled publish saved.');
    } catch {
      showNotice('error', isAr ? 'تعذر حفظ جدولة النشر على السحابة.' : 'Could not save the scheduled publish to the cloud.');
    }
  };

  const handleCancelSchedule = async () => {
    await schedulePublish(null, actorName, actorId);
    setScheduleInput('');
    showNotice('info', isAr ? 'تم إلغاء جدولة النشر.' : 'Scheduled publish cancelled.');
  };

  const handleDiscard = async () => {
    if (!window.confirm(isAr ? 'هل تريد التراجع عن جميع التعديلات غير المنشورة والعودة للنسخة المنشورة حالياً؟' : 'Discard all unpublished draft changes?')) return;
    await discardDraft(actorName, actorId);
    showNotice('info', isAr ? 'تم التراجع واستعادة النسخة المنشورة.' : 'Draft discarded.');
  };

  const handleRestoreRevision = async (revId: string) => {
    if (!window.confirm(isAr ? 'سيتم تحميل هذا الإصدار داخل المسودة للمعاينة قبل النشر. هل تريد المتابعة؟' : 'Restore this revision into draft for preview?')) return;
    await restoreRevision(revId, actorName, actorId);
    showNotice('success', isAr ? 'تمت استعادة الإصدار إلى المسودة. يمكنك معاينته ثم الضغط على «نشر الآن».' : 'Revision loaded into draft. Preview and publish when ready.');
  };

  const addZone = () => {
    const nextZone: StoreDeliveryZone = {
      id: `zone_${Date.now()}`,
      nameAr: 'منطقة جديدة',
      nameEn: 'New Zone',
      fee: 0,
      estimatedTimeAr: 'خلال 24 – 48 ساعة',
      estimatedTimeEn: '24 – 48 hours',
      enabled: true,
    };
    updateField('delivery', { ...form.delivery, zones: [...form.delivery.zones, nextZone] });
  };

  const updateZone = (id: string, partial: Partial<StoreDeliveryZone>) => {
    updateField('delivery', {
      ...form.delivery,
      zones: form.delivery.zones.map(z => (z.id === id ? { ...z, ...partial } : z)),
    });
  };

  const removeZone = (id: string) => {
    updateField('delivery', {
      ...form.delivery,
      zones: form.delivery.zones.filter(z => z.id !== id),
    });
  };

  const previewUrl = typeof window !== 'undefined'
    ? `${window.location.origin}/?surface=store&preview=draft`
    : `${STOREFRONT_ORIGIN}/?surface=store&preview=draft`;

  const inputCls = 'w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-amber-400 outline-none';
  const labelCls = 'block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5';

  return (
    <div className="space-y-6" dir={isAr ? 'rtl' : 'ltr'}>
      {/* ============================================================== */}
      {/* TOP STATUS, SYNC & DRAFT/PUBLISH CONTROL BAR                   */}
      {/* ============================================================== */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <Store className="w-6 h-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                  {isAr ? 'إدارة المتجر الإلكتروني' : 'Online Store Management'}
                </h3>
                <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                  form.maintenanceMode
                    ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                    : form.storeEnabled
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                }`}>
                  {form.maintenanceMode
                    ? (isAr ? 'وضع الصيانة مفعّل' : 'Maintenance Mode')
                    : form.storeEnabled
                      ? (isAr ? 'المتجر نشط ومفتوح' : 'Store Live')
                      : (isAr ? 'المتجر متوقف مؤقتاً' : 'Store Disabled')}
                </span>
                <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                  syncStatus === 'synced'
                    ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
                    : syncStatus === 'saving'
                      ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                      : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}>
                  {syncStatus === 'synced'
                    ? (isAr ? 'متزامن سحابياً' : 'Cloud Synced')
                    : syncStatus === 'saving'
                      ? (isAr ? 'جاري الحفظ...' : 'Saving...')
                      : (isAr ? 'محفوظ محلياً' : 'Local Cache')}
                </span>
                {(isDirty || storeDoc.hasUnpublishedChanges) && (
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-500 text-slate-950">
                    {isAr ? 'مسودة غير منشورة' : 'Unpublished Draft'}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                {isAr
                  ? `آخر تحديث: ${formatBahrainDateTime(storeDoc.lastUpdatedAt, 'ar-BH')} بواسطة ${storeDoc.lastUpdatedBy}`
                  : `Last updated: ${formatBahrainDateTime(storeDoc.lastUpdatedAt, 'en-US')} by ${storeDoc.lastUpdatedBy}`}
              </p>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleSaveDraft}
              disabled={isSaving}
              className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-white font-bold text-xs flex items-center gap-1.5 transition disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{isAr ? 'حفظ كمسودة' : 'Save Draft'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setSubTab('publish_history');
                setShowInlinePreview(true);
              }}
              className="px-3.5 py-2 rounded-xl bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 border border-indigo-500/30 font-bold text-xs flex items-center gap-1.5 transition"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>{isAr ? 'معاينة' : 'Preview'}</span>
            </button>

            {(isDirty || storeDoc.hasUnpublishedChanges) && (
              <button
                type="button"
                onClick={handleDiscard}
                disabled={isSaving}
                className="px-3 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 font-bold text-xs flex items-center gap-1.5 transition"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{isAr ? 'تراجع' : 'Discard'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={handlePublishNow}
              disabled={isSaving}
              className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs shadow-md shadow-amber-500/20 flex items-center gap-1.5 transition disabled:opacity-50"
            >
              {isSaving ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Rocket className="w-3.5 h-3.5" />}
              <span>{isAr ? 'نشر التعديلات الآن' : 'Publish Now'}</span>
            </button>
          </div>
        </div>

        {/* Feedback Banner */}
        {feedback && (
          <div className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 ${
            feedback.type === 'success'
              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
              : feedback.type === 'error'
                ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/30'
                : 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/30'
          }`}>
            {feedback.type === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
            <span>{feedback.text}</span>
          </div>
        )}

        {/* Sub-Navigation Pills */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          {[
            { id: 'dashboard' as StoreSubTab, labelAr: 'لوحة المتجر والتقارير', labelEn: 'Dashboard', icon: BarChart3 },
            { id: 'general' as StoreSubTab, labelAr: 'الإعدادات العامة وSEO', labelEn: 'General & SEO', icon: Globe },
            { id: 'design' as StoreSubTab, labelAr: 'التصميم والمظهر', labelEn: 'Design', icon: Palette },
            { id: 'products' as StoreSubTab, labelAr: 'المنتجات', labelEn: 'Products', icon: Package },
            { id: 'promotions' as StoreSubTab, labelAr: 'العروض', labelEn: 'Promotions', icon: Tag },
            { id: 'coupons' as StoreSubTab, labelAr: 'الكوبونات', labelEn: 'Coupons', icon: Ticket },
            { id: 'bundles' as StoreSubTab, labelAr: 'الباقات', labelEn: 'Bundles', icon: Layers },
            { id: 'orders' as StoreSubTab, labelAr: 'طلبات المتجر', labelEn: 'Store Orders', icon: ShoppingBag },
            { id: 'payment_delivery' as StoreSubTab, labelAr: 'الدفع والتوصيل', labelEn: 'Payment & Delivery', icon: Truck },
            { id: 'pages' as StoreSubTab, labelAr: 'الصفحات', labelEn: 'CMS Pages', icon: FileText },
            { id: 'governance' as StoreSubTab, labelAr: 'الرقابة والصلاحيات والسجل', labelEn: 'Governance & Audit', icon: ShieldCheck },
            { id: 'publish_history' as StoreSubTab, labelAr: 'المعاينة والنشر', labelEn: 'Preview & Publish', icon: History },
          ].map(tab => {
            const Icon = tab.icon;
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id)}
                className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition ${
                  active
                    ? 'bg-slate-900 dark:bg-amber-500 text-white dark:text-slate-950 shadow-sm'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{isAr ? tab.labelAr : tab.labelEn}</span>
              </button>
            );
          })}

          <a
            href={STOREFRONT_ORIGIN}
            target="_blank"
            rel="noreferrer"
            className="ms-auto px-3 py-2 rounded-xl text-xs font-bold text-amber-600 dark:text-amber-400 hover:bg-amber-500/10 flex items-center gap-1.5 transition"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>{isAr ? 'فتح المتجر الحي' : 'Open Live Store'}</span>
          </a>
        </div>
      </div>

      {(subTab === 'dashboard' || subTab === 'orders' || subTab === 'governance') && (
        <StoreOrdersReportsGovernanceTab mode={subTab} form={form} onUpdateForm={updateField} actorName={actorName} />
      )}

      {/* ============================================================== */}
      {/* SUB-TAB 1: GENERAL SETTINGS & SEO                              */}
      {/* ============================================================== */}
      {subTab === 'general' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Store Status & Maintenance */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
            <h4 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-amber-500" />
              <span>{isAr ? 'حالة المتجر ووضع الصيانة' : 'Store Status & Maintenance'}</span>
            </h4>

            <div className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60">
              <div>
                <p className="text-xs font-bold text-slate-900 dark:text-white">{isAr ? 'تفعيل المتجر الإلكتروني' : 'Enable Online Store'}</p>
                <p className="text-[11px] text-slate-500">{isAr ? 'إتاحة المتجر للزوار والعملاء واستقبال الطلبات' : 'Allow visitors to browse and place orders'}</p>
              </div>
              <input
                type="checkbox"
                checked={form.storeEnabled}
                onChange={e => updateField('storeEnabled', e.target.checked)}
                className="w-5 h-5 accent-amber-500 cursor-pointer"
              />
            </div>

            <div className="flex items-center justify-between p-3.5 rounded-xl bg-amber-500/5 border border-amber-500/25">
              <div>
                <p className="text-xs font-bold text-slate-900 dark:text-white">{isAr ? 'تفعيل وضع الصيانة' : 'Enable Maintenance Mode'}</p>
                <p className="text-[11px] text-slate-500">{isAr ? 'عرض صفحة صيانة مخصصة للزوار مؤقتاً أثناء التحديث' : 'Show a maintenance notice to public visitors'}</p>
              </div>
              <input
                type="checkbox"
                checked={form.maintenanceMode}
                onChange={e => updateField('maintenanceMode', e.target.checked)}
                className="w-5 h-5 accent-amber-500 cursor-pointer"
              />
            </div>

            {form.maintenanceMode && (
              <div className="space-y-3 pt-1">
                <div>
                  <label className={labelCls}>{isAr ? 'رسالة الصيانة (عربي)' : 'Maintenance Message (AR)'}</label>
                  <textarea
                    rows={2}
                    value={form.maintenanceMessageAr}
                    onChange={e => updateField('maintenanceMessageAr', e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>{isAr ? 'رسالة الصيانة (إنجليزي)' : 'Maintenance Message (EN)'}</label>
                  <textarea
                    rows={2}
                    value={form.maintenanceMessageEn}
                    onChange={e => updateField('maintenanceMessageEn', e.target.value)}
                    className={inputCls}
                    dir="ltr"
                  />
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div>
                <label className={labelCls}>{isAr ? 'اسم المتجر (عربي)' : 'Store Name (AR)'}</label>
                <input type="text" value={form.storeNameAr} onChange={e => updateField('storeNameAr', e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>{isAr ? 'اسم المتجر (إنجليزي)' : 'Store Name (EN)'}</label>
                <input type="text" value={form.storeNameEn} onChange={e => updateField('storeNameEn', e.target.value)} className={inputCls} dir="ltr" />
              </div>
              <div>
                <label className={labelCls}>{isAr ? 'اللغة الافتراضية' : 'Default Language'}</label>
                <select value={form.defaultLanguage} onChange={e => updateField('defaultLanguage', e.target.value as 'ar' | 'en')} className={inputCls}>
                  <option value="ar">العربية (RTL)</option>
                  <option value="en">English (LTR)</option>
                </select>
              </div>
              <div>
                <label className={labelCls}>{isAr ? 'العملة' : 'Currency'}</label>
                <input type="text" value={form.currency} disabled className={`${inputCls} opacity-60`} />
              </div>
            </div>
          </div>

          {/* Contact, Address & Hours */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
            <h4 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Clock className="w-4 h-4 text-amber-500" />
              <span>{isAr ? 'بيانات التواصل والعنوان وساعات العمل' : 'Contact, Address & Working Hours'}</span>
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>{isAr ? 'أرقام الهاتف' : 'Phone Numbers'}</label>
                <input type="text" dir="ltr" value={form.phone} onChange={e => updateField('phone', e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>{isAr ? 'رقم واتساب (مع مفتاح الدولة)' : 'WhatsApp (with country code)'}</label>
                <input type="text" dir="ltr" value={form.whatsapp} onChange={e => updateField('whatsapp', e.target.value.replace(/[^\d]/g, ''))} className={inputCls} placeholder="973[رقم الهاتف]" />
              </div>
              <div className="sm:col-span-2">
                <label className={labelCls}>{isAr ? 'البريد الإلكتروني' : 'Email'}</label>
                <input type="email" dir="ltr" value={form.email} onChange={e => updateField('email', e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>{isAr ? 'العنوان (عربي)' : 'Address (AR)'}</label>
                <input type="text" value={form.addressAr} onChange={e => updateField('addressAr', e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>{isAr ? 'العنوان (إنجليزي)' : 'Address (EN)'}</label>
                <input type="text" dir="ltr" value={form.addressEn} onChange={e => updateField('addressEn', e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>{isAr ? 'ساعات العمل (السبت – الخميس)' : 'Hours (Sat – Thu)'}</label>
                <input type="text" value={form.hoursWeekdayAr} onChange={e => updateField('hoursWeekdayAr', e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>{isAr ? 'ساعات العمل (الجمعة)' : 'Hours (Friday)'}</label>
                <input type="text" value={form.hoursFridayAr} onChange={e => updateField('hoursFridayAr', e.target.value)} className={inputCls} />
              </div>
            </div>
          </div>

          {/* Social Links */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
            <h4 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-500" />
              <span>{isAr ? 'روابط التواصل الاجتماعي' : 'Social Media Links'}</span>
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(['instagram', 'facebook', 'tiktok', 'snapchat', 'youtube'] as const).map(net => (
                <div key={net}>
                  <label className={`${labelCls} capitalize`}>{net}</label>
                  <input
                    type="url"
                    dir="ltr"
                    value={form.socialLinks[net] || ''}
                    onChange={e => updateField('socialLinks', { ...form.socialLinks, [net]: e.target.value })}
                    placeholder={`https://${net}.com/...`}
                    className={inputCls}
                  />
                </div>
              ))}
            </div>
          </div>

          {/* SEO Settings */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
            <h4 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Globe className="w-4 h-4 text-amber-500" />
              <span>{isAr ? 'إعدادات تحسين محركات البحث (SEO)' : 'SEO Settings'}</span>
            </h4>
            <div className="space-y-3">
              <div>
                <label className={labelCls}>{isAr ? 'عنوان الموقع في المتصفح وجوجل (عربي)' : 'SEO Title (AR)'}</label>
                <input type="text" value={form.seo.titleAr} onChange={e => updateField('seo', { ...form.seo, titleAr: e.target.value })} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>{isAr ? 'عنوان الموقع (إنجليزي)' : 'SEO Title (EN)'}</label>
                <input type="text" dir="ltr" value={form.seo.titleEn} onChange={e => updateField('seo', { ...form.seo, titleEn: e.target.value })} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>{isAr ? 'الوصف التعريفي لمحركات البحث (Meta Description)' : 'Meta Description (AR)'}</label>
                <textarea rows={2} value={form.seo.descriptionAr} onChange={e => updateField('seo', { ...form.seo, descriptionAr: e.target.value })} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>{isAr ? 'الكلمات المفتاحية (مفصولة بفاصلة)' : 'Keywords'}</label>
                <input type="text" value={form.seo.keywords || ''} onChange={e => updateField('seo', { ...form.seo, keywords: e.target.value })} className={inputCls} />
              </div>
            </div>
          </div>
        </div>
      )}

      {(subTab === 'design' || subTab === 'products' || subTab === 'pages') && (
        <StoreDesignProductsPagesTab mode={subTab} form={form} onUpdateForm={updateField} actorName={actorName} />
      )}

      {(subTab === 'promotions' || subTab === 'coupons' || subTab === 'bundles') && (
        <StorePromotionsBundlesTab mode={subTab} actorName={actorName} />
      )}

      {/* ============================================================== */}
      {/* SUB-TAB 2: PAYMENT & DELIVERY ZONES                            */}
      {/* ============================================================== */}
      {subTab === 'payment_delivery' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Payment Methods */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
              <h4 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-amber-500" />
                <span>{isAr ? 'طرق الدفع المتاحة في المتجر' : 'Payment Methods'}</span>
              </h4>

              <label className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 cursor-pointer">
                <span className="text-xs font-bold text-slate-800 dark:text-white">{isAr ? 'الدفع عند الاستلام (نقداً)' : 'Cash on Delivery'}</span>
                <input
                  type="checkbox"
                  checked={form.payment.cashOnDeliveryEnabled}
                  onChange={e => updateField('payment', { ...form.payment, cashOnDeliveryEnabled: e.target.checked })}
                  className="w-5 h-5 accent-amber-500"
                />
              </label>

              <label className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 cursor-pointer">
                <span className="text-xs font-bold text-slate-800 dark:text-white">BenefitPay</span>
                <input
                  type="checkbox"
                  checked={form.payment.benefitPayEnabled}
                  onChange={e => updateField('payment', { ...form.payment, benefitPayEnabled: e.target.checked })}
                  className="w-5 h-5 accent-amber-500"
                />
              </label>

              {form.payment.benefitPayEnabled && (
                <div>
                  <label className={labelCls}>{isAr ? 'رقم حساب BenefitPay للتحويل' : 'BenefitPay Number'}</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={form.payment.benefitPayNumber || ''}
                    onChange={e => updateField('payment', { ...form.payment, benefitPayNumber: e.target.value })}
                    className={inputCls}
                    placeholder="[رقم الهاتف]"
                  />
                </div>
              )}

              <label className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 cursor-pointer">
                <span className="text-xs font-bold text-slate-800 dark:text-white">{isAr ? 'بطاقة بنكية عند الاستلام' : 'Card on Delivery'}</span>
                <input
                  type="checkbox"
                  checked={form.payment.cardOnDeliveryEnabled}
                  onChange={e => updateField('payment', { ...form.payment, cardOnDeliveryEnabled: e.target.checked })}
                  className="w-5 h-5 accent-amber-500"
                />
              </label>
            </div>

            {/* Delivery Rules */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
              <h4 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                <Truck className="w-4 h-4 text-amber-500" />
                <span>{isAr ? 'قواعد التوصيل والاستلام' : 'Delivery & Pickup Rules'}</span>
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <label className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 cursor-pointer">
                  <span className="text-xs font-bold text-slate-800 dark:text-white">{isAr ? 'تفعيل التوصيل' : 'Enable Delivery'}</span>
                  <input type="checkbox" checked={form.delivery.deliveryEnabled} onChange={e => updateField('delivery', { ...form.delivery, deliveryEnabled: e.target.checked })} className="w-4 h-4 accent-amber-500" />
                </label>
                <label className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 cursor-pointer">
                  <span className="text-xs font-bold text-slate-800 dark:text-white">{isAr ? 'الاستلام من المعرض' : 'Showroom Pickup'}</span>
                  <input type="checkbox" checked={form.delivery.showroomPickupEnabled} onChange={e => updateField('delivery', { ...form.delivery, showroomPickupEnabled: e.target.checked })} className="w-4 h-4 accent-amber-500" />
                </label>
              </div>

              <label className="flex items-center justify-between p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 cursor-pointer">
                <div>
                  <span className="text-xs font-bold text-emerald-800 dark:text-emerald-300 block">{isAr ? 'تفعيل التوصيل المجاني' : 'Enable Free Delivery'}</span>
                  <span className="text-[10px] text-slate-500">{isAr ? 'اجعل الحد 0 ليكون التوصيل مجانياً دائماً' : 'Set threshold to 0 for always-free delivery'}</span>
                </div>
                <input type="checkbox" checked={form.delivery.freeDeliveryEnabled} onChange={e => updateField('delivery', { ...form.delivery, freeDeliveryEnabled: e.target.checked })} className="w-5 h-5 accent-emerald-500" />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className={labelCls}>{isAr ? 'حد التوصيل المجاني (د.ب)' : 'Free Threshold (BHD)'}</label>
                  <input type="number" min={0} step="0.5" value={form.delivery.freeDeliveryThreshold} onChange={e => updateField('delivery', { ...form.delivery, freeDeliveryThreshold: Math.max(0, Number(e.target.value) || 0) })} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>{isAr ? 'رسوم التوصيل الافتراضية' : 'Default Fee (BHD)'}</label>
                  <input type="number" min={0} step="0.5" value={form.delivery.defaultDeliveryFee} onChange={e => updateField('delivery', { ...form.delivery, defaultDeliveryFee: Math.max(0, Number(e.target.value) || 0) })} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>{isAr ? 'الحد الأدنى للطلب (د.ب)' : 'Min Order (BHD)'}</label>
                  <input type="number" min={0} step="1" value={form.delivery.minOrderAmount} onChange={e => updateField('delivery', { ...form.delivery, minOrderAmount: Math.max(0, Number(e.target.value) || 0) })} className={inputCls} />
                </div>
              </div>

              <div>
                <label className={labelCls}>{isAr ? 'المدة المتوقعة للتوصيل' : 'Estimated Delivery Time'}</label>
                <input type="text" value={form.delivery.defaultEstimatedTimeAr} onChange={e => updateField('delivery', { ...form.delivery, defaultEstimatedTimeAr: e.target.value })} className={inputCls} />
              </div>
            </div>
          </div>

          {/* Delivery Zones Table */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-black text-slate-900 dark:text-white">
                {isAr ? 'مناطق التوصيل ورسوم كل منطقة' : 'Delivery Zones & Fees'}
              </h4>
              <button
                type="button"
                onClick={addZone}
                className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isAr ? 'إضافة منطقة' : 'Add Zone'}</span>
              </button>
            </div>

            <div className="space-y-2.5">
              {form.delivery.zones.map(zone => (
                <div key={zone.id} className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60">
                  <div className="md:col-span-3">
                    <input type="text" value={zone.nameAr} onChange={e => updateZone(zone.id, { nameAr: e.target.value })} placeholder="اسم المنطقة بالعربي" className={inputCls} />
                  </div>
                  <div className="md:col-span-3">
                    <input type="text" dir="ltr" value={zone.nameEn} onChange={e => updateZone(zone.id, { nameEn: e.target.value })} placeholder="Zone Name (EN)" className={inputCls} />
                  </div>
                  <div className="md:col-span-2">
                    <input type="number" min={0} step="0.5" value={zone.fee} onChange={e => updateZone(zone.id, { fee: Math.max(0, Number(e.target.value) || 0) })} placeholder="الرسوم" className={inputCls} />
                  </div>
                  <div className="md:col-span-3">
                    <input type="text" value={zone.estimatedTimeAr} onChange={e => updateZone(zone.id, { estimatedTimeAr: e.target.value })} placeholder="المدة المتوقعة" className={inputCls} />
                  </div>
                  <div className="md:col-span-1 flex items-center justify-end gap-2">
                    <input type="checkbox" checked={zone.enabled} onChange={e => updateZone(zone.id, { enabled: e.target.checked })} className="w-4 h-4 accent-amber-500" title={isAr ? 'تفعيل' : 'Enabled'} />
                    <button type="button" onClick={() => removeZone(zone.id)} className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10" title={isAr ? 'حذف' : 'Delete'}>
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* SUB-TAB 3: PREVIEW, SCHEDULED PUBLISH & REVISIONS              */}
      {/* ============================================================== */}
      {subTab === 'publish_history' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Publish & Schedule Card */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
              <h4 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                <CalendarClock className="w-4 h-4 text-amber-500" />
                <span>{isAr ? 'النشر الفوري وجدولة النشر' : 'Instant & Scheduled Publishing'}</span>
              </h4>

              <div>
                <label className={labelCls}>{isAr ? 'ملاحظة التحديث (تُحفظ في سجل الإصدارات)' : 'Release Note (saved in revision history)'}</label>
                <input
                  type="text"
                  value={publishNote}
                  onChange={e => setPublishNote(e.target.value)}
                  placeholder={isAr ? 'مثال: تحديث ساعات عمل رمضان أو رسوم التوصيل...' : 'e.g. Updated working hours...'}
                  className={inputCls}
                />
              </div>

              <button
                type="button"
                onClick={handlePublishNow}
                disabled={isSaving}
                className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs flex items-center justify-center gap-2 shadow-md transition"
              >
                <Rocket className="w-4 h-4" />
                <span>{isAr ? 'نشر المسودة الآن على المتجر المباشر' : 'Publish Draft Now'}</span>
              </button>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                <label className={labelCls}>{isAr ? 'أو جدولة النشر التلقائي في تاريخ ووقت محدد' : 'Or Schedule Automatic Publish'}</label>
                <div className="flex gap-2">
                  <input
                    type="datetime-local"
                    value={scheduleInput}
                    onChange={e => setScheduleInput(e.target.value)}
                    className={inputCls}
                  />
                  <button
                    type="button"
                    onClick={handleSchedule}
                    className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-slate-700 text-white font-bold text-xs shrink-0"
                  >
                    {isAr ? 'جدولة' : 'Schedule'}
                  </button>
                </div>
                {storeDoc.scheduledPublishAt && (
                  <div className="flex items-center justify-between p-2.5 rounded-xl bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 text-xs font-bold">
                    <span>{isAr ? `مجدول للنشر في: ${formatBahrainDateTime(storeDoc.scheduledPublishAt, 'ar-BH')}` : `Scheduled: ${formatBahrainDateTime(storeDoc.scheduledPublishAt, 'en-US')}`}</span>
                    <button type="button" onClick={handleCancelSchedule} className="underline text-rose-500">
                      {isAr ? 'إلغاء' : 'Cancel'}
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Revision History */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
              <h4 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                <History className="w-4 h-4 text-amber-500" />
                <span>{isAr ? `سجل الإصدارات السابقة (${storeDoc.revisions.length})` : `Revision History (${storeDoc.revisions.length})`}</span>
              </h4>
              {storeDoc.revisions.length === 0 ? (
                <p className="text-xs text-slate-500 py-8 text-center">
                  {isAr ? 'ستظهر هنا جميع الإصدارات السابقة تلقائياً عند كل عملية نشر لتتمكن من استعادتها بضغطة زر.' : 'Previous published snapshots will appear here automatically for 1-click rollback.'}
                </p>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {storeDoc.revisions.map(rev => (
                    <div key={rev.id} className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{rev.note || (isAr ? 'نسخة سابقة' : 'Previous Snapshot')}</p>
                        <p className="text-[10px] text-slate-500">
                          {formatBahrainDateTime(rev.savedAt, 'ar-BH')} • {rev.savedBy}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRestoreRevision(rev.id)}
                        className="px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500 text-amber-700 dark:text-amber-300 hover:text-slate-950 font-bold text-[11px] transition shrink-0"
                      >
                        {isAr ? 'استعادة' : 'Restore'}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Interactive Desktop / Mobile Preview */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Eye className="w-4 h-4 text-amber-500" />
                <h4 className="text-sm font-black text-slate-900 dark:text-white">
                  {isAr ? 'معاينة المسودة قبل النشر (كمبيوتر / جوال)' : 'Live Draft Preview (Desktop / Mobile)'}
                </h4>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => { setPreviewDevice('desktop'); setShowInlinePreview(true); }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 ${previewDevice === 'desktop' && showInlinePreview ? 'bg-amber-500 text-slate-950' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'}`}
                >
                  <Monitor className="w-3.5 h-3.5" />
                  <span>{isAr ? 'كمبيوتر' : 'Desktop'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => { setPreviewDevice('mobile'); setShowInlinePreview(true); }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 ${previewDevice === 'mobile' && showInlinePreview ? 'bg-amber-500 text-slate-950' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'}`}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>{isAr ? 'جوال' : 'Mobile'}</span>
                </button>
                <a
                  href={previewUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-1.5 rounded-xl bg-slate-900 dark:bg-slate-700 text-white text-xs font-bold flex items-center gap-1.5"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>{isAr ? 'فتح في تبويب جديد' : 'New Tab'}</span>
                </a>
              </div>
            </div>

            {showInlinePreview ? (
              <div className="flex justify-center bg-slate-100 dark:bg-slate-950 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
                <iframe
                  key={storeDoc.lastUpdatedAt}
                  src={previewUrl}
                  title="Storefront Draft Preview"
                  style={{ width: previewDevice === 'mobile' ? 390 : '100%', height: 640 }}
                  className="rounded-2xl border border-slate-300 dark:border-slate-700 bg-white shadow-xl transition-all duration-300"
                />
              </div>
            ) : (
              <div className="py-10 text-center text-xs text-slate-500 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700">
                {isAr ? 'اضغط على «كمبيوتر» أو «جوال» أعلاه لمعاينة شكل المتجر بالمسودة الحالية قبل نشرها للعملاء.' : 'Click Desktop or Mobile above to preview the draft storefront.'}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default StoreManagementPanel;
