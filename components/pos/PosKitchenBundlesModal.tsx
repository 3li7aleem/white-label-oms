import React, { useEffect, useMemo, useState } from 'react';
import { X, Sparkles, Package, Plus, Trash2, Edit2, RotateCcw, Search, Check } from 'lucide-react';
import { Product } from '../../types';

export interface KitchenBundle {
  id: string;
  nameAr: string;
  nameEn: string;
  descAr: string;
  descEn: string;
  bundlePrice: number;
  originalPrice: number;
  items: {
    productId?: string;
    skuOrName: string;
    qty: number;
    title: string;
  }[];
}

const BUNDLES_STORAGE_KEY = 'oms_kitchen_bundles_v1';

const DEFAULT_BUNDLES: KitchenBundle[] = [
  {
    id: 'bundle_kitchen_trio_90',
    nameAr: 'طقم المطبخ الماسي المدمج (3 قطع 90 سم)',
    nameEn: 'Diamond Built-in Trio 90cm',
    descAr: 'موقد غاز زجاجي 90 سم + شفاط هرمي مات 90 سم + ميكروويف أو فرن تركي مدمج',
    descEn: 'Built-in Gas Hob 90cm + T-Type Hood 90cm + Built-in Oven',
    bundlePrice: 185.00,
    originalPrice: 220.00,
    items: [
      { skuOrName: 'SKU-614104-54', qty: 1, title: 'موقد غاز زجاجي مدمج 90 سم' },
      { skuOrName: 'SKU-614104-50', qty: 1, title: 'شفاط هرمي أسود مات 90 سم' },
      { skuOrName: 'SKU-614104-53', qty: 1, title: 'ميكروويف ديجيتال ستانلس مدمج' }
    ]
  },
  {
    id: 'bundle_kitchen_duo_60',
    nameAr: 'باقة المطبخ العصري الموفر (قطعتين 60 سم)',
    nameEn: 'Modern Compact Duo 60cm',
    descAr: 'موقد سيراميك مدمج 60 سم + شفاط جداري أسود 60 سم',
    descEn: 'Built-in Glass Hob 60cm + Chimney Hood 60cm',
    bundlePrice: 89.00,
    originalPrice: 110.00,
    items: [
      { skuOrName: 'SKU-614105-55', qty: 1, title: 'موقد بلت إن زجاجي 60 سم' },
      { skuOrName: 'SKU-614104-52', qty: 1, title: 'شفاط مطبخ أسود 60 سم' }
    ]
  },
  {
    id: 'bundle_smart_sink_combo',
    nameAr: 'باقة المغسلة الشلال الذكية المتكاملة',
    nameEn: 'Smart Waterfall Sink Combo',
    descAr: 'حوض نانو أسود مقاوم للخدش + خلاط شلال رقمي + ملحقات التقطيع والغسيل',
    descEn: 'Nano Black Waterfall Sink + Pull-out Digital Faucet + Accessories',
    bundlePrice: 75.00,
    originalPrice: 95.00,
    items: [
      { skuOrName: 'SKU-614105-56', qty: 1, title: 'حوض مغسلة نانو شلال فاخر' }
    ]
  }
];

function loadSavedBundles(): KitchenBundle[] {
  try {
    const raw = localStorage.getItem(BUNDLES_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {}
  return DEFAULT_BUNDLES;
}

function persistBundles(list: KitchenBundle[]) {
  try {
    localStorage.setItem(BUNDLES_STORAGE_KEY, JSON.stringify(list));
  } catch {}
}

interface PosKitchenBundlesModalProps {
  products: Product[];
  formatCurrency: (val: number) => string;
  isAr: boolean;
  onAddBundleToCart: (itemsToAdd: { product: Product; quantity: number }[], bundleDiscount: number) => void;
  onClose: () => void;
}

export const PosKitchenBundlesModal: React.FC<PosKitchenBundlesModalProps> = ({
  products,
  formatCurrency,
  isAr,
  onAddBundleToCart,
  onClose,
}) => {
  const [bundles, setBundles] = useState<KitchenBundle[]>(loadSavedBundles);
  const [isEditingForm, setIsEditingForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [nameAr, setNameAr] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [descAr, setDescAr] = useState('');
  const [bundlePrice, setBundlePrice] = useState('');
  const [selectedItems, setSelectedItems] = useState<Array<{ productId: string; skuOrName: string; title: string; unitPrice: number; qty: number }>>([]);
  const [productSearch, setProductSearch] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    persistBundles(bundles);
  }, [bundles]);

  const catalogFiltered = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    const active = products.filter(p => p.status !== 'Inactive');
    if (!q) return active.slice(0, 20);
    return active.filter(p =>
      p.name.toLowerCase().includes(q) ||
      (p.sku || '').toLowerCase().includes(q) ||
      (p.category || '').toLowerCase().includes(q)
    ).slice(0, 20);
  }, [products, productSearch]);

  const calculatedOriginalTotal = useMemo(
    () => selectedItems.reduce((sum, it) => sum + it.unitPrice * it.qty, 0),
    [selectedItems]
  );

  const openCreateForm = () => {
    setEditingId(null);
    setNameAr('');
    setNameEn('');
    setDescAr('');
    setBundlePrice('');
    setSelectedItems([]);
    setProductSearch('');
    setFormError(null);
    setIsEditingForm(true);
  };

  const openEditForm = (bundle: KitchenBundle) => {
    setEditingId(bundle.id);
    setNameAr(bundle.nameAr);
    setNameEn(bundle.nameEn || '');
    setDescAr(bundle.descAr || '');
    setBundlePrice(String(bundle.bundlePrice));
    setSelectedItems(
      bundle.items.map(it => {
        const matched = products.find(
          p => (it.productId && p.id === it.productId) || p.sku === it.skuOrName || p.name.toLowerCase().includes(it.skuOrName.toLowerCase())
        );
        return {
          productId: matched?.id || it.productId || '',
          skuOrName: matched?.sku || it.skuOrName,
          title: matched?.name || it.title,
          unitPrice: Number(matched?.salePrice || 0),
          qty: Number(it.qty || 1)
        };
      })
    );
    setProductSearch('');
    setFormError(null);
    setIsEditingForm(true);
  };

  const addProductToDraft = (p: Product) => {
    setSelectedItems(prev => {
      const idx = prev.findIndex(it => it.productId === p.id || (it.skuOrName && it.skuOrName === p.sku));
      if (idx >= 0) {
        const updated = [...prev];
        updated[idx] = { ...updated[idx], qty: updated[idx].qty + 1 };
        return updated;
      }
      return [
        ...prev,
        {
          productId: p.id,
          skuOrName: p.sku || p.id,
          title: p.name,
          unitPrice: Number(p.salePrice || 0),
          qty: 1
        }
      ];
    });
  };

  const handleSaveBundle = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!nameAr.trim()) {
      setFormError(isAr ? 'يرجى كتابة اسم الباقة أو العرض.' : 'Please enter bundle name.');
      return;
    }
    if (selectedItems.length === 0) {
      setFormError(isAr ? 'أضف منتجاً واحداً على الأقل للباقة من القائمة أدناه.' : 'Please select at least one product.');
      return;
    }
    const priceNum = Number(bundlePrice);
    if (!Number.isFinite(priceNum) || priceNum <= 0) {
      setFormError(isAr ? 'أدخل سعر العرض المعتمد (أكبر من 0).' : 'Enter a valid bundle price.');
      return;
    }

    const originalTotal = calculatedOriginalTotal > 0 ? calculatedOriginalTotal : priceNum;
    const autoDesc = descAr.trim() || selectedItems.map(i => `${i.title} (×${i.qty})`).join(' + ');
    const newEntry: KitchenBundle = {
      id: editingId || `bundle_${Date.now()}`,
      nameAr: nameAr.trim(),
      nameEn: nameEn.trim() || nameAr.trim(),
      descAr: autoDesc,
      descEn: autoDesc,
      bundlePrice: priceNum,
      originalPrice: Math.max(originalTotal, priceNum),
      items: selectedItems.map(i => ({
        productId: i.productId || undefined,
        skuOrName: i.skuOrName,
        qty: i.qty,
        title: i.title
      }))
    };

    setBundles(prev =>
      editingId
        ? prev.map(b => (b.id === editingId ? newEntry : b))
        : [newEntry, ...prev]
    );
    setIsEditingForm(false);
  };

  const handleDeleteBundle = (id: string) => {
    setBundles(prev => {
      const next = prev.filter(b => b.id !== id);
      return next.length > 0 ? next : [];
    });
  };

  const handleResetDefaults = () => {
    setBundles(DEFAULT_BUNDLES);
  };

  const handleApplyBundle = (bundle: KitchenBundle) => {
    const matchedItems: { product: Product; quantity: number }[] = [];

    for (const item of bundle.items) {
      const prod =
        products.find(p =>
          (item.productId && p.id === item.productId) ||
          p.sku === item.skuOrName ||
          p.name.toLowerCase().includes(item.skuOrName.toLowerCase())
        ) ||
        products.find(p => p.category?.includes('Built-in')) ||
        products[0];

      if (prod) {
        matchedItems.push({ product: prod, quantity: item.qty });
      }
    }

    if (matchedItems.length === 0) {
      alert(isAr ? 'عذراً، أصناف الباقة غير متوفرة حالياً في المخزون.' : 'Bundle items currently unavailable in inventory.');
      return;
    }

    const totalRegularPrice = matchedItems.reduce((acc, curr) => acc + (curr.product.salePrice * curr.quantity), 0);
    const bundleDiscount = Math.max(0, totalRegularPrice - bundle.bundlePrice);

    onAddBundleToCart(matchedItems, bundleDiscount);
    onClose();
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div 
      className="fixed inset-0 z-[80] bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in"
      onClick={onClose}
      dir={isAr ? 'rtl' : 'ltr'}
    >
      <div 
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-2xl w-full p-5 sm:p-6 shadow-2xl relative space-y-4 max-h-[90vh] flex flex-col"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/10 text-amber-500 flex items-center justify-center">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-black text-slate-900 dark:text-white text-base">
                {isAr ? 'عروض وباقات المطابخ المعتمدة' : 'Official Kitchen Packages & Combos'}
              </h3>
              <p className="text-[11px] text-slate-500">متجرنا • إنشاء وإدارة باقات الأسعار المجمعة</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            {!isEditingForm && (
              <button
                type="button"
                onClick={openCreateForm}
                className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-amber-500 dark:hover:bg-amber-400 text-white dark:text-slate-950 text-xs font-black flex items-center gap-1 shadow-xs transition cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isAr ? 'إنشاء باقة / عرض جديد' : 'New Bundle'}</span>
              </button>
            )}
            <button 
              onClick={onClose}
              className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {isEditingForm ? (
          <form onSubmit={handleSaveBundle} className="space-y-3.5 overflow-y-auto pr-1 flex-1">
            {formError && (
              <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 font-bold">
                {formError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                  {isAr ? 'اسم العرض / الباقة (بالعربية) *' : 'Bundle Name (Arabic) *'}
                </label>
                <input
                  type="text"
                  value={nameAr}
                  onChange={e => setNameAr(e.target.value)}
                  placeholder="مثال: باقة الشيف الإيطالي المدمجة"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-amber-500/30"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                  {isAr ? 'سعر الباقة المعتمد (د.ب) *' : 'Approved Bundle Price (BHD) *'}
                </label>
                <input
                  type="number"
                  step="0.001"
                  min="0.001"
                  value={bundlePrice}
                  onChange={e => setBundlePrice(e.target.value)}
                  placeholder={calculatedOriginalTotal > 0 ? calculatedOriginalTotal.toFixed(3) : '145.000'}
                  dir="ltr"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono font-bold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-amber-500/30"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                {isAr ? 'وصف الباقة ومواصفاتها (اختياري — يُملأ تلقائياً إذا تُرك فارغاً)' : 'Description (optional)'}
              </label>
              <input
                type="text"
                value={descAr}
                onChange={e => setDescAr(e.target.value)}
                placeholder="مثال: يشمل التوصيل والضمان المعتمد على جميع القطع"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-amber-500/30"
              />
            </div>

            {/* Selected Bundle Products */}
            <div className="p-3 rounded-2xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-800/40 space-y-2">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="text-slate-800 dark:text-slate-200">
                  {isAr ? `القطع المختارة (${selectedItems.length})` : `Selected Items (${selectedItems.length})`}
                </span>
                <span className="font-mono text-slate-500">
                  {isAr ? 'السعر الأصلي المجمع:' : 'Original Sum:'}{' '}
                  <strong className="text-slate-900 dark:text-white">{formatCurrency(calculatedOriginalTotal)}</strong>
                </span>
              </div>
              {selectedItems.length === 0 ? (
                <p className="text-[11px] text-slate-400">اختر منتجات من الكتالوج أدناه لإضافتها للباقة...</p>
              ) : (
                <div className="space-y-1.5 max-h-28 overflow-y-auto">
                  {selectedItems.map((it, idx) => (
                    <div key={idx} className="flex items-center justify-between gap-2 bg-white dark:bg-slate-900 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 text-xs">
                      <span className="font-bold text-slate-800 dark:text-slate-100 truncate flex-1">{it.title}</span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedItems(prev =>
                              prev
                                .map((item, i) => (i === idx ? { ...item, qty: item.qty - 1 } : item))
                                .filter(item => item.qty > 0)
                            )
                          }
                          className="w-5 h-5 rounded bg-slate-100 dark:bg-slate-800 font-bold hover:bg-slate-200 cursor-pointer"
                        >
                          -
                        </button>
                        <span className="font-mono font-bold w-5 text-center">{it.qty}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedItems(prev => prev.map((item, i) => (i === idx ? { ...item, qty: item.qty + 1 } : item)))
                          }
                          className="w-5 h-5 rounded bg-slate-100 dark:bg-slate-800 font-bold hover:bg-slate-200 cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Catalog Picker */}
            <div className="space-y-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={productSearch}
                  onChange={e => setProductSearch(e.target.value)}
                  placeholder="ابحث بالاسم أو رمز الصنف لإضافة منتج للباقة..."
                  className="w-full ps-8 pe-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white outline-none"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-36 overflow-y-auto p-1">
                {catalogFiltered.map(p => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => addProductToDraft(p)}
                    className="text-start p-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 hover:bg-amber-50 dark:hover:bg-slate-800 border border-slate-200/80 dark:border-slate-700 flex items-center justify-between gap-2 text-[11px] transition cursor-pointer"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="font-bold text-slate-800 dark:text-slate-100 truncate">{p.name}</div>
                      <div className="text-[10px] font-mono text-slate-400">{p.sku} · {formatCurrency(p.salePrice)}</div>
                    </div>
                    <Plus className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setIsEditingForm(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-bold cursor-pointer"
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-black flex items-center gap-1.5 shadow-sm cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>{editingId ? 'حفظ تعديلات الباقة' : 'اعتماد وحفظ الباقة'}</span>
              </button>
            </div>
          </form>
        ) : (
          <div className="space-y-3.5 overflow-y-auto pr-1 flex-1">
            {bundles.length === 0 ? (
              <div className="p-8 text-center space-y-3 bg-slate-50 dark:bg-slate-950/40 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800">
                <p className="text-xs text-slate-500 font-bold">لا توجد باقات حالياً.</p>
                <button
                  type="button"
                  onClick={handleResetDefaults}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-200 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>استعادة الباقات الافتراضية</span>
                </button>
              </div>
            ) : (
              bundles.map(b => {
                const savings = Math.max(0, b.originalPrice - b.bundlePrice);
                return (
                  <div
                    key={b.id}
                    className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-amber-500/50 dark:hover:border-amber-500/50 bg-slate-50/50 dark:bg-slate-950/40 transition-all space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="font-black text-sm text-slate-900 dark:text-white">
                            {isAr ? b.nameAr : b.nameEn}
                          </h4>
                          {savings > 0 && (
                            <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 font-bold text-[10px] rounded-full">
                              {isAr ? `وفر ${formatCurrency(savings)}` : `Save ${formatCurrency(savings)}`}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">{isAr ? b.descAr : b.descEn}</p>
                      </div>

                      <div className="text-left rtl:text-left shrink-0">
                        {b.originalPrice > b.bundlePrice && (
                          <span className="text-[10px] text-slate-400 line-through block">
                            {formatCurrency(b.originalPrice)}
                          </span>
                        )}
                        <span className="text-lg font-black text-amber-600 dark:text-amber-400 font-mono">
                          {formatCurrency(b.bundlePrice)}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/60 dark:border-slate-800/60">
                      <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
                        <Package className="w-3.5 h-3.5 text-amber-500" />
                        <span>{isAr ? `تشمل ${b.items.length} قطع متناسقة` : `Includes ${b.items.length} pieces`}</span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditForm(b)}
                          title={isAr ? 'تعديل الباقة' : 'Edit'}
                          className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition cursor-pointer"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteBundle(b.id)}
                          title={isAr ? 'حذف الباقة' : 'Delete'}
                          className="p-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 text-rose-600 transition cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleApplyBundle(b)}
                          className="px-3.5 py-1.5 bg-amber-500 hover:bg-amber-600 text-slate-950 rounded-xl text-xs font-black shadow-xs transition active:scale-95 flex items-center gap-1.5 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>{isAr ? 'إضافة الباقة للفاتورة' : 'Add Bundle'}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default PosKitchenBundlesModal;
