import React, { useEffect, useState } from 'react';
import { X, ShoppingBag, MessageCircle, ShieldCheck, Truck, CreditCard, Plus, Minus, CheckCircle2, Package } from 'lucide-react';
import { Product } from '../../types';
import { useTranslation } from '../../contexts/LanguageContext';
import { StorageImage } from '../StorageImage';
import { getProductDescription, getProductName } from '../../src/utils/productDescriptions';

interface ProductQuickViewModalProps {
  product: Product;
  onClose: () => void;
  onAddToCart: (product: Product, quantity?: number) => void;
}

const ProductQuickViewModal: React.FC<ProductQuickViewModalProps> = ({ product, onClose, onAddToCart }) => {
  const { language, formatCurrency } = useTranslation();
  const localizedProductName = language === 'ar'
    ? getProductName(product, 'ar')
    : getProductName(product, 'en');
  const isAr = language === 'ar';
  const localizedDescription = getProductDescription(product, isAr ? 'ar' : 'en');
  const maxStock = Math.max(0, Number(product.stock) || 0);
  const isAvailable = maxStock > 0;
  const [quantity, setQuantity] = useState(1);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const productImages = [...new Set([product.imageUrl, ...(product.galleryImages || [])].filter((image): image is string => Boolean(image)))];
  const fallbackImage = 'https://images.unsplash.com/photo-1556911220-e15b29be8c8f?q=80&w=800&auto=format&fit=crop';

  useEffect(() => {
    setActiveImageIndex(0);
  }, [product.id]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const handleAddToCartClick = () => {
    if (!isAvailable) return;
    onAddToCart(product, quantity);
    onClose();
  };

  const whatsappUrl = `https://wa.me/973[رقم الهاتف]?text=${encodeURIComponent(
    isAr
      ? `السلام عليكم متجرنا، أود الاستفسار عن المنتج "${localizedProductName}" (كود: ${product.sku || product.id}) بسعر ${product.salePrice} د.ب.`
      : `Hello Your Company, I would like to inquire about "${product.name}" (SKU: ${product.sku || product.id}) priced at ${product.salePrice} BHD.`
  )}`;

  return (
    <div
      className="fixed inset-0 bg-slate-950/75 backdrop-blur-md z-50 flex justify-center items-center p-4"
      onClick={onClose}
      aria-modal="true"
      role="dialog"
      dir={isAr ? 'rtl' : 'ltr'}
    >
      <div
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        {/* Top bar */}
        <div className="flex justify-between items-center px-6 py-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2 min-w-0">
            {product.category && (
              <span className="px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[11px] font-bold shrink-0">
                {language === 'ar' ? ((product as any).categoryAr || product.category) : product.category}
              </span>
            )}
            <span className="text-xs font-mono text-slate-400 truncate">
              {product.sku ? `SKU: ${product.sku}` : ''}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? 'إغلاق' : 'Close'}
            className="min-w-[44px] min-h-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 flex items-center justify-center transition shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-grow overflow-y-auto p-6 grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
          {/* Product image gallery */}
          <div className="min-w-0 space-y-2">
            <div className="relative rounded-2xl overflow-hidden bg-slate-100 dark:bg-slate-800/80 aspect-square flex items-center justify-center p-4 border border-slate-200/70 dark:border-slate-700/60">
              <StorageImage
                src={productImages[activeImageIndex] || productImages[0] || fallbackImage}
                alt={localizedProductName}
                className="max-h-full max-w-full object-contain rounded-xl"
              />
              {productImages.length > 1 && (
                <span className="absolute bottom-3 start-3 rounded-full bg-slate-950/75 text-white px-2.5 py-1 text-xs font-bold">
                  {activeImageIndex + 1} / {productImages.length}
                </span>
              )}
              <span
                className={`absolute top-3 right-3 rtl:right-auto rtl:left-3 px-3 py-1 rounded-full text-[11px] font-bold shadow-sm ${
                  isAvailable
                    ? 'bg-emerald-500 text-white'
                    : 'bg-rose-500 text-white'
                }`}
              >
                {isAvailable
                  ? (isAr ? 'متوفر بالمعرض' : 'In Stock')
                  : (isAr ? 'غير متوفر حالياً' : 'Out of Stock')}
              </span>
            </div>
            {productImages.length > 1 && (
              <div className="flex gap-2 overflow-x-auto pb-1" aria-label={isAr ? 'صور المنتج' : 'Product images'}>
                {productImages.map((image, index) => (
                  <button
                    key={`${product.id}-image-${index}`}
                    type="button"
                    onClick={() => setActiveImageIndex(index)}
                    aria-label={isAr ? `عرض الصورة ${index + 1}` : `Show image ${index + 1}`}
                    aria-pressed={activeImageIndex === index}
                    className={`min-w-11 min-h-11 w-14 h-14 rounded-xl border-2 overflow-hidden shrink-0 bg-white dark:bg-slate-900 ${activeImageIndex === index ? 'border-amber-500' : 'border-slate-200 dark:border-slate-700'}`}
                  >
                    <StorageImage src={image} alt="" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Product Details */}
          <div className="flex flex-col h-full justify-between space-y-5">
            <div className="space-y-3">
              <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white leading-snug">
                {localizedProductName}
              </h2>

              <div className="flex items-baseline gap-3">
                <span className="text-3xl font-black text-amber-600 dark:text-amber-400">
                  {formatCurrency(product.salePrice)}
                </span>
                {isAvailable && maxStock <= 5 && (
                  <span className="text-xs font-bold text-amber-600 dark:text-amber-400 bg-amber-500/10 px-2.5 py-1 rounded-lg">
                    {isAr ? `متبقي ${maxStock} قطع فقط` : `Only ${maxStock} left`}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 pt-1">
                {isAvailable ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                    <span>{isAr ? `جاهز للتوصيل أو الاستلام من المعرض (${maxStock} متوفر)` : `Ready for delivery or showroom pickup (${maxStock} available)`}</span>
                  </>
                ) : (
                  <>
                    <Package className="w-4 h-4 text-rose-500 shrink-0" />
                    <span>{isAr ? 'يمكنك الاستفسار عبر واتساب عن موعد التوفر القادم' : 'Contact us via WhatsApp for restock availability'}</span>
                  </>
                )}
              </div>

              <p className="text-sm leading-7 text-slate-600 dark:text-slate-300 whitespace-pre-line">
                {localizedDescription}
              </p>

              {/* Trust Highlights */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-3">
                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/60 flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-amber-500 shrink-0" />
                  <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200">{isAr ? 'ضمان معتمد' : 'Official Warranty'}</span>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/60 flex items-center gap-2">
                  <Truck className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200">{isAr ? 'توصيل بالبحرين' : 'Bahrain Delivery'}</span>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/60 flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-blue-500 shrink-0" />
                  <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200">{isAr ? 'كاش / BenefitPay' : 'Cash / BenefitPay'}</span>
                </div>
              </div>
            </div>

            {/* Quantity & Actions */}
            <div className="border-t border-slate-100 dark:border-slate-800 pt-5 space-y-3">
              {isAvailable && (
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                    {isAr ? 'الكمية المطلوبة' : 'Quantity'}
                  </span>
                  <div className="flex items-center gap-2 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
                    <button
                      type="button"
                      onClick={() => setQuantity(q => Math.max(1, q - 1))}
                      className="min-w-[44px] min-h-[44px] rounded-lg bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 flex items-center justify-center hover:bg-amber-500 hover:text-slate-950 transition shadow-xs"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-8 text-center text-sm font-black text-slate-900 dark:text-white">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => setQuantity(q => Math.min(maxStock, q + 1))}
                      className="min-w-[44px] min-h-[44px] rounded-lg bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 flex items-center justify-center hover:bg-amber-500 hover:text-slate-950 transition shadow-xs"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-2.5">
                <button
                  type="button"
                  onClick={handleAddToCartClick}
                  disabled={!isAvailable}
                  className="flex-1 py-3 px-5 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs sm:text-sm transition shadow-lg shadow-amber-500/20 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>
                    {isAr
                      ? `أضف للسلة (${formatCurrency(product.salePrice * quantity)})`
                      : `Add to Cart (${formatCurrency(product.salePrice * quantity)})`}
                  </span>
                </button>

                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="py-3 px-4 rounded-2xl bg-emerald-500/15 hover:bg-emerald-500 text-emerald-700 dark:text-emerald-400 hover:text-white border border-emerald-500/30 font-bold text-xs sm:text-sm transition flex items-center justify-center gap-2"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>{isAr ? 'واتساب' : 'WhatsApp'}</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProductQuickViewModal;
