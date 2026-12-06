import { Order, Product } from '../types';
import { shiftBahrainDateString } from './utils';

/**
 * Formats Arabic counts with proper grammatical agreement (singular / dual / plural).
 */
export function formatArabicCount(
  count: number,
  singular: string,
  dual: string,
  plural: string,
  accusativeSingular?: string
): string {
  const n = Math.max(0, Math.floor(Number(count) || 0));
  if (n === 0) return `0 ${plural}`;
  if (n === 1) return `1 ${singular}`;
  if (n === 2) return dual;
  if (n <= 10) return `${n} ${plural}`;
  return `${n} ${accusativeSingular || singular}`;
}

const STATUS_LABELS_AR: Record<string, string> = {
  Completed: 'مكتملة',
  Pending: 'قيد الانتظار',
  Processing: 'قيد التجهيز',
  Shipped: 'تم الشحن',
  Delivered: 'تم التوصيل',
  'Out for Delivery': 'في الطريق للتوصيل',
  Cancelled: 'ملغاة',
  Draft: 'مسودة',
  Sent: 'مُرسل للعميل',
  Accepted: 'مقبول',
  Rejected: 'مرفوض',
  Converted: 'محوّل لفاتورة',
  Expired: 'منتهي الصلاحية',
  'In Progress': 'قيد الفحص والإصلاح',
  Ready: 'جاهز للاستلام',
};

export function translateStatusLabel(status: string, isAr: boolean): string {
  if (!isAr) return status;
  return STATUS_LABELS_AR[status] || status;
}

const CATEGORY_LABELS_AR: Record<string, string> = {
  'Built-in Appliances': 'أجهزة مدمجة (Built-in)',
  Sinks: 'أحواض المطابخ',
  'Accessories & Hinges': 'إكسسوارات ومفصلات',
  Ovens: 'أفران',
  Hobs: 'مسطحات غاز وكهرباء',
  Hoods: 'شفاطات',
  Microwaves: 'ميكروويف',
  Other: 'أخرى',
};

export function translateCategoryLabel(category: string, isAr: boolean): string {
  if (!category) return isAr ? 'غير مصنف' : 'Uncategorized';
  if (!isAr) return category;
  return CATEGORY_LABELS_AR[category] || category;
}

export function computeWarrantyEndDate(
  purchaseDateIso: string,
  warrantyMonths?: number
): string | null {
  if (!warrantyMonths || warrantyMonths <= 0 || !purchaseDateIso) return null;
  return shiftBahrainDateString(purchaseDateIso.slice(0, 10), warrantyMonths, 'month');
}

export interface WarrantyLookupResult {
  order: Order;
  item: Order['items'][number];
  product?: Product;
  warrantyEndDate: string | null;
  isUnderWarranty: boolean;
}

/**
 * Looks up a sold order line by serial number (exact or partial) or order number,
 * returning warranty end date and active warranty validity.
 */
export function findWarrantyBySerialOrOrder(
  orders: Order[],
  products: Product[],
  rawQuery: string
): WarrantyLookupResult | null {
  const query = rawQuery.trim().toLowerCase();
  if (!query) return null;

  const sortedOrders = [...orders].sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
  );

  for (const order of sortedOrders) {
    if (order.status === 'Cancelled') continue;
    const isOrderMatch = (order.orderNumber || '').toLowerCase() === query;

    for (const item of order.items || []) {
      const sn = (item.serialNumber || '').trim().toLowerCase();
      const matchesSerial = sn && (sn === query || sn.includes(query));
      if (!matchesSerial && !isOrderMatch) continue;

      const product = products.find(p => p.id === item.productId);
      const warrantyMonths = item.warrantyMonths ?? product?.warrantyMonths ?? 0;
      const warrantyEndDate =
        item.warrantyEndDate || computeWarrantyEndDate(order.date, warrantyMonths);

      const isUnderWarranty = warrantyEndDate
        ? new Date(`${warrantyEndDate}T23:59:59`).getTime() >= Date.now()
        : false;

      return {
        order,
        item,
        product,
        warrantyEndDate,
        isUnderWarranty,
      };
    }
  }

  return null;
}
