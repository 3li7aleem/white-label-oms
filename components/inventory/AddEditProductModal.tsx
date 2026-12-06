import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useTranslation } from '../../contexts/LanguageContext';
import { Product, Supplier } from '../../types';
import { StorageImage } from '../StorageImage';
import {
  X,
  Package,
  Sparkles,
  Plus,
  Minus,
  AlertTriangle,
  TrendingUp,
  Upload,
} from 'lucide-react';

interface AddEditProductModalProps {
  suppliers: Supplier[];
  categories?: string[];
  onClose: () => void;
  onSave: (productData: Omit<Product, 'id'>, imageFiles: File[], productId?: string) => void;
  productToEdit: Product | null;
  isSaving: boolean;
}

const normalizeDigits = (raw: string, allowDecimal = false): string => {
  const converted = String(raw || '')
    .replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٫,]/g, '.');
  if (!allowDecimal) {
    return converted.replace(/[^\d]/g, '');
  }
  const cleaned = converted.replace(/[^\d.]/g, '');
  const parts = cleaned.split('.');
  return parts.length > 2 ? `${parts[0]}.${parts.slice(1).join('')}` : cleaned;
};

const AddEditProductModal: React.FC<AddEditProductModalProps> = ({
  suppliers,
  categories = [],
  onClose,
  onSave,
  productToEdit,
  isSaving,
}) => {
  const { t, language, formatCurrency, formatNumber } = useTranslation();
  const isAr = language === 'ar';
  const isEditing = !!productToEdit;
  const maxProductImages = 6;

  const [productData, setProductData] = useState<Omit<Product, 'id'>>({
    name: '',
    sku: '',
    barcode: '',
    category: '',
    supplierId: '',
    purchasePrice: 0,
    salePrice: 0,
    stock: 0,
    lowStockThreshold: 10,
    warrantyMonths: 0,
    imageUrl: '',
    galleryImages: [],
    description: '',
    status: 'Active',
  });

  const [purchasePriceStr, setPurchasePriceStr] = useState<string>('');
  const [salePriceStr, setSalePriceStr] = useState<string>('');
  const [stockStr, setStockStr] = useState<string>('0');
  const [stockMode, setStockMode] = useState<'set' | 'add' | 'reduce'>('set');
  const [stockDeltaStr, setStockDeltaStr] = useState<string>('');
  const [lowThresholdStr, setLowThresholdStr] = useState<string>('10');
  const [warrantyStr, setWarrantyStr] = useState<string>('0');
  const [pendingImages, setPendingImages] = useState<{ file: File; previewUrl: string }[]>([]);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const previewUrlsRef = useRef(new Set<string>());
  const [validationError, setValidationError] = useState<string>('');

  const imageEntries = useMemo(() => [
    ...(productData.imageUrl ? [{ src: productData.imageUrl, kind: 'primary' as const, galleryIndex: -1 }] : []),
    ...(productData.galleryImages || []).filter(Boolean).map((src, galleryIndex) => ({ src, kind: 'gallery' as const, galleryIndex })),
    ...pendingImages.map((image, pendingIndex) => ({ src: image.previewUrl, kind: 'pending' as const, galleryIndex: pendingIndex }))
  ], [productData.imageUrl, productData.galleryImages, pendingImages]);
  const activeImage = imageEntries[Math.min(activeImageIndex, Math.max(0, imageEntries.length - 1))]?.src || imageEntries[0]?.src || null;

  const clearPendingImages = () => {
    previewUrlsRef.current.forEach(url => URL.revokeObjectURL(url));
    previewUrlsRef.current.clear();
    setPendingImages([]);
  };

  const baseStock = productToEdit?.stock ?? 0;

  useEffect(() => {
    setValidationError('');
    clearPendingImages();
    setActiveImageIndex(0);
    setStockMode('set');
    setStockDeltaStr('');
    if (productToEdit) {
      const initialStock = Math.max(0, Math.round(Number(productToEdit.stock ?? 0)));
      const initialLow = Math.max(0, Math.round(Number(productToEdit.lowStockThreshold ?? 10)));
      const initialWarranty = Math.max(0, Math.round(Number(productToEdit.warrantyMonths ?? 0)));
      setProductData({
        name: productToEdit.name || '',
        sku: productToEdit.sku || '',
        barcode: productToEdit.barcode || '',
        category: productToEdit.category || '',
        supplierId: productToEdit.supplierId || '',
        purchasePrice: productToEdit.purchasePrice || 0,
        salePrice: productToEdit.salePrice || 0,
        stock: initialStock,
        lowStockThreshold: initialLow,
        warrantyMonths: initialWarranty,
        imageUrl: productToEdit.imageUrl || '',
        galleryImages: productToEdit.galleryImages || [],
        description: productToEdit.description || '',
        status: productToEdit.status || 'Active',
      });
      setPurchasePriceStr(
        productToEdit.purchasePrice !== undefined ? String(productToEdit.purchasePrice) : ''
      );
      setSalePriceStr(
        productToEdit.salePrice !== undefined ? String(productToEdit.salePrice) : ''
      );
      setStockStr(String(initialStock));
      setLowThresholdStr(String(initialLow));
      setWarrantyStr(String(initialWarranty));
    } else {
      setProductData({
        name: '',
        sku: '',
        barcode: '',
        category: '',
        supplierId: suppliers[0]?.id || '',
        purchasePrice: 0,
        salePrice: 0,
        stock: 0,
        lowStockThreshold: 10,
        warrantyMonths: 0,
        imageUrl: '',
        galleryImages: [],
        description: '',
        status: 'Active',
      });
      setPurchasePriceStr('');
      setSalePriceStr('');
      setStockStr('0');
      setLowThresholdStr('10');
      setWarrantyStr('0');
    }
  }, [productToEdit, suppliers]);

  useEffect(() => () => {
    previewUrlsRef.current.forEach(url => URL.revokeObjectURL(url));
    previewUrlsRef.current.clear();
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSaving) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, isSaving]);

  const effectiveStock = useMemo(() => {
    if (!isEditing || stockMode === 'set') {
      const parsed = parseInt(stockStr, 10);
      return Number.isNaN(parsed) ? 0 : Math.max(0, parsed);
    }
    const delta = parseInt(stockDeltaStr, 10);
    const safeDelta = Number.isNaN(delta) ? 0 : Math.max(0, delta);
    if (stockMode === 'add') return baseStock + safeDelta;
    return Math.max(0, baseStock - safeDelta);
  }, [isEditing, stockMode, stockStr, stockDeltaStr, baseStock]);

  const metrics = useMemo(() => {
    const cost = productData.purchasePrice || 0;
    const price = productData.salePrice || 0;
    const stock = effectiveStock;
    const unitProfit = price - cost;
    const marginPercent = cost > 0 ? Math.round((unitProfit / cost) * 100) : 0;
    const totalCostValue = cost * stock;
    return {
      unitProfit,
      marginPercent,
      totalCostValue,
      isLoss: price > 0 && cost > 0 && price < cost,
    };
  }, [productData.purchasePrice, productData.salePrice, effectiveStock]);

  const handlePurchasePriceChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = normalizeDigits(e.target.value, true);
    setPurchasePriceStr(val);
    setProductData(prev => ({ ...prev, purchasePrice: Math.max(0, parseFloat(val) || 0) }));
  };

  const handleSalePriceChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = normalizeDigits(e.target.value, true);
    setSalePriceStr(val);
    setProductData(prev => ({ ...prev, salePrice: Math.max(0, parseFloat(val) || 0) }));
    setValidationError('');
  };

  const handleStockInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = normalizeDigits(e.target.value, false);
    if (!isEditing || stockMode === 'set') {
      setStockStr(val);
      const parsed = parseInt(val, 10);
      setProductData(prev => ({ ...prev, stock: Number.isNaN(parsed) ? 0 : Math.max(0, parsed) }));
    } else {
      setStockDeltaStr(val);
    }
  };

  const handleLowThresholdChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = normalizeDigits(e.target.value, false);
    setLowThresholdStr(val);
    const parsed = parseInt(val, 10);
    setProductData(prev => ({
      ...prev,
      lowStockThreshold: Number.isNaN(parsed) ? 0 : Math.max(0, parsed),
    }));
  };

  const handleWarrantyChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = normalizeDigits(e.target.value, false);
    setWarrantyStr(val);
    const parsed = parseInt(val, 10);
    setProductData(prev => ({
      ...prev,
      warrantyMonths: Number.isNaN(parsed) ? 0 : Math.max(0, parsed),
    }));
  };

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setValidationError('');
    setProductData(prev => ({
      ...prev,
      [name]: value,
    }));
  };

  const adjustStockBy = (delta: number) => {
    if (!isEditing || stockMode === 'set') {
      const current = parseInt(stockStr, 10);
      const next = Math.max(0, (Number.isNaN(current) ? 0 : current) + delta);
      setStockStr(String(next));
      setProductData(prev => ({ ...prev, stock: next }));
    } else {
      const current = parseInt(stockDeltaStr, 10);
      const next = Math.max(0, (Number.isNaN(current) ? 0 : current) + delta);
      setStockDeltaStr(String(next));
    }
  };

  const generateCode = (field: 'sku' | 'barcode') => {
    const stamp = String(Date.now()).slice(-6);
    const code = field === 'sku' ? `MH-${stamp}` : `629${stamp}001`;
    setProductData(prev => ({ ...prev, [field]: code }));
    setValidationError('');
  };

  const addImageFiles = (files: FileList | File[]) => {
    const validFiles = Array.from(files).filter(file => file.type.startsWith('image/'));
    const remainingSlots = Math.max(0, maxProductImages - imageEntries.length);
    const acceptedFiles = validFiles.slice(0, remainingSlots);
    if (validFiles.length > remainingSlots) {
      setValidationError(isAr ? `يمكن إضافة ${maxProductImages} صور كحد أقصى للمنتج.` : `A product can have up to ${maxProductImages} images.`);
    }
    if (!acceptedFiles.length) return;

    const additions = acceptedFiles.map(file => {
      const previewUrl = URL.createObjectURL(file);
      previewUrlsRef.current.add(previewUrl);
      return { file, previewUrl };
    });
    setPendingImages(prev => [...prev, ...additions]);
    if (imageEntries.length === 0) setActiveImageIndex(0);
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    if (e.clipboardData.files.length) addImageFiles(e.clipboardData.files);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.length) addImageFiles(e.target.files);
    e.currentTarget.value = '';
  };

  const handleImageUrlChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { value } = e.target;
    setProductData(prev => ({ ...prev, imageUrl: value }));
    setActiveImageIndex(0);
  };

  const handleRemoveImage = (entry: typeof imageEntries[number]) => {
    if (entry.kind === 'primary') {
      const gallery = productData.galleryImages || [];
      setProductData(prev => ({ ...prev, imageUrl: gallery[0] || '', galleryImages: gallery.slice(1) }));
    } else if (entry.kind === 'gallery') {
      setProductData(prev => ({ ...prev, galleryImages: (prev.galleryImages || []).filter((_, index) => index !== entry.galleryIndex) }));
    } else {
      const pending = pendingImages[entry.galleryIndex];
      if (pending) {
        URL.revokeObjectURL(pending.previewUrl);
        previewUrlsRef.current.delete(pending.previewUrl);
      }
      setPendingImages(prev => prev.filter((_, index) => index !== entry.galleryIndex));
    }
    setActiveImageIndex(0);
  };

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleanName = (productData.name || '').trim();
    const cleanSku = (productData.sku || '').trim();
    if (!cleanName || !cleanSku || productData.salePrice <= 0) {
      setValidationError(
        isAr
          ? 'يرجى إدخال اسم الصنف ورمز SKU وسعر بيع أكبر من صفر.'
          : 'Please enter Product Name, SKU, and a Sale Price greater than zero.'
      );
      return;
    }

    onSave(
      {
        ...productData,
        name: cleanName,
        sku: cleanSku,
        stock: effectiveStock,
        category: (productData.category || '').trim() || (isAr ? 'عام' : 'General'),
      },
      pendingImages.map(image => image.file),
      productToEdit?.id
    );
  };

  const modalTitle = isEditing ? t('inventory.edit_modal.title') : t('inventory.add_modal.title');
  const saveButtonText = isEditing
    ? t('inventory.edit_modal.save_button')
    : t('inventory.add_modal.save_button');

  return (
    <div
      className="fixed inset-0 bg-slate-950/65 backdrop-blur-xs z-[80] flex justify-center items-center p-2 sm:p-4 overflow-y-auto"
      onClick={onClose}
      aria-modal="true"
      role="dialog"
      onPaste={handlePaste}
    >
      <form
        dir={isAr ? 'rtl' : 'ltr'}
        onSubmit={handleSubmit}
        className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-2xl border border-slate-200 dark:border-slate-800 flex flex-col max-h-[92vh] overflow-hidden animate-fade-in-scale"
        onClick={e => e.stopPropagation()}
      >
        {/* Sticky Header */}
        <div className="flex justify-between items-center px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/40 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2 bg-primary/10 text-primary rounded-xl shrink-0">
              <Package className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white truncate">
                {modalTitle}
              </h3>
              {isEditing && productToEdit?.sku && (
                <p className="text-[11px] font-mono text-slate-500 truncate">SKU: {productToEdit.sku}</p>
              )}
            </div>
          </div>

          <button
            type="button"
            disabled={isSaving}
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800 rounded-xl transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-4 sm:p-6 space-y-4 overflow-y-auto flex-1">
          {validationError && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-bold flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{validationError}</span>
            </div>
          )}

          {/* Live Profit & Valuation Preview */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/70 text-xs">
            <div className="flex items-center justify-between sm:block">
              <span className="text-[11px] text-slate-500 block">
                {isAr ? 'صافي ربح الوحدة' : 'Unit Profit'}
              </span>
              <span
                className={`font-black font-mono text-sm ${
                  metrics.unitProfit >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600'
                }`}
              >
                {formatCurrency(metrics.unitProfit)}
              </span>
            </div>
            <div className="flex items-center justify-between sm:block">
              <span className="text-[11px] text-slate-500 block">
                {isAr ? 'نسبة الهامش' : 'Profit Margin'}
              </span>
              <span className="inline-flex items-center gap-1 font-black font-mono text-sm text-primary dark:text-amber-400">
                <TrendingUp className="w-3.5 h-3.5" />
                {metrics.marginPercent > 0 ? `+${metrics.marginPercent}%` : `${metrics.marginPercent}%`}
              </span>
            </div>
            <div className="flex items-center justify-between sm:block">
              <span className="text-[11px] text-slate-500 block">
                {isAr ? 'إجمالي قيمة المخزون' : 'Stock Cost Value'}
              </span>
              <span className="font-black font-mono text-sm text-slate-900 dark:text-white">
                {formatCurrency(metrics.totalCostValue)}
              </span>
            </div>
          </div>

          {metrics.isLoss && (
            <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-xs font-semibold flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>
                {isAr
                  ? 'تنبيه: سعر البيع أقل من سعر الشراء!'
                  : 'Warning: Sale price is lower than purchase cost.'}
              </span>
            </div>
          )}

          {/* Name & SKU */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block mb-1.5 text-xs font-bold text-slate-700 dark:text-slate-300">
                {t('inventory.add_modal.name')} *
              </label>
              <input
                type="text"
                name="name"
                value={productData.name}
                onChange={handleChange}
                className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-sm rounded-xl focus:ring-2 focus:ring-primary/30 focus:border-primary block w-full p-2.5 outline-none"
                required
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  {t('inventory.add_modal.sku')} *
                </label>
                {!productData.sku && (
                  <button
                    type="button"
                    onClick={() => generateCode('sku')}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-primary dark:text-amber-400 hover:underline cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3" />
                    <span>{isAr ? 'توليد SKU' : 'Generate SKU'}</span>
                  </button>
                )}
              </div>
              <input
                type="text"
                name="sku"
                dir="ltr"
                value={productData.sku}
                onChange={handleChange}
                className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-sm font-mono rounded-xl focus:ring-2 focus:ring-primary/30 focus:border-primary block w-full p-2.5 outline-none"
                required
              />
            </div>
          </div>

          {/* Barcode & Category */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  {t('inventory.add_modal.barcode')}
                </label>
                {!productData.barcode && (
                  <button
                    type="button"
                    onClick={() => generateCode('barcode')}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-primary dark:text-amber-400 hover:underline cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3" />
                    <span>{isAr ? 'توليد باركود' : 'Generate'}</span>
                  </button>
                )}
              </div>
              <input
                type="text"
                name="barcode"
                dir="ltr"
                value={productData.barcode}
                onChange={handleChange}
                className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-sm font-mono rounded-xl focus:ring-2 focus:ring-primary/30 focus:border-primary block w-full p-2.5 outline-none"
              />
            </div>
            <div>
              <label className="block mb-1.5 text-xs font-bold text-slate-700 dark:text-slate-300">
                {t('inventory.add_modal.category')}
              </label>
              <input
                type="text"
                name="category"
                list="mh-product-categories"
                value={productData.category}
                onChange={handleChange}
                className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-sm rounded-xl focus:ring-2 focus:ring-primary/30 focus:border-primary block w-full p-2.5 outline-none"
              />
              {categories.length > 0 && (
                <datalist id="mh-product-categories">
                  {categories.map(cat => (
                    <option key={cat} value={cat} />
                  ))}
                </datalist>
              )}
            </div>
          </div>

          {/* Supplier & Status */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block mb-1.5 text-xs font-bold text-slate-700 dark:text-slate-300">
                {t('inventory.add_modal.supplier')}
              </label>
              <select
                name="supplierId"
                value={productData.supplierId}
                onChange={handleChange}
                className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-sm rounded-xl focus:ring-2 focus:ring-primary/30 focus:border-primary block w-full p-2.5 outline-none"
              >
                <option value="">{t('inventory.add_modal.select_supplier')}</option>
                {suppliers.map(s => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block mb-1.5 text-xs font-bold text-slate-700 dark:text-slate-300">
                {t('inventory.table.status')}
              </label>
              <select
                name="status"
                value={productData.status}
                onChange={handleChange}
                className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-sm font-bold rounded-xl focus:ring-2 focus:ring-primary/30 focus:border-primary block w-full p-2.5 outline-none"
              >
                <option value="Active">{isAr ? 'نشط ومتاح للبيع' : 'Active'}</option>
                <option value="Inactive">{isAr ? 'معطل / مخفي' : 'Inactive'}</option>
              </select>
            </div>
          </div>

          {/* Prices */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block mb-1.5 text-xs font-bold text-slate-700 dark:text-slate-300">
                {t('inventory.add_modal.purchase_price')}
              </label>
              <input
                type="text"
                inputMode="decimal"
                name="purchasePrice"
                dir="ltr"
                value={purchasePriceStr}
                onChange={handlePurchasePriceChange}
                placeholder="0.000"
                className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-sm font-mono font-bold rounded-xl focus:ring-2 focus:ring-primary/30 focus:border-primary block w-full p-2.5 outline-none"
              />
            </div>
            <div>
              <label className="block mb-1.5 text-xs font-bold text-slate-700 dark:text-slate-300">
                {t('inventory.add_modal.sale_price')} *
              </label>
              <input
                type="text"
                inputMode="decimal"
                name="salePrice"
                dir="ltr"
                value={salePriceStr}
                onChange={handleSalePriceChange}
                placeholder="0.000"
                className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-sm font-mono font-bold rounded-xl focus:ring-2 focus:ring-primary/30 focus:border-primary block w-full p-2.5 outline-none"
                required
              />
            </div>
          </div>

          {/* Dedicated Stock Control Card (Supports Set Exact / + Add / - Deduct + Arabic Digits) */}
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-black text-slate-800 dark:text-slate-200">
                {isEditing
                  ? isAr
                    ? 'تعديل عدد المخزون'
                    : 'Stock Adjustment'
                  : t('inventory.add_modal.initial_stock')}
              </label>

              {isEditing && (
                <div className="inline-flex items-center p-0.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() => setStockMode('set')}
                    className={`px-2.5 py-1 rounded-lg transition cursor-pointer ${
                      stockMode === 'set'
                        ? 'bg-primary text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {isAr ? '= تعيين' : '= Set'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setStockMode('add');
                      setStockDeltaStr('');
                    }}
                    className={`px-2.5 py-1 rounded-lg transition cursor-pointer ${
                      stockMode === 'add'
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {isAr ? '+ إضافة' : '+ Add'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setStockMode('reduce');
                      setStockDeltaStr('');
                    }}
                    className={`px-2.5 py-1 rounded-lg transition cursor-pointer ${
                      stockMode === 'reduce'
                        ? 'bg-rose-600 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {isAr ? '- خصم' : '- Deduct'}
                  </button>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-start">
              <div className="sm:col-span-1">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => adjustStockBy(-1)}
                    className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-rose-600 hover:bg-rose-50 cursor-pointer"
                    aria-label="Decrease stock"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <input
                    type="text"
                    inputMode="numeric"
                    name="stock"
                    dir="ltr"
                    value={!isEditing || stockMode === 'set' ? stockStr : stockDeltaStr}
                    onChange={handleStockInputChange}
                    onFocus={e => e.target.select()}
                    placeholder={stockMode === 'set' ? '0' : (isAr ? 'الكمية' : 'Qty')}
                    className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-base font-mono font-black text-center rounded-xl focus:ring-2 focus:ring-primary/30 focus:border-primary block w-full p-2 outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => adjustStockBy(1)}
                    className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-emerald-600 hover:bg-emerald-50 cursor-pointer"
                    aria-label="Increase stock"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex items-center gap-1 mt-2">
                  {[1, 5, 10, 25].map(delta => (
                    <button
                      key={delta}
                      type="button"
                      onClick={() => adjustStockBy(delta)}
                      className="flex-1 py-1 text-[10px] font-bold rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800/70 hover:bg-emerald-100 cursor-pointer"
                    >
                      +{formatNumber(delta)}
                    </button>
                  ))}
                </div>

                {isEditing && (
                  <div className="mt-2 px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-between text-[11px]">
                    <span className="text-slate-500">
                      {isAr ? `الحالي: ${formatNumber(baseStock)}` : `Current: ${baseStock}`}
                    </span>
                    <span className="font-black font-mono text-primary dark:text-amber-400">
                      {isAr ? `الجديد: ${formatNumber(effectiveStock)}` : `New: ${effectiveStock}`}
                    </span>
                  </div>
                )}
              </div>

              <div>
                <label className="block mb-1.5 text-xs font-bold text-slate-700 dark:text-slate-300">
                  {t('inventory.add_modal.low_stock_threshold')}
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  name="lowStockThreshold"
                  dir="ltr"
                  value={lowThresholdStr}
                  onChange={handleLowThresholdChange}
                  onFocus={e => e.target.select()}
                  placeholder="10"
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-sm font-mono font-bold rounded-xl focus:ring-2 focus:ring-primary/30 focus:border-primary block w-full p-2.5 outline-none"
                />
              </div>

              <div>
                <label className="block mb-1.5 text-xs font-bold text-slate-700 dark:text-slate-300">
                  {t('inventory.add_modal.warranty')}
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  name="warrantyMonths"
                  dir="ltr"
                  value={warrantyStr}
                  onChange={handleWarrantyChange}
                  onFocus={e => e.target.select()}
                  placeholder="0"
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-sm font-mono font-bold rounded-xl focus:ring-2 focus:ring-primary/30 focus:border-primary block w-full p-2.5 outline-none"
                />
              </div>
            </div>
          </div>

          {/* Description */}
          <div>
            <label className="block mb-1.5 text-xs font-bold text-slate-700 dark:text-slate-300">
              {t('inventory.add_modal.description')}
            </label>
            <textarea
              name="description"
              value={productData.description || ''}
              onChange={handleChange}
              rows={2}
              className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-sm rounded-xl focus:ring-2 focus:ring-primary/30 focus:border-primary block w-full p-2.5 resize-y outline-none"
              placeholder={t('inventory.add_modal.description') + '...'}
            />
          </div>

          {/* Product image gallery */}
          <div>
            <label className="block mb-1.5 text-xs font-bold text-slate-700 dark:text-slate-300">
              {isAr ? 'صور المنتج' : 'Product images'}
            </label>
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3.5 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/70">
              {activeImage ? (
                <StorageImage
                  src={activeImage}
                  alt="Product Preview"
                  className="w-28 h-28 rounded-xl object-contain bg-white border border-slate-200 shrink-0 p-1"
                />
              ) : (
                <div className="w-28 h-28 rounded-xl bg-slate-200 dark:bg-slate-700 flex items-center justify-center shrink-0 text-slate-400">
                  <Package className="w-7 h-7" />
                </div>
              )}
              <div className="flex-1 w-full space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <label
                    htmlFor="product-images-upload"
                    className="min-h-11 inline-flex items-center gap-1.5 cursor-pointer bg-primary text-white text-xs font-bold px-3.5 py-2 rounded-xl hover:bg-primary-hover transition"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>{isAr ? 'إضافة صور' : 'Add images'}</span>
                  </label>
                  <input
                    id="product-images-upload"
                    type="file"
                    className="hidden"
                    accept="image/*"
                    multiple
                    onChange={handleFileChange}
                  />
                  <span className="text-[11px] text-slate-500">
                    {isAr ? `${imageEntries.length} من ${maxProductImages} صور` : `${imageEntries.length} of ${maxProductImages} images`}
                  </span>
                </div>
                <input
                  type="text"
                  name="imageUrl"
                  dir="ltr"
                  value={productData.imageUrl}
                  onChange={handleImageUrlChange}
                  placeholder={isAr ? 'رابط الصورة الرئيسية (اختياري)' : 'Main image URL (optional)'}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-xs font-mono rounded-xl focus:ring-2 focus:ring-primary/30 focus:border-primary block w-full p-2 outline-none"
                />
                <p className="text-[11px] text-slate-400">{isAr ? 'يمكنك تحديد عدة صور معًا أو لصق صورة مباشرة.' : 'Select multiple files at once or paste an image.'}</p>
              </div>
            </div>
            {imageEntries.length > 0 && (
              <div className="mt-3 grid grid-cols-3 sm:grid-cols-6 gap-2">
                {imageEntries.map((entry, index) => (
                  <div key={`${entry.kind}-${index}`} className="relative min-w-0">
                    <button
                      type="button"
                      onClick={() => setActiveImageIndex(index)}
                      aria-label={isAr ? `اختيار الصورة ${index + 1}` : `Select image ${index + 1}`}
                      className={`w-full aspect-square rounded-xl border-2 overflow-hidden bg-white dark:bg-slate-900 ${activeImageIndex === index ? 'border-primary' : 'border-slate-200 dark:border-slate-700'}`}
                    >
                      <StorageImage src={entry.src} alt={`${productData.name || 'Product'} ${index + 1}`} className="w-full h-full object-cover" />
                    </button>
                    {index === 0 && (
                      <span className="absolute bottom-1 inset-x-1 text-center rounded-md bg-slate-950/75 text-white text-[9px] font-bold py-0.5">
                        {isAr ? 'رئيسية' : 'Main'}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => handleRemoveImage(entry)}
                      aria-label={isAr ? `حذف الصورة ${index + 1}` : `Remove image ${index + 1}`}
                      className="absolute top-0.5 end-0.5 min-w-11 min-h-11 rounded-full bg-rose-600 text-white shadow flex items-center justify-center"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Sticky Footer */}
        <div className="flex items-center justify-end gap-2.5 px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900 shrink-0">
          <button
            onClick={onClose}
            disabled={isSaving}
            type="button"
            className="text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm font-bold px-4 py-2 disabled:opacity-50 cursor-pointer"
          >
            {t('inventory.add_modal.cancel_button')}
          </button>
          <button
            type="submit"
            disabled={isSaving}
            className="text-white bg-primary hover:bg-primary-hover font-bold rounded-xl text-xs sm:text-sm px-5 py-2 shadow-md shadow-primary/20 disabled:opacity-50 cursor-pointer"
          >
            {isSaving ? t('inventory.edit_modal.saving_button') : saveButtonText}
          </button>
        </div>
      </form>
      <style>{`
        @keyframes fadeInScale {
          from { transform: scale(0.95); opacity: 0; }
          to { transform: scale(1); opacity: 1; }
        }
        .animate-fade-in-scale { animation: fadeInScale 0.2s ease-out forwards; }
      `}</style>
    </div>
  );
};

export default AddEditProductModal;
