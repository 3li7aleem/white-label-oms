import type { Order, Product } from '../types';
import { publishInvoiceShare } from '../src/dataService';

import { getPublicOrigin } from './surfaceMode';
const origin = getPublicOrigin();
const pending = new Map<string, Promise<string>>();

export function shareInvoice(order: Order, products: Product[]): Promise<string> {
  const byId = new Map(products.map(product => [product.id, product]));
  const snapshot = {
    orderNumber: String(order.orderNumber || order.id).slice(0, 120),
    date: order.date,
    subtotal: order.subtotal,
    discount: order.discount,
    total: order.total,
    paymentMethod: order.paymentMethod,
    items: order.items.map((item, index) => ({
      name: String(item.name || byId.get(item.productId)?.name || `Item ${index + 1}`).slice(0, 200),
      quantity: item.quantity,
      price: item.price,
      vatAmount: item.vatAmount || 0
    }))
  };
  const cacheKey = JSON.stringify([order.id, snapshot]);
  const existing = pending.get(cacheKey);
  if (existing) return existing;
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  const token = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
  const publication = publishInvoiceShare(token, snapshot)
    .then(() => `${origin}/?invoice=share#share=${token}`)
    .catch(error => { pending.delete(cacheKey); throw error; });
  pending.set(cacheKey, publication);
  if (pending.size > 100) pending.delete(pending.keys().next().value!);
  return publication;
}
