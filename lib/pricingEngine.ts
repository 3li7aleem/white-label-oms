import type { Product, Promotion, Coupon, ProductBundle, StoreConfigData } from '../types';

export interface ProductPricingResult {
  originalPrice: number;
  finalPrice: number;
  savingsAmount: number;
  savingsPercent: number;
  appliedPromotions: Promotion[];
  countdownEndDate: string | null;
  cost: number;
  profitMarginPercent: number;
  belowCost: boolean;
  belowMinMargin: boolean;
}

export interface BundleEvaluationResult {
  originalPrice: number;
  bundlePrice: number;
  savingsAmount: number;
  savingsPercent: number;
  totalCost: number;
  profit: number;
  profitMarginPercent: number;
  availableStock: number;
  belowCost: boolean;
  belowMinMargin: boolean;
  missingComponents: string[];
}

export interface CartPricingInput {
  items: Array<{ product: Product; quantity: number }>;
  promotions: Promotion[];
  coupons?: Coupon[];
  couponCode?: string;
  isFirstOrder?: boolean;
  financial?: Partial<StoreConfigData['financial']>;
  now?: Date;
}

export interface CartPricingResult {
  rawSubtotal: number;
  promoDiscount: number;
  subtotalAfterPromos: number;
  couponDiscount: number;
  appliedCoupon: Coupon | null;
  couponError: string | null;
  totalDiscount: number;
  netSubtotal: number;
  totalCost: number;
  netProfit: number;
  profitMarginPercent: number;
  belowCost: boolean;
  belowMinMargin: boolean;
  appliedPromotionIds: string[];
  lineItems: Array<{
    product: Product;
    quantity: number;
    unitOriginalPrice: number;
    unitFinalPrice: number;
    lineDiscount: number;
    lineTotal: number;
  }>;
}

const round3 = (n: number) => Math.round((Number(n) || 0) * 1000) / 1000;

export function isWithinSchedule(startDate?: string, endDate?: string, now: Date = new Date()): boolean {
  const nowMs = now.getTime();
  if (startDate) {
    const startMs = new Date(startDate).getTime();
    if (Number.isFinite(startMs) && nowMs < startMs) return false;
  }
  if (endDate) {
    const endMs = new Date(endDate).getTime();
    if (Number.isFinite(endMs) && nowMs > endMs) return false;
  }
  return true;
}

export function doesPromotionMatchProduct(promo: Promotion, product: Product): boolean {
  if (!promo.active) return false;
  if (promo.scope === 'all') return true;
  if (promo.scope === 'category') {
    return Boolean(promo.category && product.category && promo.category.trim().toLowerCase() === product.category.trim().toLowerCase());
  }
  if (promo.scope === 'product' || promo.scope === 'products') {
    return Array.isArray(promo.productIds) && promo.productIds.includes(product.id);
  }
  return false;
}

export function getProductPricing(
  product: Product,
  promotions: Promotion[] = [],
  now: Date = new Date(),
  minProfitMarginPercent: number = 10
): ProductPricingResult {
  const originalPrice = Math.max(0, Number(product.salePrice) || 0);
  const cost = Math.max(0, Number(product.purchasePrice) || 0);

  const matching = promotions
    .filter(p => doesPromotionMatchProduct(p, product) && isWithinSchedule(p.startDate, p.endDate, now))
    .sort((a, b) => (Number(b.priority) || 0) - (Number(a.priority) || 0));

  let currentPrice = originalPrice;
  const appliedPromotions: Promotion[] = [];

  for (const promo of matching) {
    if (appliedPromotions.length > 0 && !promo.stackable) continue;
    if (appliedPromotions.length > 0 && !appliedPromotions[0].stackable) break;

    let discount = 0;
    if (promo.discountType === 'percentage') {
      discount = currentPrice * (Math.min(100, Math.max(0, Number(promo.discountValue) || 0)) / 100);
    } else {
      discount = Math.max(0, Number(promo.discountValue) || 0);
    }
    if (promo.maxDiscountAmount && promo.maxDiscountAmount > 0) {
      discount = Math.min(discount, promo.maxDiscountAmount);
    }
    discount = Math.min(currentPrice, discount);

    if (discount > 0) {
      currentPrice = round3(Math.max(0, currentPrice - discount));
      appliedPromotions.push(promo);
      if (!promo.stackable) break;
    }
  }

  const finalPrice = round3(currentPrice);
  const savingsAmount = round3(Math.max(0, originalPrice - finalPrice));
  const savingsPercent = originalPrice > 0 ? Math.round((savingsAmount / originalPrice) * 100) : 0;
  const countdownPromo = appliedPromotions.find(p => p.showCountdown && p.endDate);
  const profit = round3(finalPrice - cost);
  const profitMarginPercent = finalPrice > 0 ? round3((profit / finalPrice) * 100) : 0;

  return {
    originalPrice,
    finalPrice,
    savingsAmount,
    savingsPercent,
    appliedPromotions,
    countdownEndDate: countdownPromo?.endDate || null,
    cost,
    profitMarginPercent,
    belowCost: cost > 0 && finalPrice < cost,
    belowMinMargin: cost > 0 && profitMarginPercent < minProfitMarginPercent,
  };
}

export function evaluateBundle(
  bundle: ProductBundle,
  products: Product[],
  minProfitMarginPercent: number = 10
): BundleEvaluationResult {
  let originalPrice = 0;
  let totalCost = 0;
  let availableStock = Infinity;
  const missingComponents: string[] = [];

  for (const comp of bundle.items || []) {
    const qty = Math.max(1, Number(comp.quantity) || 1);
    const product = products.find(p => p.id === comp.productId);
    if (!product) {
      missingComponents.push(comp.productId);
      availableStock = 0;
      continue;
    }
    originalPrice += (Number(product.salePrice) || 0) * qty;
    totalCost += (Number(product.purchasePrice) || 0) * qty;
    const possible = Math.floor(Math.max(0, Number(product.stock) || 0) / qty);
    availableStock = Math.min(availableStock, possible);
  }

  if (!Number.isFinite(availableStock)) availableStock = 0;
  originalPrice = round3(originalPrice);
  totalCost = round3(totalCost);
  const bundlePrice = round3(Math.max(0, Number(bundle.bundlePrice) || 0));
  const savingsAmount = round3(Math.max(0, originalPrice - bundlePrice));
  const savingsPercent = originalPrice > 0 ? Math.round((savingsAmount / originalPrice) * 100) : 0;
  const profit = round3(bundlePrice - totalCost);
  const profitMarginPercent = bundlePrice > 0 ? round3((profit / bundlePrice) * 100) : 0;

  return {
    originalPrice,
    bundlePrice,
    savingsAmount,
    savingsPercent,
    totalCost,
    profit,
    profitMarginPercent,
    availableStock,
    belowCost: totalCost > 0 && bundlePrice < totalCost,
    belowMinMargin: totalCost > 0 && profitMarginPercent < minProfitMarginPercent,
    missingComponents,
  };
}

export function evaluateCartPricing(input: CartPricingInput): CartPricingResult {
  const now = input.now || new Date();
  const minMargin = input.financial?.minProfitMarginPercent ?? 10;
  const appliedPromoIdSet = new Set<string>();

  let rawSubtotal = 0;
  let subtotalAfterPromos = 0;
  let totalCost = 0;
  let totalQty = 0;

  const lineItems = input.items.map(({ product, quantity }) => {
    const qty = Math.max(0, Number(quantity) || 0);
    const pricing = getProductPricing(product, input.promotions, now, minMargin);
    pricing.appliedPromotions.forEach(p => appliedPromoIdSet.add(p.id));
    const lineRaw = round3(pricing.originalPrice * qty);
    const lineTotal = round3(pricing.finalPrice * qty);
    const lineDiscount = round3(Math.max(0, lineRaw - lineTotal));

    rawSubtotal += lineRaw;
    subtotalAfterPromos += lineTotal;
    totalCost += round3(pricing.cost * qty);
    totalQty += qty;

    return {
      product,
      quantity: qty,
      unitOriginalPrice: pricing.originalPrice,
      unitFinalPrice: pricing.finalPrice,
      lineDiscount,
      lineTotal,
    };
  });

  rawSubtotal = round3(rawSubtotal);
  subtotalAfterPromos = round3(subtotalAfterPromos);
  totalCost = round3(totalCost);
  const promoDiscount = round3(Math.max(0, rawSubtotal - subtotalAfterPromos));

  let couponDiscount = 0;
  let appliedCoupon: Coupon | null = null;
  let couponError: string | null = null;

  const normalizedCode = (input.couponCode || '').trim().toUpperCase();
  if (normalizedCode) {
    const match = (input.coupons || []).find(c => c.code.trim().toUpperCase() === normalizedCode);
    if (!match || !match.active) {
      couponError = 'كود الخصم غير صالح أو غير مفعّل.';
    } else if (!isWithinSchedule(match.startDate, match.endDate, now)) {
      couponError = 'انتهت صلاحية كود الخصم أو لم يبدأ بعد.';
    } else if (match.usageLimit && match.usageLimit > 0 && (match.usedCount || 0) >= match.usageLimit) {
      couponError = 'تم استنفاد الحد الأقصى لاستخدام هذا الكوبون.';
    } else if (promoDiscount > 0 && !match.stackable) {
      couponError = 'لا يمكن الجمع بين هذا الكوبون والعروض الحالية.';
    } else if (match.minOrderAmount && subtotalAfterPromos < match.minOrderAmount) {
      couponError = `الحد الأدنى لتطبيق الكوبون هو ${match.minOrderAmount.toFixed(2)} د.ب.`;
    } else if (match.type === 'first_order' && input.isFirstOrder === false) {
      couponError = 'هذا الكوبون مخصص للطلب الأول فقط.';
    } else if (match.type === 'quantity_tier' && match.minQuantity && totalQty < match.minQuantity) {
      couponError = `يتطلب الكوبون شراء ${match.minQuantity} قطع على الأقل.`;
    } else {
      let computed = 0;
      if (match.type === 'percentage' || match.type === 'first_order' || match.type === 'quantity_tier') {
        computed = subtotalAfterPromos * (Math.min(100, Math.max(0, Number(match.discountValue) || 0)) / 100);
      } else if (match.type === 'fixed') {
        computed = Math.max(0, Number(match.discountValue) || 0);
      } else if (match.type === 'bogo') {
        const buy = Math.max(1, Number(match.buyQuantity) || 1);
        const free = Math.max(1, Number(match.getFreeQuantity) || 1);
        const groupSize = buy + free;
        const expandedUnitPrices: number[] = [];
        lineItems.forEach(li => {
          for (let i = 0; i < li.quantity; i++) expandedUnitPrices.push(li.unitFinalPrice);
        });
        expandedUnitPrices.sort((a, b) => a - b); // cheapest items free
        const freeItemsCount = Math.floor(expandedUnitPrices.length / groupSize) * free;
        for (let i = 0; i < freeItemsCount; i++) {
          computed += expandedUnitPrices[i] || 0;
        }
      }

      if (match.maxDiscountAmount && match.maxDiscountAmount > 0) {
        computed = Math.min(computed, match.maxDiscountAmount);
      }
      couponDiscount = round3(Math.min(subtotalAfterPromos, Math.max(0, computed)));
      if (couponDiscount > 0) {
        appliedCoupon = match;
      } else if (match.type === 'bogo') {
        couponError = `أضف ${(match.buyQuantity || 1) + (match.getFreeQuantity || 1)} قطع على الأقل لتفعيل العرض.`;
      }
    }
  }

  const totalDiscount = round3(promoDiscount + couponDiscount);
  const netSubtotal = round3(Math.max(0, rawSubtotal - totalDiscount));
  const netProfit = round3(netSubtotal - totalCost);
  const profitMarginPercent = netSubtotal > 0 ? round3((netProfit / netSubtotal) * 100) : 0;

  return {
    rawSubtotal,
    promoDiscount,
    subtotalAfterPromos,
    couponDiscount,
    appliedCoupon,
    couponError,
    totalDiscount,
    netSubtotal,
    totalCost,
    netProfit,
    profitMarginPercent,
    belowCost: totalCost > 0 && netSubtotal < totalCost,
    belowMinMargin: totalCost > 0 && profitMarginPercent < minMargin,
    appliedPromotionIds: Array.from(appliedPromoIdSet),
    lineItems,
  };
}
