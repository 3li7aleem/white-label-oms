import React, { useState, useMemo } from 'react';
import {
  Palette, Package, FileText, ArrowUp, ArrowDown, Plus, Trash2,
  Eye, EyeOff, Star, Sparkles, Flame, Search, CheckCircle2, Image as ImageIcon, Upload
} from 'lucide-react';
import { useAppContext } from '../../contexts/AppContext';
import { useStoreConfig } from '../../contexts/StoreConfigContext';
import { useTranslation } from '../../contexts/LanguageContext';
import { StoreConfigData, Product, StorePage, StoreBanner } from '../../types';
import { StorageImage } from '../StorageImage';
import { uploadStoreBannerImage } from '../../src/dataService';

interface Props {
  mode: 'design' | 'products' | 'pages';
  form: StoreConfigData;
  onUpdateForm: <K extends keyof StoreConfigData>(key: K, value: StoreConfigData[K]) => void;
  actorName: string;
}

const StoreDesignProductsPagesTab: React.FC<Props> = ({ mode, form, onUpdateForm, actorName }) => {
  const { products, updateProduct } = useAppContext();
  const { storePages, addStorePage, updateStorePage, deleteStorePage } = useStoreConfig();
  const { language, formatCurrency } = useTranslation();
  const isAr = language === 'ar';
  const isDesktopApp = typeof window !== 'undefined' && Boolean((window as any).omsDesktop);

  // Products sub-tab state
  const [prodSearch, setProdSearch] = useState('');
  const [prodCat, setProdCat] = useState('all');
  const [savingProdId, setSavingProdId] = useState<string | null>(null);
  const [uploadingBannerId, setUploadingBannerId] = useState<string | null>(null);
  const [bannerUploadError, setBannerUploadError] = useState<string | null>(null);

  // CMS Pages sub-tab state
  const [selectedPageId, setSelectedPageId] = useState<string>(storePages[0]?.id || '');
  const selectedPage = useMemo(
    () => storePages.find(p => p.id === selectedPageId) || storePages[0] || null,
    [storePages, selectedPageId]
  );
  const [newPageTitle, setNewPageTitle] = useState('');

  const categories = useMemo(
    () => Array.from(new Set(products.map(p => p.category).filter(Boolean))),
    [products]
  );

  const filteredProducts = useMemo(() => {
    const q = prodSearch.trim().toLowerCase();
    return products.filter(p => {
      const catMatch = prodCat === 'all' || p.category === prodCat;
      const qMatch = !q || p.name.toLowerCase().includes(q) || (p.sku && p.sku.toLowerCase().includes(q));
      return catMatch && qMatch;
    });
  }, [products, prodCat, prodSearch]);

  const inputCls = 'w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-amber-400 outline-none';
  const labelCls = 'block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1';

  const updateDesign = (partial: Partial<StoreConfigData['design']>) => {
    onUpdateForm('design', { ...form.design, ...partial });
  };

  const moveSection = (index: number, dir: -1 | 1) => {
    const sorted = [...form.design.homeSections].sort((a, b) => a.order - b.order);
    const target = index + dir;
    if (target < 0 || target >= sorted.length) return;
    [sorted[index], sorted[target]] = [sorted[target], sorted[index]];
    updateDesign({
      homeSections: sorted.map((s, idx) => ({ ...s, order: idx + 1 })),
    });
  };

  const toggleSection = (id: string) => {
    updateDesign({
      homeSections: form.design.homeSections.map(s => (s.id === id ? { ...s, enabled: !s.enabled } : s)),
    });
  };

  const addBanner = () => {
    const next: StoreBanner = {
      id: `banner_${Date.now()}`,
      titleAr: 'عنوان البنر الترويجي',
      titleEn: 'Promotional Banner Title',
      subtitleAr: 'وصف قصير للعرض أو التشكيلة',
      subtitleEn: 'Short subtitle',
      imageUrl: '',
      ctaTextAr: 'تسوق الآن',
      ctaTextEn: 'Shop Now',
      ctaLink: '#catalog',
      enabled: true,
      order: form.design.banners.length + 1,
    };
    updateDesign({ banners: [...form.design.banners, next] });
  };

  const handleBannerImageUpload = async (banner: StoreBanner, file?: File) => {
    if (!file) return;
    setUploadingBannerId(banner.id);
    setBannerUploadError(null);
    try {
      const imageUrl = await uploadStoreBannerImage(file, banner.id);
      updateDesign({ banners: form.design.banners.map(item => item.id === banner.id ? { ...item, imageUrl } : item) });
    } catch (error) {
      console.error('Store banner upload failed:', error);
      setBannerUploadError(banner.id);
    } finally {
      setUploadingBannerId(null);
    }
  };

  const toggleProductField = async (product: Product, partial: Partial<Product>) => {
    setSavingProdId(product.id);
    try {
      await updateProduct({ ...product, ...partial });
    } finally {
      setSavingProdId(null);
    }
  };

  const toggleBadge = async (product: Product, badge: 'featured' | 'new' | 'bestseller') => {
    const current = Array.isArray(product.storeBadges) ? product.storeBadges : [];
    const next = current.includes(badge) ? current.filter(b => b !== badge) : [...current, badge];
    await toggleProductField(product, { storeBadges: next });
  };

  const handleCreateCustomPage = async () => {
    const title = newPageTitle.trim();
    if (!title) return;
    const slug = title.toLowerCase().replace(/[^a-z0-9\u0600-\u06FF]+/g, '-').replace(/^-|-$/g, '') || `page-${Date.now()}`;
    await addStorePage({
      slug,
      titleAr: title,
      titleEn: title,
      contentAr: '',
      contentEn: '',
      pageType: 'custom',
      published: true,
    }, actorName);
    setNewPageTitle('');
  };

  return (
    <div className="space-y-5">
      {/* ============================================================== */}
      {/* 1. DESIGN & APPEARANCE                                         */}
      {/* ============================================================== */}
      {mode === 'design' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Brand Colors, Typography & Card Style */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
            <h4 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Palette className="w-4 h-4 text-amber-500" />
              <span>{isAr ? 'الهوية البصرية والألوان والخطوط' : 'Colors, Fonts & Card Style'}</span>
            </h4>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>{isAr ? 'اللون الرئيسي (Primary)' : 'Primary Color'}</label>
                <div className="flex items-center gap-2">
                  <input type="color" value={form.design.primaryColor} onChange={e => updateDesign({ primaryColor: e.target.value })} className="w-10 h-9 rounded-lg border border-slate-300 cursor-pointer" />
                  <input type="text" dir="ltr" value={form.design.primaryColor} onChange={e => updateDesign({ primaryColor: e.target.value })} className={inputCls} />
                </div>
              </div>
              <div>
                <label className={labelCls}>{isAr ? 'لون التمييز (Accent)' : 'Accent Color'}</label>
                <div className="flex items-center gap-2">
                  <input type="color" value={form.design.accentColor} onChange={e => updateDesign({ accentColor: e.target.value })} className="w-10 h-9 rounded-lg border border-slate-300 cursor-pointer" />
                  <input type="text" dir="ltr" value={form.design.accentColor} onChange={e => updateDesign({ accentColor: e.target.value })} className={inputCls} />
                </div>
              </div>
              <div>
                <label className={labelCls}>{isAr ? 'الخط الرئيسي' : 'Font Family'}</label>
                <select value={form.design.fontFamily} onChange={e => updateDesign({ fontFamily: e.target.value as any })} className={inputCls}>
                  <option value="Cairo">Cairo (الافتراضي)</option>
                  <option value="IBM Plex Sans Arabic">IBM Plex Sans Arabic</option>
                  <option value="Tajawal">Tajawal</option>
                </select>
              </div>
              <div>
                <label className={labelCls}>{isAr ? 'نمط بطاقة المنتج' : 'Product Card Style'}</label>
                <select value={form.design.productCardStyle} onChange={e => updateDesign({ productCardStyle: e.target.value as any })} className={inputCls}>
                  <option value="luxury">{isAr ? 'فاخر (Luxury)' : 'Luxury'}</option>
                  <option value="compact">{isAr ? 'مضغوط (Compact)' : 'Compact'}</option>
                  <option value="minimal">{isAr ? 'بسيط (Minimal)' : 'Minimal'}</option>
                </select>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
              <h5 className="text-xs font-black text-slate-700 dark:text-slate-200">{isAr ? 'نصوص البانر الرئيسي والمزايا' : 'Hero & Guarantees Texts'}</h5>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className={labelCls}>{isAr ? 'العنوان الرئيسي (سطر 1)' : 'Hero Title Line 1'}</label>
                  <input type="text" value={form.design.heroTitleAr} onChange={e => updateDesign({ heroTitleAr: e.target.value })} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>{isAr ? 'العنوان المميّز (سطر 2)' : 'Hero Highlight Line 2'}</label>
                  <input type="text" value={form.design.heroTitleHighlightAr} onChange={e => updateDesign({ heroTitleHighlightAr: e.target.value })} className={inputCls} />
                </div>
              </div>
              <div>
                <label className={labelCls}>{isAr ? 'الوصف أسفل العنوان' : 'Hero Subtitle'}</label>
                <textarea rows={2} value={form.design.heroSubtitleAr} onChange={e => updateDesign({ heroSubtitleAr: e.target.value })} className={inputCls} />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div>
                  <label className={labelCls}>{isAr ? 'نص الضمان' : 'Warranty Text'}</label>
                  <input type="text" value={form.design.warrantyTextAr} onChange={e => updateDesign({ warrantyTextAr: e.target.value })} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>{isAr ? 'نص التوصيل' : 'Delivery Text'}</label>
                  <input type="text" value={form.design.deliveryTextAr} onChange={e => updateDesign({ deliveryTextAr: e.target.value })} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>{isAr ? 'نص زر الواتساب العائم' : 'Floating Ask Label'}</label>
                  <input type="text" value={form.design.floatingAskLabelAr} onChange={e => updateDesign({ floatingAskLabelAr: e.target.value })} className={inputCls} />
                </div>
              </div>
            </div>
          </div>

          {/* Home Sections Ordering & Visibility */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
            <h4 className="text-sm font-black text-slate-900 dark:text-white">
              {isAr ? 'ترتيب وإظهار أقسام الصفحة الرئيسية' : 'Home Page Sections & Order'}
            </h4>
            <div className="space-y-2">
              {[...form.design.homeSections].sort((a, b) => a.order - b.order).map((sec, idx, arr) => (
                <div key={sec.id} className="flex items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60">
                  <div className="flex items-center gap-2.5">
                    <span className="w-6 h-6 rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-300 text-xs font-black flex items-center justify-center">{idx + 1}</span>
                    <span className="text-xs font-bold text-slate-900 dark:text-white">{isAr ? sec.labelAr : sec.labelEn}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button type="button" disabled={idx === 0} onClick={() => moveSection(idx, -1)} className="p-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 disabled:opacity-30">
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button type="button" disabled={idx === arr.length - 1} onClick={() => moveSection(idx, 1)} className="p-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 disabled:opacity-30">
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button type="button" onClick={() => toggleSection(sec.id)} className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold ${sec.enabled ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' : 'bg-slate-200 dark:bg-slate-700 text-slate-500'}`}>
                      {sec.enabled ? (isAr ? 'ظاهر' : 'Shown') : (isAr ? 'مخفي' : 'Hidden')}
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Banners Manager */}
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
              <div className="flex items-center justify-between">
                <h5 className="text-xs font-black text-slate-800 dark:text-white flex items-center gap-1.5">
                  <ImageIcon className="w-4 h-4 text-amber-500" />
                  <span>{isAr ? `بنرات الصفحة الرئيسية (${form.design.banners.length})` : `Home Banners (${form.design.banners.length})`}</span>
                </h5>
                <button type="button" onClick={addBanner} className="min-h-11 px-3 rounded-xl bg-amber-500 text-slate-950 font-black text-[11px] flex items-center gap-1">
                  <Plus className="w-3.5 h-3.5" />
                  <span>{isAr ? 'إضافة بنر' : 'Add Banner'}</span>
                </button>
              </div>
              {form.design.banners.map(banner => (
                <div key={banner.id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60 space-y-2">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={banner.titleAr}
                      onChange={e => updateDesign({ banners: form.design.banners.map(b => b.id === banner.id ? { ...b, titleAr: e.target.value } : b) })}
                      placeholder="عنوان البنر"
                      className={inputCls}
                    />
                    <button type="button" onClick={() => updateDesign({ banners: form.design.banners.filter(b => b.id !== banner.id) })} className="p-2 rounded-xl text-rose-500 hover:bg-rose-500/10">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-[auto_1fr] gap-2 items-center">
                    {banner.imageUrl && (
                      <StorageImage src={banner.imageUrl} alt={banner.titleAr || 'Store banner'} className="w-full sm:w-28 h-24 rounded-xl object-cover border border-slate-200 dark:border-slate-700" />
                    )}
                    <div className="min-w-0 space-y-2">
                      {!isDesktopApp && (
                        <>
                          <label
                            htmlFor={`store-banner-image-${banner.id}`}
                            className={`min-h-11 w-full sm:w-fit px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 font-bold text-xs inline-flex items-center justify-center gap-2 cursor-pointer ${uploadingBannerId === banner.id ? 'opacity-60 pointer-events-none' : 'hover:border-amber-500'}`}
                          >
                            <Upload className="w-4 h-4" />
                            <span>{uploadingBannerId === banner.id ? (isAr ? 'جارٍ رفع الصورة...' : 'Uploading image...') : (isAr ? 'رفع صورة من الجهاز' : 'Upload image')}</span>
                          </label>
                          <input
                            id={`store-banner-image-${banner.id}`}
                            type="file"
                            accept="image/*"
                            className="sr-only"
                            disabled={uploadingBannerId === banner.id}
                            onChange={event => {
                              const file = event.currentTarget.files?.[0];
                              event.currentTarget.value = '';
                              void handleBannerImageUpload(banner, file);
                            }}
                          />
                        </>
                      )}
                      {isDesktopApp && <p className="text-xs text-slate-500">{isAr ? 'رفع صورة البنر يتم من تطبيق الويب. يمكنك هنا تعديل رابط صورة موجود.' : 'Upload banner images in the web app. You can edit an existing image URL here.'}</p>}
                      <input
                        type="url"
                        dir="ltr"
                        value={banner.imageUrl || ''}
                        onChange={e => updateDesign({ banners: form.design.banners.map(b => b.id === banner.id ? { ...b, imageUrl: e.target.value } : b) })}
                        placeholder={isAr ? 'أو الصق رابط الصورة (اختياري)' : 'Or paste an image URL (optional)'}
                        className={inputCls}
                      />
                    </div>
                  </div>
                  {bannerUploadError === banner.id && (
                    <p role="alert" className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                      {isAr ? 'تعذر رفع الصورة. تحقق من الاتصال وصلاحية التخزين ثم أعد المحاولة.' : 'Image upload failed. Check the connection and storage permissions, then try again.'}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 2. PRODUCTS & CATEGORIES MANAGEMENT                            */}
      {/* ============================================================== */}
      {mode === 'products' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h4 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                <Package className="w-4 h-4 text-amber-500" />
                <span>{isAr ? `إدارة ظهور المنتجات في المتجر (${filteredProducts.length})` : `Storefront Products (${filteredProducts.length})`}</span>
              </h4>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {isAr ? 'مرتبطة مباشرة بقاعدة المنتجات المركزية — الأسعار والمخزون موحّدة تلقائياً مع سطح المكتب.' : 'Linked directly to central inventory — prices and stock stay unified.'}
              </p>
            </div>
            <div className="flex gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute top-1/2 -translate-y-1/2 left-3 rtl:left-auto rtl:right-3 text-slate-400" />
                <input type="text" value={prodSearch} onChange={e => setProdSearch(e.target.value)} placeholder={isAr ? 'بحث بالاسم أو SKU...' : 'Search...'} className={`${inputCls} pl-8 rtl:pl-3 rtl:pr-8 sm:w-56`} />
              </div>
              <select value={prodCat} onChange={e => setProdCat(e.target.value)} className={`${inputCls} w-auto`}>
                <option value="all">{isAr ? 'كل التصنيفات' : 'All Categories'}</option>
                {categories.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
          </div>

          <div className="space-y-2 max-h-[540px] overflow-y-auto">
            {filteredProducts.slice(0, 60).map(p => {
              const shown = p.showInStore !== false;
              const badges = Array.isArray(p.storeBadges) ? p.storeBadges : [];
              return (
                <div key={p.id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <StorageImage src={p.imageUrl || ''} alt={p.name} className="w-11 h-11 rounded-xl object-cover shrink-0 border border-slate-200 dark:border-slate-700" />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{p.name}</p>
                      <p className="text-[11px] text-slate-500">
                        {p.sku} • {formatCurrency(p.salePrice)} • {isAr ? `مخزون: ${p.stock}` : `Stock: ${p.stock}`}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={savingProdId === p.id}
                      onClick={() => toggleProductField(p, { showInStore: !shown })}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1 ${shown ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' : 'bg-rose-500/15 text-rose-600'}`}
                    >
                      {shown ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                      <span>{shown ? (isAr ? 'ظاهر' : 'Visible') : (isAr ? 'مخفي' : 'Hidden')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleBadge(p, 'featured')}
                      className={`px-2 py-1.5 rounded-lg text-[10px] font-bold flex items-center gap-1 ${badges.includes('featured') ? 'bg-amber-500 text-slate-950' : 'bg-white dark:bg-slate-900 text-slate-500 border border-slate-200 dark:border-slate-700'}`}
                    >
                      <Star className="w-3 h-3" />
                      <span>{isAr ? 'مميز' : 'Featured'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleBadge(p, 'new')}
                      className={`px-2 py-1.5 rounded-lg text-[10px] font-bold flex items-center gap-1 ${badges.includes('new') ? 'bg-sky-500 text-white' : 'bg-white dark:bg-slate-900 text-slate-500 border border-slate-200 dark:border-slate-700'}`}
                    >
                      <Sparkles className="w-3 h-3" />
                      <span>{isAr ? 'جديد' : 'New'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleBadge(p, 'bestseller')}
                      className={`px-2 py-1.5 rounded-lg text-[10px] font-bold flex items-center gap-1 ${badges.includes('bestseller') ? 'bg-rose-500 text-white' : 'bg-white dark:bg-slate-900 text-slate-500 border border-slate-200 dark:border-slate-700'}`}
                    >
                      <Flame className="w-3 h-3" />
                      <span>{isAr ? 'الأكثر مبيعاً' : 'Best'}</span>
                    </button>
                    <select
                      value={p.outOfStockMode || 'show'}
                      onChange={e => toggleProductField(p, { outOfStockMode: e.target.value as any })}
                      className="px-2 py-1.5 rounded-lg text-[10px] font-bold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                      title={isAr ? 'سلوك نفاد المخزون' : 'Out-of-stock behavior'}
                    >
                      <option value="show">{isAr ? 'عند النفاد: إظهار' : 'OOS: Show'}</option>
                      <option value="hide">{isAr ? 'عند النفاد: إخفاء' : 'OOS: Hide'}</option>
                      <option value="inquiry">{isAr ? 'عند النفاد: استفسار' : 'OOS: Inquiry'}</option>
                    </select>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 3. CMS STORE PAGES                                             */}
      {/* ============================================================== */}
      {mode === 'pages' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3">
            <h4 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              <FileText className="w-4 h-4 text-amber-500" />
              <span>{isAr ? 'صفحات المتجر والسياسات' : 'Store CMS Pages'}</span>
            </h4>
            <div className="flex gap-1.5">
              <input type="text" value={newPageTitle} onChange={e => setNewPageTitle(e.target.value)} placeholder={isAr ? 'اسم صفحة جديدة...' : 'New page title...'} className={inputCls} />
              <button type="button" onClick={handleCreateCustomPage} className="px-3 py-2 rounded-xl bg-amber-500 text-slate-950 font-black text-xs shrink-0">
                <Plus className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-1.5">
              {storePages.map(pg => (
                <button
                  key={pg.id}
                  type="button"
                  onClick={() => setSelectedPageId(pg.id)}
                  className={`w-full text-start px-3 py-2.5 rounded-xl text-xs font-bold flex items-center justify-between transition ${
                    selectedPage?.id === pg.id
                      ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/40'
                      : 'bg-slate-50 dark:bg-slate-800/50 text-slate-700 dark:text-slate-300 hover:bg-slate-100'
                  }`}
                >
                  <span className="truncate">{isAr ? pg.titleAr : pg.titleEn}</span>
                  <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${pg.published ? 'bg-emerald-500/15 text-emerald-600' : 'bg-slate-200 text-slate-500'}`}>
                    {pg.published ? (isAr ? 'منشور' : 'Live') : (isAr ? 'مخفي' : 'Draft')}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
            {selectedPage ? (
              <>
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-sm font-black text-slate-900 dark:text-white">
                    {isAr ? `تحرير: ${selectedPage.titleAr}` : `Edit: ${selectedPage.titleEn}`}
                  </h4>
                  <div className="flex items-center gap-2">
                    <label className="flex items-center gap-1.5 text-xs font-bold cursor-pointer">
                      <input type="checkbox" checked={selectedPage.published} onChange={e => updateStorePage(selectedPage.id, { published: e.target.checked }, actorName)} className="accent-amber-500" />
                      <span>{isAr ? 'منشورة في المتجر' : 'Published'}</span>
                    </label>
                    {selectedPage.pageType === 'custom' && (
                      <button type="button" onClick={() => deleteStorePage(selectedPage.id, actorName)} className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className={labelCls}>{isAr ? 'عنوان الصفحة (عربي)' : 'Title (AR)'}</label>
                    <input type="text" value={selectedPage.titleAr} onChange={e => updateStorePage(selectedPage.id, { titleAr: e.target.value }, actorName)} className={inputCls} />
                  </div>
                  <div>
                    <label className={labelCls}>{isAr ? 'عنوان الصفحة (إنجليزي)' : 'Title (EN)'}</label>
                    <input type="text" dir="ltr" value={selectedPage.titleEn} onChange={e => updateStorePage(selectedPage.id, { titleEn: e.target.value }, actorName)} className={inputCls} />
                  </div>
                </div>
                <div>
                  <label className={labelCls}>{isAr ? 'المحتوى (عربي)' : 'Content (AR)'}</label>
                  <textarea rows={5} value={selectedPage.contentAr} onChange={e => updateStorePage(selectedPage.id, { contentAr: e.target.value }, actorName)} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>{isAr ? 'المحتوى (إنجليزي)' : 'Content (EN)'}</label>
                  <textarea rows={4} dir="ltr" value={selectedPage.contentEn} onChange={e => updateStorePage(selectedPage.id, { contentEn: e.target.value }, actorName)} className={inputCls} />
                </div>
                <p className="text-[11px] text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5 font-bold">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{isAr ? 'تُحفظ تعديلات الصفحات تلقائياً وتظهر في روابط تذييل المتجر.' : 'Page edits auto-save and appear live in the store footer.'}</span>
                </p>
              </>
            ) : (
              <p className="text-xs text-slate-500 py-10 text-center">{isAr ? 'اختر صفحة للتعديل.' : 'Select a page to edit.'}</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default StoreDesignProductsPagesTab;
