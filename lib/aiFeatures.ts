import { callGeminiApi, calculateInventoryForecasts } from './aiService';
import type { Product, Order, Customer } from '../types';

/** Small localStorage cache so repeated requests do not use the free AI quota. */
const CACHE_KEY = 'mh_ai_cache_v1';
const CACHE_MAX = 60;
function hash(s: string): string {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return String(h >>> 0);
}
function cacheGet(key: string): string | null {
  try {
    const all = JSON.parse(localStorage.getItem(CACHE_KEY) || '{}');
    const hit = all[key];
    if (hit && Date.now() - hit.t < 24 * 3600 * 1000) return hit.v;
  } catch {}
  return null;
}
function cacheSet(key: string, v: string) {
  try {
    const all = JSON.parse(localStorage.getItem(CACHE_KEY) || '{}');
    all[key] = { t: Date.now(), v };
    const keys = Object.keys(all).sort((a, b) => all[b].t - all[a].t);
    keys.slice(CACHE_MAX).forEach(k => delete all[k]);
    localStorage.setItem(CACHE_KEY, JSON.stringify(all));
  } catch {}
}
async function cachedAsk(kind: string, prompt: string, system: string, force = false): Promise<{ text: string; cached: boolean }> {
  const key = kind + ':' + hash(system + '|' + prompt);
  if (!force) {
    const c = cacheGet(key);
    if (c) return { text: c, cached: true };
  }
  const text = (await callGeminiApi(prompt, { systemInstruction: system, tier: 'fast' })).trim();
  if (!text) throw new Error('لم يصل رد من الذكاء الاصطناعي. حاول مرة أخرى.');
  cacheSet(key, text);
  return { text, cached: false };
}

const KEEP_NAMES = ' اكتب أسماء المنتجات والموديلات تماماً كما وردت في البيانات (حرفاً بحرف) دون ترجمة أو تعريب أو تشكيل.';
const NO_INVENT = 'ممنوع اختلاق أي معلومة: لا تذكر أسعاراً أو مواعيد توصيل أو مدد ضمان أو مواصفات أو خصومات غير موجودة في البيانات المعطاة. إذا لزم رقم غير موجود اكتب [يُحدد من الموظف].';

/** 1. WhatsApp reply draft. Staff must review; nothing is sent automatically. */
export function draftWhatsAppReply(customerMessage: string, context: string, tone: 'formal' | 'friendly', force = false) {
  const system = `أنت موظف مبيعات في "متجرنا" (البحرين، أحواض وأجهزة مطابخ وإكسسوارات). اكتب رداً قصيراً على رسالة واتساب من عميل بالعربية (لهجة خليجية بسيطة ومهذبة)، الأسلوب: ${tone === 'formal' ? 'رسمي' : 'ودّي'}. من 2 إلى 5 أسطر. بدون عناوين ولا شرح، فقط نص الرد. ${NO_INVENT}`;
  const prompt = `رسالة العميل:\n"${customerMessage}"\n\nمعلومات متاحة للرد (من النظام):\n${context || 'لا يوجد'}`;
  return cachedAsk('reply', prompt, system, force);
}

/** 2. Product description + AR/EN names. Never touches prices. */
export interface ProductTextResult { nameAr: string; nameEn: string; descriptionAr: string; descriptionEn: string }
export async function generateProductText(p: Product, force = false): Promise<{ result: ProductTextResult; cached: boolean }> {
  const system = `أنت كاتب محتوى متجر متجرنا (مطابخ وأحواض استانلس ستيل وأجهزة Built-in). اكتب بالاعتماد فقط على البيانات المعطاة. ${NO_INVENT} أعد JSON فقط بدون markdown بالمفاتيح: nameAr, nameEn, descriptionAr, descriptionEn. الوصف جملتان أو ثلاث. اسم المنتج قصير وواضح.`;
  const prompt = JSON.stringify({ name: p.name, nameAr: p.nameAr, category: p.category, subcategory: p.subcategory, specs: p.specs, descriptionAr: p.descriptionAr || p.description, descriptionEn: p.descriptionEn, warrantyMonths: p.warrantyMonths });
  const { text, cached } = await cachedAsk('ptext', prompt, system, force);
  const cleaned = text.replace(/^\s*```(?:json)?/i, '').replace(/```\s*$/, '').trim();
  const j = JSON.parse(cleaned);
  return { cached, result: { nameAr: String(j.nameAr || ''), nameEn: String(j.nameEn || ''), descriptionAr: String(j.descriptionAr || ''), descriptionEn: String(j.descriptionEn || '') } };
}

/** 3. Daily sales + low stock summary. Numbers are computed locally, the model only words them. */
export function computeDailyFacts(products: Product[], orders: Order[], day: string) {
  const today = orders.filter(o => (o.date || '').slice(0, 10) === day && o.status !== 'Cancelled');
  const total = today.reduce((s, o) => s + (Number(o.total) || 0), 0);
  const byProduct = new Map<string, { name: string; qty: number }>();
  today.forEach(o => o.items.forEach(i => {
    const e = byProduct.get(i.productId) || { name: i.name || i.productId, qty: 0 };
    e.qty += Number(i.quantity) || 0; byProduct.set(i.productId, e);
  }));
  const top = [...byProduct.values()].sort((a, b) => b.qty - a.qty).slice(0, 3);
  const low = products.filter(p => p.status === 'Active' && p.stock <= (p.lowStockThreshold || 5)).slice(0, 8).map(p => ({ name: p.nameAr || p.name, stock: p.stock }));
  const pending = orders.filter(o => o.status === 'Pending').length;
  return { day, invoices: today.length, totalBHD: Number(total.toFixed(3)), top, low, lowCount: products.filter(p => p.status === 'Active' && p.stock <= (p.lowStockThreshold || 5)).length, pendingOrders: pending };
}
export function dailySummary(facts: ReturnType<typeof computeDailyFacts>, force = false) {
  const system = `أنت مساعد إداري لمتجرنا. لخّص أرقام اليوم لصاحب المحل بالعربية في 4 إلى 6 أسطر قصيرة (نقاط). استخدم الأرقام المعطاة فقط كما هي (العملة دينار بحريني)، ولا تضف أرقاماً غير موجودة.'+KEEP_NAMES+' اختم بتنبيه عملي واحد إن وُجد نقص مخزون.`;
  return cachedAsk('daily', JSON.stringify(facts), system, force);
}

/** 4. Quotation text (intro + terms). Items and prices come from the staff, not from the model. */
export function draftQuotationText(need: string, items: string, force = false) {
  const system = `أنت موظف مبيعات في متجرنا (البحرين). اكتب نص عرض سعر مهذباً بالعربية: سطر ترحيب، ثم فقرة قصيرة تلخص ما يحتاجه العميل، ثم 3 إلى 5 شروط عامة (صلاحية العرض، طريقة الدفع، التركيب/التوصيل بحسب ما يحدده الموظف). ${NO_INVENT} لا تكتب أسعاراً ولا أصنافاً غير مذكورة.`;
  return cachedAsk('quote', `طلب العميل: ${need}\nالأصناف المتفق عليها: ${items || 'لم تحدد'}`, system, force);
}

/** 5. Reorder suggestions: quantities come from the existing forecast, the model only writes the note. */
export function reorderCandidates(products: Product[], orders: Order[]) {
  return calculateInventoryForecasts(products, orders)
    .filter(f => f.urgency === 'critical' || f.urgency === 'warning')
    .sort((a, b) => a.daysUntilStockout - b.daysUntilStockout)
    .slice(0, 12);
}
export function reorderNote(items: ReturnType<typeof reorderCandidates>, force = false) {
  const system = `أنت مساعد مشتريات لمتجرنا. اكتب ملاحظة قصيرة (3 أسطر كحد أقصى) بالعربية تحدد الأولوية من القائمة المعطاة فقط. لا تغيّر الكميات ولا تذكر أسعاراً.${KEEP_NAMES}`;
  const data = items.map(i => ({ name: i.product.nameAr || i.product.name, stock: i.product.stock, daysLeft: Math.round(i.daysUntilStockout), reorderQty: i.recommendedReorderQty }));
  return cachedAsk('reorder', JSON.stringify(data), system, force);
}

export function customerContextFor(phoneOrName: string, orders: Order[], customers: Customer[]): string {
  const q = phoneOrName.trim().toLowerCase();
  if (!q) return '';
  const c = customers.find(x => (x.name || '').toLowerCase().includes(q) || String((x as any).phone || '').includes(q));
  const mine = orders.filter(o => (c && o.customerId === c.id) || (o.customerPhone && o.customerPhone.includes(q)) || (o.customerName || '').toLowerCase().includes(q)).slice(0, 3);
  return mine.map(o => `طلب ${o.orderNumber} بتاريخ ${(o.date || '').slice(0, 10)}، الحالة: ${o.status}${o.storeStatus ? ' / ' + o.storeStatus : ''}، المجموع ${o.total} د.ب`).join('\n');
}
