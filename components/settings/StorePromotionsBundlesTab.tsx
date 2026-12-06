import React, { useState, useMemo } from 'react';
import {
  Tag, Ticket, Layers, Plus, Trash2, AlertTriangle, CheckCircle2,
  Clock, Percent, Package, Sparkles, ToggleLeft, ToggleRight
} from 'lucide-react';
import { useStoreConfig } from '../../contexts/StoreConfigContext';
import { useAppContext } from '../../contexts/AppContext';
import { useTranslation } from '../../contexts/LanguageContext';
import { Promotion, Coupon, ProductBundle, BundleComponent } from '../../types';
import { evaluateBundle, isWithinSchedule } from '../../lib/pricingEngine';
import { bahrainDateTimeLocalToISO, formatBahrainDate, getBahrainDateTimeLocalString } from '../../lib/utils';

interface Props {
  mode: 'promotions' | 'coupons' | 'bundles';
  actorName: string;
}

const StorePromotionsBundlesTab: React.FC<Props> = ({ mode, actorName }) => {
  const {
    promotions, coupons, bundles, activeStoreConfig,
    addPromotion, updatePromotion, deletePromotion,
    addCoupon, updateCoupon, deleteCoupon,
    addBundle, updateBundle, deleteBundle
  } = useStoreConfig();
  const { products } = useAppContext();
  const { language, formatCurrency } = useTranslation();
  const isAr = language === 'ar';
  const minMargin = activeStoreConfig.financial?.minProfitMarginPercent ?? 10;

  const activeProducts = useMemo(() => products.filter(p => p.status === 'Active'), [products]);
  const categories = useMemo(
    () => Array.from(new Set(activeProducts.map(p => p.category).filter(Boolean))),
    [activeProducts]
  );

  // ---------- PROMOTION FORM STATE ----------
  const todayIso = getBahrainDateTimeLocalString();
  const nextMonthIso = getBahrainDateTimeLocalString(new Date(Date.now() + 30 * 86400000));

  const [promoForm, setPromoForm] = useState({
    nameAr: '',
    nameEn: '',
    descriptionAr: '',
    scope: 'category' as Promotion['scope'],
    category: categories[0] || '',
    productIds: [] as string[],
    discountType: 'percentage' as 'percentage' | 'fixed',
    discountValue: 10,
    maxDiscountAmount: 0,
    startDate: todayIso,
    endDate: nextMonthIso,
    showCountdown: true,
    showHomeBanner: true,
    priority: 10,
    stackable: false,
  });

  // ---------- COUPON FORM STATE ----------
  const [couponForm, setCouponForm] = useState({
    code: '',
    nameAr: '',
    type: 'percentage' as Coupon['type'],
    discountValue: 10,
    minOrderAmount: 0,
    minQuantity: 2,
    buyQuantity: 1,
    getFreeQuantity: 1,
    maxDiscountAmount: 0,
    usageLimit: 100,
    startDate: todayIso,
    endDate: nextMonthIso,
    stackable: false,
    priority: 5,
  });

  // ---------- BUNDLE FORM STATE ----------
  const [bundleForm, setBundleForm] = useState({
    nameAr: '',
    nameEn: '',
    descriptionAr: '',
    bundlePrice: 0,
    items: [] as BundleComponent[],
    startDate: todayIso,
    endDate: nextMonthIso,
    showOnHome: true,
  });
  const [selectedProdId, setSelectedProdId] = useState(activeProducts[0]?.id || '');

  const liveBundleEval = useMemo(() => {
    return evaluateBundle(
      {
        id: 'preview',
        nameAr: bundleForm.nameAr,
        nameEn: bundleForm.nameEn,
        items: bundleForm.items,
        bundlePrice: bundleForm.bundlePrice,
        showOnHome: bundleForm.showOnHome,
        active: true,
      },
      products,
      minMargin
    );
  }, [bundleForm, products, minMargin]);

  const inputCls = 'w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-amber-400 outline-none';
  const labelCls = 'block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1';

  const handleCreatePromo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!promoForm.nameAr.trim()) return;
    await addPromotion({
      nameAr: promoForm.nameAr.trim(),
      nameEn: promoForm.nameEn.trim() || promoForm.nameAr.trim(),
      descriptionAr: promoForm.descriptionAr.trim(),
      scope: promoForm.scope,
      category: promoForm.scope === 'category' ? promoForm.category : undefined,
      productIds: promoForm.scope === 'product' || promoForm.scope === 'products' ? promoForm.productIds : undefined,
      discountType: promoForm.discountType,
      discountValue: Number(promoForm.discountValue) || 0,
      maxDiscountAmount: Number(promoForm.maxDiscountAmount) || undefined,
      startDate: bahrainDateTimeLocalToISO(promoForm.startDate),
      endDate: bahrainDateTimeLocalToISO(promoForm.endDate),
      showCountdown: promoForm.showCountdown,
      showHomeBanner: promoForm.showHomeBanner,
      priority: Number(promoForm.priority) || 1,
      stackable: promoForm.stackable,
      active: true,
    }, actorName);
    setPromoForm(prev => ({ ...prev, nameAr: '', nameEn: '', descriptionAr: '', productIds: [] }));
  };

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponForm.code.trim() || !couponForm.nameAr.trim()) return;
    await addCoupon({
      code: couponForm.code.trim().toUpperCase(),
      nameAr: couponForm.nameAr.trim(),
      type: couponForm.type,
      discountValue: Number(couponForm.discountValue) || 0,
      minOrderAmount: Number(couponForm.minOrderAmount) || undefined,
      minQuantity: couponForm.type === 'quantity_tier' ? Number(couponForm.minQuantity) || 2 : undefined,
      buyQuantity: couponForm.type === 'bogo' ? Number(couponForm.buyQuantity) || 1 : undefined,
      getFreeQuantity: couponForm.type === 'bogo' ? Number(couponForm.getFreeQuantity) || 1 : undefined,
      maxDiscountAmount: Number(couponForm.maxDiscountAmount) || undefined,
      usageLimit: Number(couponForm.usageLimit) || undefined,
      usedCount: 0,
      startDate: bahrainDateTimeLocalToISO(couponForm.startDate),
      endDate: bahrainDateTimeLocalToISO(couponForm.endDate),
      stackable: couponForm.stackable,
      priority: Number(couponForm.priority) || 5,
      active: true,
    }, actorName);
    setCouponForm(prev => ({ ...prev, code: '', nameAr: '' }));
  };

  const handleAddBundleComponent = () => {
    const pid = selectedProdId || activeProducts[0]?.id;
    if (!pid) return;
    setBundleForm(prev => {
      const exists = prev.items.find(i => i.productId === pid);
      const nextItems = exists
        ? prev.items.map(i => (i.productId === pid ? { ...i, quantity: i.quantity + 1 } : i))
        : [...prev.items, { productId: pid, quantity: 1 }];
      const nextOrig = nextItems.reduce((s, it) => {
        const p = products.find(pr => pr.id === it.productId);
        return s + (p ? p.salePrice * it.quantity : 0);
      }, 0);
      return {
        ...prev,
        items: nextItems,
        bundlePrice: prev.bundlePrice > 0 ? prev.bundlePrice : Math.round(nextOrig * 0.9 * 100) / 100,
      };
    });
  };

  const handleCreateBundle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bundleForm.nameAr.trim() || bundleForm.items.length === 0) return;
    if (liveBundleEval.belowCost && activeStoreConfig.financial?.blockBelowCost) {
      window.alert(isAr ? 'لا يمكن حفظ باقة بسعر أقل من التكلفة حسب إعدادات الرقابة المالية.' : 'Cannot save bundle below cost.');
      return;
    }
    await addBundle({
      nameAr: bundleForm.nameAr.trim(),
      nameEn: bundleForm.nameEn.trim() || bundleForm.nameAr.trim(),
      descriptionAr: bundleForm.descriptionAr.trim(),
      items: bundleForm.items,
      bundlePrice: Number(bundleForm.bundlePrice) || 0,
      startDate: bahrainDateTimeLocalToISO(bundleForm.startDate),
      endDate: bahrainDateTimeLocalToISO(bundleForm.endDate),
      showOnHome: bundleForm.showOnHome,
      active: true,
    }, actorName);
    setBundleForm(prev => ({ ...prev, nameAr: '', nameEn: '', descriptionAr: '', items: [], bundlePrice: 0 }));
  };

  return (
    <div className="space-y-5">
      {/* Unified Channel Banner */}
      <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center gap-2.5 text-xs font-bold text-amber-800 dark:text-amber-300">
        <Sparkles className="w-4 h-4 shrink-0" />
        <span>
          {isAr
            ? 'منظومة موحّدة: جميع العروض والكوبونات والباقات تُطبَّق تلقائياً وبنفس الشروط على المتجر الإلكتروني ونظام المبيعات (POS) وبرنامج سطح المكتب.'
            : 'Unified Engine: All promotions, coupons, and bundles apply identically across Online Store, POS, and Desktop OMS.'}
        </span>
      </div>

      {/* ============================================================== */}
      {/* 1. PROMOTIONS TAB                                              */}
      {/* ============================================================== */}
      {mode === 'promotions' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <form onSubmit={handleCreatePromo} className="xl:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
            <h4 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Tag className="w-4 h-4 text-amber-500" />
              <span>{isAr ? 'إنشاء عرض ترويجي جديد' : 'Create New Promotion'}</span>
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className={labelCls}>{isAr ? 'اسم العرض (عربي) *' : 'Promotion Name (AR) *'}</label>
                <input required type="text" value={promoForm.nameAr} onChange={e => setPromoForm({ ...promoForm, nameAr: e.target.value })} placeholder="عرض نهاية الأسبوع" className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>{isAr ? 'اسم العرض (إنجليزي)' : 'Promotion Name (EN)'}</label>
                <input type="text" dir="ltr" value={promoForm.nameEn} onChange={e => setPromoForm({ ...promoForm, nameEn: e.target.value })} placeholder="Weekend Sale" className={inputCls} />
              </div>
            </div>
            <div>
              <label className={labelCls}>{isAr ? 'وصف العرض' : 'Description'}</label>
              <input type="text" value={promoForm.descriptionAr} onChange={e => setPromoForm({ ...promoForm, descriptionAr: e.target.value })} className={inputCls} />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className={labelCls}>{isAr ? 'نطاق العرض' : 'Scope'}</label>
                <select value={promoForm.scope} onChange={e => setPromoForm({ ...promoForm, scope: e.target.value as Promotion['scope'] })} className={inputCls}>
                  <option value="all">{isAr ? 'جميع المنتجات' : 'All Products'}</option>
                  <option value="category">{isAr ? 'تصنيف كامل' : 'Category'}</option>
                  <option value="products">{isAr ? 'منتجات محددة' : 'Selected Products'}</option>
                </select>
              </div>
              {promoForm.scope === 'category' && (
                <div>
                  <label className={labelCls}>{isAr ? 'اختر التصنيف' : 'Category'}</label>
                  <select value={promoForm.category} onChange={e => setPromoForm({ ...promoForm, category: e.target.value })} className={inputCls}>
                    {categories.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
              )}
              {(promoForm.scope === 'product' || promoForm.scope === 'products') && (
                <div>
                  <label className={labelCls}>{isAr ? 'أضف منتج للعرض' : 'Add Product'}</label>
                  <select
                    onChange={e => {
                      const val = e.target.value;
                      if (val && !promoForm.productIds.includes(val)) {
                        setPromoForm(prev => ({ ...prev, productIds: [...prev.productIds, val] }));
                      }
                    }}
                    value=""
                    className={inputCls}
                  >
                    <option value="">{isAr ? '-- اختر منتج --' : '-- Pick Product --'}</option>
                    {activeProducts.map(p => <option key={p.id} value={p.id}>{p.name} ({p.salePrice} د.ب)</option>)}
                  </select>
                </div>
              )}
            </div>
            {promoForm.productIds.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {promoForm.productIds.map(pid => {
                  const p = products.find(pr => pr.id === pid);
                  return (
                    <span key={pid} className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-500/15 text-amber-800 dark:text-amber-300 text-[10px] font-bold">
                      {p?.name || pid}
                      <button type="button" onClick={() => setPromoForm(prev => ({ ...prev, productIds: prev.productIds.filter(id => id !== pid) }))}>×</button>
                    </span>
                  );
                })}
              </div>
            )}
            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className={labelCls}>{isAr ? 'نوع الخصم' : 'Discount Type'}</label>
                <select value={promoForm.discountType} onChange={e => setPromoForm({ ...promoForm, discountType: e.target.value as 'percentage' | 'fixed' })} className={inputCls}>
                  <option value="percentage">{isAr ? 'نسبة %' : 'Percentage %'}</option>
                  <option value="fixed">{isAr ? 'مبلغ ثابت د.ب' : 'Fixed BHD'}</option>
                </select>
              </div>
              <div>
                <label className={labelCls}>{isAr ? 'القيمة' : 'Value'}</label>
                <input type="number" min={0} step="0.5" value={promoForm.discountValue} onChange={e => setPromoForm({ ...promoForm, discountValue: Number(e.target.value) })} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>{isAr ? 'الأولوية' : 'Priority'}</label>
                <input type="number" min={1} max={100} value={promoForm.priority} onChange={e => setPromoForm({ ...promoForm, priority: Number(e.target.value) })} className={inputCls} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className={labelCls}>{isAr ? 'بداية العرض' : 'Start'}</label>
                <input type="datetime-local" value={promoForm.startDate} onChange={e => setPromoForm({ ...promoForm, startDate: e.target.value })} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>{isAr ? 'نهاية العرض' : 'End'}</label>
                <input type="datetime-local" value={promoForm.endDate} onChange={e => setPromoForm({ ...promoForm, endDate: e.target.value })} className={inputCls} />
              </div>
            </div>
            <div className="flex flex-wrap gap-3 text-xs pt-1">
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={promoForm.showCountdown} onChange={e => setPromoForm({ ...promoForm, showCountdown: e.target.checked })} className="accent-amber-500" />
                <span>{isAr ? 'عداد تنازلي' : 'Countdown'}</span>
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={promoForm.showHomeBanner} onChange={e => setPromoForm({ ...promoForm, showHomeBanner: e.target.checked })} className="accent-amber-500" />
                <span>{isAr ? 'بنر بالرئيسية' : 'Home Banner'}</span>
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={promoForm.stackable} onChange={e => setPromoForm({ ...promoForm, stackable: e.target.checked })} className="accent-amber-500" />
                <span>{isAr ? 'قابل للجمع' : 'Stackable'}</span>
              </label>
            </div>
            <button type="submit" className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs flex items-center justify-center gap-1.5">
              <Plus className="w-4 h-4" />
              <span>{isAr ? 'إضافة العرض الترويجي' : 'Add Promotion'}</span>
            </button>
          </form>

          <div className="xl:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
            <h4 className="text-sm font-black text-slate-900 dark:text-white">
              {isAr ? `العروض المسجلة (${promotions.length})` : `Promotions (${promotions.length})`}
            </h4>
            {promotions.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-10">{isAr ? 'لا توجد عروض ترويجية حالياً.' : 'No promotions yet.'}</p>
            ) : (
              <div className="space-y-2.5">
                {promotions.map(promo => {
                  const live = promo.active && isWithinSchedule(promo.startDate, promo.endDate);
                  return (
                    <div key={promo.id} className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-black text-slate-900 dark:text-white">{promo.nameAr}</span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-500/20 text-amber-700 dark:text-amber-300">
                            {promo.discountType === 'percentage' ? `${promo.discountValue}%` : formatCurrency(promo.discountValue)}
                          </span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${live ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' : 'bg-slate-200 dark:bg-slate-700 text-slate-500'}`}>
                            {live ? (isAr ? 'نشط الآن' : 'Active') : (isAr ? 'متوقف / مجدول' : 'Inactive / Scheduled')}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-1">
                          {promo.scope === 'all' ? (isAr ? 'كل المتجر' : 'All Store') : promo.scope === 'category' ? `${isAr ? 'التصنيف:' : 'Cat:'} ${promo.category}` : `${promo.productIds?.length || 0} ${isAr ? 'منتج' : 'items'}`}
                          {' • '}{formatBahrainDate(promo.startDate, 'ar-BH')} → {formatBahrainDate(promo.endDate, 'ar-BH')}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button type="button" onClick={() => updatePromotion(promo.id, { active: !promo.active }, actorName)} className="p-1.5 rounded-lg text-amber-600 hover:bg-amber-500/10" title="Toggle">
                          {promo.active ? <ToggleRight className="w-5 h-5" /> : <ToggleLeft className="w-5 h-5 text-slate-400" />}
                        </button>
                        <button type="button" onClick={() => deletePromotion(promo.id, actorName)} className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 2. COUPONS TAB                                                 */}
      {/* ============================================================== */}
      {mode === 'coupons' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <form onSubmit={handleCreateCoupon} className="xl:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
            <h4 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Ticket className="w-4 h-4 text-amber-500" />
              <span>{isAr ? 'إنشاء كوبون خصم جديد' : 'Create Coupon'}</span>
            </h4>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className={labelCls}>{isAr ? 'كود الخصم *' : 'Coupon Code *'}</label>
                <input required type="text" dir="ltr" value={couponForm.code} onChange={e => setCouponForm({ ...couponForm, code: e.target.value.toUpperCase() })} placeholder="MH2026" className={`${inputCls} font-mono uppercase`} />
              </div>
              <div>
                <label className={labelCls}>{isAr ? 'اسم الكوبون *' : 'Title *'}</label>
                <input required type="text" value={couponForm.nameAr} onChange={e => setCouponForm({ ...couponForm, nameAr: e.target.value })} placeholder="خصم خاص 10%" className={inputCls} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className={labelCls}>{isAr ? 'نوع الكوبون' : 'Type'}</label>
                <select value={couponForm.type} onChange={e => setCouponForm({ ...couponForm, type: e.target.value as Coupon['type'] })} className={inputCls}>
                  <option value="percentage">{isAr ? 'نسبة مئوية %' : 'Percentage %'}</option>
                  <option value="fixed">{isAr ? 'مبلغ ثابت د.ب' : 'Fixed Amount'}</option>
                  <option value="quantity_tier">{isAr ? 'خصم حسب الكمية' : 'Quantity Tier'}</option>
                  <option value="first_order">{isAr ? 'خصم أول طلب' : 'First Order'}</option>
                  <option value="bogo">{isAr ? 'اشترِ X واحصل على Y مجاناً' : 'Buy X Get Y Free'}</option>
                </select>
              </div>
              {couponForm.type !== 'bogo' ? (
                <div>
                  <label className={labelCls}>{isAr ? 'قيمة الخصم' : 'Discount Value'}</label>
                  <input type="number" min={0} step="0.5" value={couponForm.discountValue} onChange={e => setCouponForm({ ...couponForm, discountValue: Number(e.target.value) })} className={inputCls} />
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-1.5">
                  <div>
                    <label className={labelCls}>{isAr ? 'اشترِ' : 'Buy'}</label>
                    <input type="number" min={1} value={couponForm.buyQuantity} onChange={e => setCouponForm({ ...couponForm, buyQuantity: Number(e.target.value) })} className={inputCls} />
                  </div>
                  <div>
                    <label className={labelCls}>{isAr ? 'مجاناً' : 'Free'}</label>
                    <input type="number" min={1} value={couponForm.getFreeQuantity} onChange={e => setCouponForm({ ...couponForm, getFreeQuantity: Number(e.target.value) })} className={inputCls} />
                  </div>
                </div>
              )}
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className={labelCls}>{isAr ? 'الحد الأدنى للطلب' : 'Min Order'}</label>
                <input type="number" min={0} value={couponForm.minOrderAmount} onChange={e => setCouponForm({ ...couponForm, minOrderAmount: Number(e.target.value) })} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>{isAr ? 'أقصى خصم (د.ب)' : 'Max Cap'}</label>
                <input type="number" min={0} value={couponForm.maxDiscountAmount} onChange={e => setCouponForm({ ...couponForm, maxDiscountAmount: Number(e.target.value) })} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>{isAr ? 'حد الاستخدام' : 'Usage Limit'}</label>
                <input type="number" min={0} value={couponForm.usageLimit} onChange={e => setCouponForm({ ...couponForm, usageLimit: Number(e.target.value) })} className={inputCls} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className={labelCls}>{isAr ? 'يبدأ في' : 'Start'}</label>
                <input type="datetime-local" value={couponForm.startDate} onChange={e => setCouponForm({ ...couponForm, startDate: e.target.value })} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>{isAr ? 'ينتهي في' : 'End'}</label>
                <input type="datetime-local" value={couponForm.endDate} onChange={e => setCouponForm({ ...couponForm, endDate: e.target.value })} className={inputCls} />
              </div>
            </div>
            <label className="flex items-center gap-2 text-xs cursor-pointer">
              <input type="checkbox" checked={couponForm.stackable} onChange={e => setCouponForm({ ...couponForm, stackable: e.target.checked })} className="accent-amber-500" />
              <span>{isAr ? 'السماح بالجمع مع العروض الترويجية النشطة' : 'Allow stacking with active promotions'}</span>
            </label>
            <button type="submit" className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs flex items-center justify-center gap-1.5">
              <Plus className="w-4 h-4" />
              <span>{isAr ? 'حفظ الكوبون' : 'Save Coupon'}</span>
            </button>
          </form>

          <div className="xl:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
            <h4 className="text-sm font-black text-slate-900 dark:text-white">
              {isAr ? `أكواد الخصم المسجلة (${coupons.length})` : `Coupons (${coupons.length})`}
            </h4>
            {coupons.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-10">{isAr ? 'لا توجد كوبونات خصم حالياً.' : 'No coupons yet.'}</p>
            ) : (
              <div className="space-y-2.5">
                {coupons.map(c => (
                  <div key={c.id} className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 flex items-center justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-lg bg-slate-900 dark:bg-amber-500 text-white dark:text-slate-950 font-mono font-black text-xs">{c.code}</span>
                        <span className="text-xs font-bold text-slate-800 dark:text-white">{c.nameAr}</span>
                        <span className="text-[10px] font-bold text-slate-500">({c.usedCount || 0} / {c.usageLimit || '∞'})</span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-1">
                        {c.type === 'bogo' ? `BOGO (${c.buyQuantity}+${c.getFreeQuantity})` : c.type === 'fixed' ? formatCurrency(c.discountValue) : `${c.discountValue}%`}
                        {c.minOrderAmount ? ` • ${isAr ? 'أدنى طلب:' : 'Min:'} ${formatCurrency(c.minOrderAmount)}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button type="button" onClick={() => updateCoupon(c.id, { active: !c.active }, actorName)} className="p-1.5 rounded-lg text-amber-600">
                        {c.active ? <ToggleRight className="w-5 h-5" /> : <ToggleLeft className="w-5 h-5 text-slate-400" />}
                      </button>
                      <button type="button" onClick={() => deleteCoupon(c.id, actorName)} className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 3. BUNDLES TAB (WITH LIVE COST / MARGIN / STOCK GUARDRAILS)    */}
      {/* ============================================================== */}
      {mode === 'bundles' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <form onSubmit={handleCreateBundle} className="xl:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
            <h4 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Layers className="w-4 h-4 text-amber-500" />
              <span>{isAr ? 'إنشاء باقة منتجات جديدة' : 'Create Product Bundle'}</span>
            </h4>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className={labelCls}>{isAr ? 'اسم الباقة (عربي) *' : 'Bundle Name (AR) *'}</label>
                <input required type="text" value={bundleForm.nameAr} onChange={e => setBundleForm({ ...bundleForm, nameAr: e.target.value })} placeholder="باقة تجهيز المطبخ الكاملة" className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>{isAr ? 'اسم الباقة (إنجليزي)' : 'Bundle Name (EN)'}</label>
                <input type="text" dir="ltr" value={bundleForm.nameEn} onChange={e => setBundleForm({ ...bundleForm, nameEn: e.target.value })} placeholder="Complete Kitchen Bundle" className={inputCls} />
              </div>
            </div>

            {/* Add Component */}
            <div>
              <label className={labelCls}>{isAr ? 'مكونات الباقة (من منتجات النظام الحالية)' : 'Bundle Components'}</label>
              <div className="flex gap-2">
                <select value={selectedProdId} onChange={e => setSelectedProdId(e.target.value)} className={inputCls}>
                  {activeProducts.map(p => (
                    <option key={p.id} value={p.id}>{p.name} — {formatCurrency(p.salePrice)} ({isAr ? 'مخزون:' : 'Stock:'} {p.stock})</option>
                  ))}
                </select>
                <button type="button" onClick={handleAddBundleComponent} className="px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-amber-500 text-white dark:text-slate-950 font-bold text-xs shrink-0">
                  + {isAr ? 'إضافة' : 'Add'}
                </button>
              </div>
            </div>

            {bundleForm.items.length > 0 && (
              <div className="space-y-1.5">
                {bundleForm.items.map(it => {
                  const p = products.find(pr => pr.id === it.productId);
                  return (
                    <div key={it.productId} className="flex items-center justify-between gap-2 p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-xs">
                      <span className="truncate font-bold">{p?.name || it.productId}</span>
                      <div className="flex items-center gap-2 shrink-0">
                        <input
                          type="number"
                          min={1}
                          value={it.quantity}
                          onChange={e => setBundleForm(prev => ({
                            ...prev,
                            items: prev.items.map(x => x.productId === it.productId ? { ...x, quantity: Math.max(1, Number(e.target.value) || 1) } : x)
                          }))}
                          className="w-14 px-2 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-center"
                        />
                        <button type="button" onClick={() => setBundleForm(prev => ({ ...prev, items: prev.items.filter(x => x.productId !== it.productId) }))} className="text-rose-500">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className={labelCls}>{isAr ? 'سعر بيع الباقة (د.ب) *' : 'Bundle Sale Price (BHD) *'}</label>
                <input required type="number" min={0} step="0.5" value={bundleForm.bundlePrice} onChange={e => setBundleForm({ ...bundleForm, bundlePrice: Number(e.target.value) })} className={inputCls} />
              </div>
              <div className="flex items-end pb-1">
                <label className="flex items-center gap-2 text-xs cursor-pointer">
                  <input type="checkbox" checked={bundleForm.showOnHome} onChange={e => setBundleForm({ ...bundleForm, showOnHome: e.target.checked })} className="accent-amber-500" />
                  <span>{isAr ? 'عرض في الصفحة الرئيسية' : 'Show on Home'}</span>
                </label>
              </div>
            </div>

            {/* Live Financial & Stock Box */}
            {bundleForm.items.length > 0 && (
              <div className={`p-3 rounded-xl border text-[11px] space-y-1.5 ${
                liveBundleEval.belowCost
                  ? 'bg-rose-500/10 border-rose-500/40 text-rose-700 dark:text-rose-300'
                  : liveBundleEval.belowMinMargin
                    ? 'bg-amber-500/10 border-amber-500/40 text-amber-800 dark:text-amber-300'
                    : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-800 dark:text-emerald-300'
              }`}>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-bold">
                  <div>{isAr ? 'الأصلي:' : 'Original:'} {formatCurrency(liveBundleEval.originalPrice)}</div>
                  <div>{isAr ? 'التوفير:' : 'Save:'} {liveBundleEval.savingsPercent}%</div>
                  <div>{isAr ? 'الهامش:' : 'Margin:'} {liveBundleEval.profitMarginPercent}%</div>
                  <div>{isAr ? 'المتاح:' : 'Stock:'} {liveBundleEval.availableStock}</div>
                </div>
                {liveBundleEval.belowCost && (
                  <div className="flex items-center gap-1.5 font-black">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>{isAr ? `تنبيه مالي: سعر الباقة أقل من التكلفة (${formatCurrency(liveBundleEval.totalCost)})!` : `Warning: Price below cost (${formatCurrency(liveBundleEval.totalCost)})!`}</span>
                  </div>
                )}
              </div>
            )}

            <button type="submit" disabled={bundleForm.items.length === 0} className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs disabled:opacity-40 flex items-center justify-center gap-1.5">
              <Plus className="w-4 h-4" />
              <span>{isAr ? 'حفظ الباقة' : 'Save Bundle'}</span>
            </button>
          </form>

          <div className="xl:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
            <h4 className="text-sm font-black text-slate-900 dark:text-white">
              {isAr ? `الباقات المسجلة (${bundles.length})` : `Bundles (${bundles.length})`}
            </h4>
            {bundles.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-10">{isAr ? 'لا توجد باقات حالياً.' : 'No bundles yet.'}</p>
            ) : (
              <div className="space-y-2.5">
                {bundles.map(b => {
                  const ev = evaluateBundle(b, products, minMargin);
                  return (
                    <div key={b.id} className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 flex items-center justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-black text-slate-900 dark:text-white">{b.nameAr}</span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-500/20 text-amber-700 dark:text-amber-300">
                            {formatCurrency(b.bundlePrice)} ({isAr ? 'بدلاً من' : 'was'} {formatCurrency(ev.originalPrice)})
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                            {isAr ? `متاح: ${ev.availableStock}` : `Avail: ${ev.availableStock}`}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-1">
                          {b.items.length} {isAr ? 'مكونات' : 'items'} • {isAr ? 'الربح:' : 'Profit:'} {formatCurrency(ev.profit)} ({ev.profitMarginPercent}%)
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button type="button" onClick={() => updateBundle(b.id, { active: !b.active }, actorName)} className="p-1.5 rounded-lg text-amber-600">
                          {b.active ? <ToggleRight className="w-5 h-5" /> : <ToggleLeft className="w-5 h-5 text-slate-400" />}
                        </button>
                        <button type="button" onClick={() => deleteBundle(b.id, actorName)} className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default StorePromotionsBundlesTab;
