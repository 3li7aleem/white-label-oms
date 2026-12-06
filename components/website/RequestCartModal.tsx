import React, { useState, useMemo, useEffect } from 'react';
import { useAppContext } from '../../contexts/AppContext';
import { useTranslation } from '../../contexts/LanguageContext';
import { useStoreConfig } from '../../contexts/StoreConfigContext';
import { evaluateCartPricing } from '../../lib/pricingEngine';
import { OrderItem } from '../../types';
import { StorageImage } from '../StorageImage';
import { X, ShoppingBag, Truck, Store, Banknote, Smartphone, CheckCircle2, MessageCircle, AlertCircle, Ticket } from 'lucide-react';
import { getProductName } from '../../src/utils/productDescriptions';

interface RequestCartModalProps {
  cart: { [productId: string]: number };
  onClose: () => void;
  onSubmit: (payload: {
    items: OrderItem[];
    customerName: string;
    customerPhone: string;
    customerAddress: string;
    paymentMethod: 'Cash' | 'BenefitPay';
    deliveryFee: number;
  }) => Promise<{ orderId: string; orderNumber: string }>;
  setCart: React.Dispatch<React.SetStateAction<{ [productId: string]: number }>>;
}

const RequestCartModal: React.FC<RequestCartModalProps> = ({ cart, onClose, onSubmit, setCart }) => {
  const { products } = useAppContext();
  const { formatCurrency, language } = useTranslation();
  const { activeStoreConfig, promotions, coupons, incrementCouponUsage } = useStoreConfig();
  const isAr = language === 'ar';

  const enabledZones = useMemo(
    () => (activeStoreConfig.delivery?.zones || []).filter(z => z.enabled),
    [activeStoreConfig.delivery?.zones]
  );

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [couponInput, setCouponInput] = useState('');
  const [appliedCouponCode, setAppliedCouponCode] = useState('');
  const [deliveryMethod, setDeliveryMethod] = useState<'delivery' | 'pickup'>(
    activeStoreConfig.delivery?.deliveryEnabled === false ? 'pickup' : 'delivery'
  );
  const [selectedZoneId, setSelectedZoneId] = useState<string>(enabledZones[0]?.id || '');
  const [paymentMethod, setPaymentMethod] = useState<'Cash' | 'BenefitPay'>(
    activeStoreConfig.payment?.cashOnDeliveryEnabled === false && activeStoreConfig.payment?.benefitPayEnabled
      ? 'BenefitPay'
      : 'Cash'
  );
  const [addressFlat, setAddressFlat] = useState('');
  const [addressBuilding, setAddressBuilding] = useState('');
  const [addressRoad, setAddressRoad] = useState('');
  const [addressBlock, setAddressBlock] = useState('');
  const [addressArea, setAddressArea] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<{ orderNumber: string; total: number } | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, isSubmitting]);

  const cartItems = useMemo(() => {
    return Object.entries(cart)
      .map(([productId, quantity]) => {
        const product = products.find(p => p.id === productId);
        if (!product) return null;
        return { product, quantity };
      })
      .filter((x): x is { product: NonNullable<typeof x>['product']; quantity: number } => Boolean(x));
  }, [cart, products]);

  const cartPricing = useMemo(() => {
    return evaluateCartPricing({
      items: cartItems,
      promotions,
      coupons,
      couponCode: appliedCouponCode,
      financial: activeStoreConfig.financial,
    });
  }, [cartItems, promotions, coupons, appliedCouponCode, activeStoreConfig.financial]);

  const subtotal = cartPricing.netSubtotal;

  const selectedZone = useMemo(
    () => enabledZones.find(z => z.id === selectedZoneId) || enabledZones[0] || null,
    [enabledZones, selectedZoneId]
  );

  const deliveryFee = useMemo(() => {
    if (deliveryMethod !== 'delivery') return 0;
    const freeEnabled = activeStoreConfig.delivery?.freeDeliveryEnabled ?? true;
    const freeThreshold = Number(activeStoreConfig.delivery?.freeDeliveryThreshold) || 0;
    if (freeEnabled && subtotal >= freeThreshold) return 0;
    if (selectedZone) return Number(selectedZone.fee) || 0;
    return Number(activeStoreConfig.delivery?.defaultDeliveryFee) || 0;
  }, [deliveryMethod, activeStoreConfig.delivery, subtotal, selectedZone]);
  const grandTotal = subtotal + deliveryFee;

  const handleQuantityChange = (productId: string, newQuantity: number) => {
    setCart(prevCart => {
      if (newQuantity <= 0) {
        const { [productId]: _, ...rest } = prevCart;
        return rest;
      }
      return { ...prevCart, [productId]: newQuantity };
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (cartItems.length === 0) {
      setErrorMsg(isAr ? 'السلة فارغة.' : 'Your cart is empty.');
      return;
    }
    const minOrder = Number(activeStoreConfig.delivery?.minOrderAmount) || 0;
    if (minOrder > 0 && subtotal < minOrder) {
      setErrorMsg(isAr ? `الحد الأدنى للطلب هو ${formatCurrency(minOrder)}.` : `Minimum order amount is ${formatCurrency(minOrder)}.`);
      return;
    }
    if (!customerName.trim() || !customerPhone.trim()) {
      setErrorMsg(isAr ? 'يرجى إدخال الاسم ورقم الهاتف للتواصل.' : 'Please enter your name and phone number.');
      return;
    }

    let combinedAddress = isAr ? 'استلام من المعرض — سوق واقف، مدينة حمد' : 'Showroom Pickup — Souq Waqif, Hamad Town';
    if (deliveryMethod === 'delivery') {
      const parts = [
        addressFlat.trim() ? `${isAr ? 'شقة/منزل' : 'Flat/Home'} ${addressFlat.trim()}` : '',
        addressBuilding.trim() ? `${isAr ? 'مبنى' : 'Bldg'} ${addressBuilding.trim()}` : '',
        addressRoad.trim() ? `${isAr ? 'طريق' : 'Road'} ${addressRoad.trim()}` : '',
        addressBlock.trim() ? `${isAr ? 'مجمع' : 'Block'} ${addressBlock.trim()}` : '',
        addressArea.trim() ? `${isAr ? 'المنطقة' : 'Area'}: ${addressArea.trim()}` : '',
      ].filter(Boolean);
      if (parts.length === 0) {
        setErrorMsg(isAr ? 'يرجى إدخال تفاصيل عنوان التوصيل أو اختيار الاستلام من المعرض.' : 'Please enter delivery address details or choose showroom pickup.');
        return;
      }
      combinedAddress = parts.join('، ');
    }

    const itemsToSubmit: OrderItem[] = cartPricing.lineItems.map(item => ({
      productId: item.product.id,
      name: item.product.name,
      quantity: item.quantity,
      price: item.unitFinalPrice,
    }));

    setIsSubmitting(true);
    try {
      const res = await onSubmit({
        items: itemsToSubmit,
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        customerAddress: combinedAddress,
        paymentMethod,
        deliveryFee,
      });
      if (cartPricing.appliedCoupon) {
        void incrementCouponUsage(cartPricing.appliedCoupon.id);
      }
      setConfirmedOrder({ orderNumber: res.orderNumber, total: grandTotal });
    } catch (error: any) {
      console.error('Failed to submit storefront order:', error);
      setErrorMsg(error?.message || (isAr ? 'تعذر إرسال الطلب حالياً. يرجى المحاولة مرة أخرى.' : 'Failed to submit order. Please try again.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const whatsappConfirmHref = confirmedOrder
    ? `https://wa.me/973[رقم الهاتف]?text=${encodeURIComponent(
        isAr
          ? `السلام عليكم متجرنا، أرسلت طلبًا من المتجر الإلكتروني برقم ${confirmedOrder.orderNumber} باسم ${customerName} (${customerPhone}) بقيمة ${formatCurrency(confirmedOrder.total)}، وبانتظار المراجعة والتأكيد.`
          : `Hello Your Company, I submitted Online Store request ${confirmedOrder.orderNumber} (${customerName}, ${customerPhone}) totaling ${formatCurrency(confirmedOrder.total)}. It is awaiting review and confirmation.`
      )}`
    : '';

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs z-[80] flex justify-center items-center p-2 sm:p-4 overflow-y-auto"
      onClick={() => !isSubmitting && onClose()}
      aria-modal="true"
      role="dialog"
    >
      <div
        className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-2xl border border-slate-200 dark:border-slate-800 max-h-[92vh] flex flex-col overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex justify-between items-center px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/40 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
              <ShoppingBag className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                {confirmedOrder
                  ? (isAr ? 'تم استلام طلبك بنجاح!' : 'Order Received Successfully!')
                  : (isAr ? 'سلة التسوق وإتمام الطلب' : 'Shopping Cart & Checkout')}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {isAr ? 'متجرنا — مملكة البحرين' : 'Your Company — Bahrain'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? 'إغلاق السلة' : 'Close cart'}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {confirmedOrder ? (
          <div className="p-6 sm:p-8 text-center space-y-5 overflow-y-auto">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <CheckCircle2 className="w-9 h-9" />
            </div>
            <div className="space-y-1.5">
              <h4 className="text-xl font-black text-slate-900 dark:text-white">
                {isAr ? 'شكراً لتسوقك من متجرنا!' : 'Thank you for shopping with Your Company!'}
              </h4>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                {isAr
                  ? 'وصل طلبك مباشرة إلى فريق المبيعات وسنتواصل معك قريباً لتأكيد التجهيز والتوصيل.'
                  : 'Your order has been received by our sales team and we will contact you shortly.'}
              </p>
            </div>
            <div className="inline-flex flex-col items-center px-6 py-3.5 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
              <span className="text-[11px] font-bold text-slate-500">{isAr ? 'رقم الطلب المرجعي' : 'Order Reference'}</span>
              <span dir="ltr" className="text-2xl font-mono font-black text-amber-600 dark:text-amber-400 mt-0.5">
                {confirmedOrder.orderNumber}
              </span>
              <span className="text-xs font-bold text-slate-700 dark:text-slate-200 mt-1">
                {isAr ? 'الإجمالي:' : 'Total:'} {formatCurrency(confirmedOrder.total)}
              </span>
            </div>
            <div className="flex flex-wrap justify-center gap-2.5 pt-2">
              <a
                href={whatsappConfirmHref}
                target="_blank"
                rel="noopener noreferrer"
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-2 shadow-md transition"
              >
                <MessageCircle className="w-4 h-4" />
                <span>{isAr ? 'تأكيد الطلب عبر واتساب' : 'Confirm via WhatsApp'}</span>
              </a>
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-amber-500 text-white dark:text-slate-950 font-black text-xs cursor-pointer"
              >
                {isAr ? 'متابعة التسوق' : 'Continue Shopping'}
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
            <div className="p-5 space-y-5 overflow-y-auto flex-1">
              {errorMsg && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-bold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {/* Cart Items */}
              {cartItems.length === 0 ? (
                <p className="text-center text-sm text-slate-500 py-8">
                  {isAr ? 'سلة التسوق فارغة حالياً.' : 'Your shopping cart is empty.'}
                </p>
              ) : (
                <div className="space-y-2.5">
                  {cartItems.map(({ product, quantity }) => (
                    <div
                      key={product.id}
                      className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <StorageImage
                          src={product.imageUrl || ''}
                          alt={getProductName(product, isAr ? 'ar' : 'en')}
                          className="w-12 h-12 rounded-xl object-cover shrink-0 border border-slate-200 dark:border-slate-700"
                        />
                        <div className="min-w-0 flex-1">
                          <p dir="auto" className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white line-clamp-2 break-words leading-snug text-start">
                            {getProductName(product, isAr ? 'ar' : 'en')}
                          </p>
                          <p className="text-xs font-mono font-bold text-amber-600 dark:text-amber-400 mt-0.5">
                            {formatCurrency(product.salePrice)}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleQuantityChange(product.id, quantity - 1)}
                          aria-label={isAr ? 'إنقاص الكمية' : 'Decrease quantity'}
                          className="min-w-[44px] min-h-[44px] rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-black text-sm flex items-center justify-center cursor-pointer"
                        >
                          −
                        </button>
                        <span className="w-7 text-center font-mono font-black text-xs">{quantity}</span>
                        <button
                          type="button"
                          onClick={() => handleQuantityChange(product.id, quantity + 1)}
                          aria-label={isAr ? 'زيادة الكمية' : 'Increase quantity'}
                          className="min-w-[44px] min-h-[44px] rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-black text-sm flex items-center justify-center cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {cartItems.length > 0 && (
                <>
                  {/* Customer Info */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <div>
                      <label className="block mb-1 text-xs font-bold text-slate-700 dark:text-slate-300">
                        {isAr ? 'الاسم الكامل' : 'Full Name'} <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={customerName}
                        onChange={e => setCustomerName(e.target.value)}
                        placeholder={isAr ? 'الاسم' : 'Your name'}
                        className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none focus:border-amber-500"
                        required
                      />
                    </div>
                    <div>
                      <label className="block mb-1 text-xs font-bold text-slate-700 dark:text-slate-300">
                        {isAr ? 'رقم الهاتف / واتساب' : 'Phone / WhatsApp'} <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="tel"
                        dir="ltr"
                        value={customerPhone}
                        onChange={e => setCustomerPhone(e.target.value)}
                        placeholder="3XXXXXXX"
                        className="w-full px-3 py-2 text-sm font-mono rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none focus:border-amber-500"
                        required
                      />
                    </div>
                  </div>

                  {/* Delivery & Payment Method */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block mb-1.5 text-xs font-bold text-slate-700 dark:text-slate-300">
                        {isAr ? 'طريقة الاستلام' : 'Fulfillment'}
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        {activeStoreConfig.delivery?.deliveryEnabled !== false && (
                          <button
                            type="button"
                            onClick={() => setDeliveryMethod('delivery')}
                            className={`p-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition ${
                              deliveryMethod === 'delivery'
                                ? 'bg-amber-500/15 border-amber-500 text-amber-700 dark:text-amber-300'
                                : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            <Truck className="w-3.5 h-3.5" />
                            <span>
                              {deliveryFee === 0
                                ? (isAr ? 'توصيل مجاني' : 'Free Delivery')
                                : (isAr ? `توصيل (${formatCurrency(deliveryFee)})` : `Delivery (${formatCurrency(deliveryFee)})`)}
                            </span>
                          </button>
                        )}
                        {activeStoreConfig.delivery?.showroomPickupEnabled !== false && (
                          <button
                            type="button"
                            onClick={() => setDeliveryMethod('pickup')}
                            className={`p-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition ${
                              deliveryMethod === 'pickup'
                                ? 'bg-amber-500/15 border-amber-500 text-amber-700 dark:text-amber-300'
                                : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            <Store className="w-3.5 h-3.5" />
                            <span>{isAr ? 'استلام بالمعرض' : 'Pickup'}</span>
                          </button>
                        )}
                      </div>
                    </div>

                    <div>
                      <label className="block mb-1.5 text-xs font-bold text-slate-700 dark:text-slate-300">
                        {isAr ? 'طريقة الدفع' : 'Payment Method'}
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setPaymentMethod('Cash')}
                          className={`p-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition ${
                            paymentMethod === 'Cash'
                              ? 'bg-emerald-500/15 border-emerald-500 text-emerald-700 dark:text-emerald-300'
                              : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          <Banknote className="w-3.5 h-3.5" />
                          <span>{isAr ? 'عند الاستلام' : 'Cash'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setPaymentMethod('BenefitPay')}
                          className={`p-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition ${
                            paymentMethod === 'BenefitPay'
                              ? 'bg-emerald-500/15 border-emerald-500 text-emerald-700 dark:text-emerald-300'
                              : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          <Smartphone className="w-3.5 h-3.5" />
                          <span>BenefitPay</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Bahrain Address */}
                  {deliveryMethod === 'delivery' && (
                    <div className="space-y-2.5 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-700/60">
                      <div className="flex items-center justify-between gap-2">
                        <span className="block text-xs font-black text-slate-700 dark:text-slate-200">
                          {isAr ? 'تفاصيل عنوان التوصيل (البحرين)' : 'Delivery Address (Bahrain)'}
                        </span>
                        {selectedZone && (
                          <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                            {isAr ? selectedZone.estimatedTimeAr : selectedZone.estimatedTimeEn}
                          </span>
                        )}
                      </div>
                      {enabledZones.length > 0 && (
                        <select
                          value={selectedZoneId}
                          onChange={e => setSelectedZoneId(e.target.value)}
                          className="w-full px-3 py-2 text-xs font-bold rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 outline-none focus:border-amber-500"
                        >
                          {enabledZones.map(z => (
                            <option key={z.id} value={z.id}>
                              {isAr ? z.nameAr : z.nameEn} — {z.fee === 0 ? (isAr ? 'مجاني' : 'Free') : formatCurrency(z.fee)}
                            </option>
                          ))}
                        </select>
                      )}
                      <div className="grid grid-cols-2 gap-2.5">
                        <input
                          type="text"
                          value={addressFlat}
                          onChange={e => setAddressFlat(e.target.value)}
                          placeholder={isAr ? 'شقة / منزل' : 'Flat / House'}
                          className="px-3 py-2 text-xs rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 outline-none focus:border-amber-500"
                        />
                        <input
                          type="text"
                          value={addressBuilding}
                          onChange={e => setAddressBuilding(e.target.value)}
                          placeholder={isAr ? 'مبنى / فيلا' : 'Building'}
                          className="px-3 py-2 text-xs rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 outline-none focus:border-amber-500"
                        />
                      </div>
                      <div className="grid grid-cols-3 gap-2.5">
                        <input
                          type="text"
                          value={addressRoad}
                          onChange={e => setAddressRoad(e.target.value)}
                          placeholder={isAr ? 'طريق' : 'Road'}
                          className="px-3 py-2 text-xs rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 outline-none focus:border-amber-500"
                        />
                        <input
                          type="text"
                          value={addressBlock}
                          onChange={e => setAddressBlock(e.target.value)}
                          placeholder={isAr ? 'مجمع' : 'Block'}
                          className="px-3 py-2 text-xs rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 outline-none focus:border-amber-500"
                        />
                        <input
                          type="text"
                          value={addressArea}
                          onChange={e => setAddressArea(e.target.value)}
                          placeholder={isAr ? 'المنطقة *' : 'Area *'}
                          className="px-3 py-2 text-xs rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 outline-none focus:border-amber-500"
                          required
                        />
                      </div>
                    </div>
                  )}

                  {/* Coupon Code Input */}
                  <div className="space-y-1.5">
                    <div className="flex gap-2">
                      <div className="relative flex-1">
                        <Ticket className="w-3.5 h-3.5 absolute top-1/2 -translate-y-1/2 left-3 rtl:left-auto rtl:right-3 text-slate-400" />
                        <input
                          type="text"
                          dir="ltr"
                          value={couponInput}
                          onChange={e => setCouponInput(e.target.value.toUpperCase())}
                          placeholder={isAr ? 'كود الخصم (اختياري)' : 'Coupon code (optional)'}
                          className="w-full pl-9 pr-3 rtl:pl-3 rtl:pr-9 py-2 text-xs font-mono uppercase rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none focus:border-amber-500"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => setAppliedCouponCode(couponInput.trim().toUpperCase())}
                        className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-amber-500 text-white dark:text-slate-950 font-bold text-xs shrink-0 cursor-pointer"
                      >
                        {isAr ? 'تطبيق' : 'Apply'}
                      </button>
                    </div>
                    {cartPricing.couponError && appliedCouponCode && (
                      <p className="text-[11px] font-bold text-rose-500">{cartPricing.couponError}</p>
                    )}
                    {cartPricing.appliedCoupon && (
                      <p className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                        {isAr
                          ? `تم تطبيق الكوبون ${cartPricing.appliedCoupon.code} — خصم ${formatCurrency(cartPricing.couponDiscount)}`
                          : `Coupon ${cartPricing.appliedCoupon.code} applied — saved ${formatCurrency(cartPricing.couponDiscount)}`}
                      </p>
                    )}
                  </div>

                  {/* Order Totals Summary */}
                  <div className="p-3.5 rounded-xl bg-slate-900 text-white flex items-center justify-between text-xs">
                    <div className="space-y-0.5">
                      <span className="text-slate-400 block">
                        {isAr ? `المجموع الفرعي: ${formatCurrency(subtotal)}` : `Subtotal: ${formatCurrency(subtotal)}`}
                        {cartPricing.totalDiscount > 0
                          ? (isAr ? ` (وفّرت ${formatCurrency(cartPricing.totalDiscount)})` : ` (Saved ${formatCurrency(cartPricing.totalDiscount)})`)
                          : ''}
                        {deliveryMethod === 'delivery'
                          ? (deliveryFee === 0
                              ? (isAr ? ' • التوصيل: مجاني' : ' • Delivery: Free')
                              : (isAr ? ` • التوصيل: ${formatCurrency(deliveryFee)}` : ` • Delivery: ${formatCurrency(deliveryFee)}`))
                          : ''}
                      </span>
                      <span className="text-[11px] text-amber-300 font-bold">
                        {isAr ? 'سيصل طلبك مباشرة إلى نظام مبيعات متجرنا' : 'Order sent directly to Your Company Sales'}
                      </span>
                    </div>
                    <div className="text-end">
                      <span className="text-[10px] text-slate-400 block">{isAr ? 'الإجمالي' : 'Total'}</span>
                      <span className="text-lg font-mono font-black text-amber-400">{formatCurrency(grandTotal)}</span>
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Footer */}
            <div className="flex items-center justify-end gap-2.5 px-5 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/40 shrink-0">
              <button
                onClick={onClose}
                type="button"
                disabled={isSubmitting}
                className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer"
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
              {cartItems.length > 0 && (
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs shadow-md disabled:opacity-50 cursor-pointer"
                >
                  {isSubmitting
                    ? (isAr ? 'جاري إرسال الطلب...' : 'Placing Order...')
                    : (isAr ? 'تأكيد وإرسال الطلب' : 'Confirm & Place Order')}
                </button>
              )}
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export default RequestCartModal;
