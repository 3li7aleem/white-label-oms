/**
 * Business OMS - Centralized AI Intelligence Engine (Google Gemini Powered)
 * Supports:
 * - Natural Language Business Copilot ("Chat with Your Store Data")
 * - Smart Voice/Text Quotation & Order Generation
 * - Real-Time POS Cross-Selling & Upselling Recommendations
 * - Computer Vision for Repair/Maintenance Diagnostics
 * - Computer Vision OCR for Vendor Invoice Parsing
 * - Predictive Inventory Reorder & Stock Run-out Forecasting
 * - Delivery Route Optimization for Bahrain Areas
 */

import { Product, Order, Customer, Supplier, Delivery, Driver, RepairInvoice, OrderItem } from '../types';
import { getBahrainDateString } from './utils';

export interface AiConfig {
  provider?: 'gemini' | 'nvidia';
  /** NVIDIA model choice: auto (Nemotron first for everything, Kimi on request or as fallback), or a fixed model. */
  nvidiaModel?: 'auto' | 'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning' | 'moonshotai/kimi-k3.1-pro';
  apiKey: string;
  model: string;
  enabled: boolean;
  autoSuggestPos: boolean;
  temperature: number;
}

export const DEFAULT_AI_CONFIG: AiConfig = {
  provider: 'nvidia',
  nvidiaModel: 'auto',
  apiKey: '',
  model: 'gemini-3.1-flash-lite',
  enabled: true,
  autoSuggestPos: true,
  temperature: 0.2
};

export function getStoredAiConfig(): AiConfig {
  try {
    const saved = localStorage.getItem('settings:gemini_ai');
    if (saved) {
      const parsed = { ...DEFAULT_AI_CONFIG, ...JSON.parse(saved) };
      // Auto-migrate obsolete or deprecated 2.x and 1.5 models to Gemini 3 series
      if (!parsed.model || parsed.model.includes('2.') || parsed.model.includes('1.5')) {
        parsed.model = 'gemini-3.1-flash-lite';
        try {
          localStorage.setItem('settings:gemini_ai', JSON.stringify(parsed));
        } catch {}
      }
      return parsed;
    }
  } catch {}
  return DEFAULT_AI_CONFIG;
}

export function saveStoredAiConfig(cfg: Partial<AiConfig>): AiConfig {
  const current = getStoredAiConfig();
  const updated = { ...current, ...cfg };
  try {
    localStorage.setItem('settings:gemini_ai', JSON.stringify(updated));
    if (updated.apiKey) {
      localStorage.setItem('settings:gemini_api_key', updated.apiKey);
    }
  } catch {}
  return updated;
}

/** True when text AI runs through the server-side NVIDIA proxy (the key never reaches the browser). */
export function usesNvidiaProvider(): boolean {
  return getStoredAiConfig().provider === 'nvidia';
}

export const NVIDIA_FAST_MODEL = 'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning';
export const NVIDIA_HEAVY_MODEL = 'moonshotai/kimi-k3.1-pro';

export function getActiveModelLabel(): string {
  const cfg = getStoredAiConfig();
  if (cfg.provider === 'nvidia') {
    if (cfg.nvidiaModel === NVIDIA_FAST_MODEL) return 'NVIDIA Nemotron Nano Omni';
    if (cfg.nvidiaModel === NVIDIA_HEAVY_MODEL) return 'NVIDIA Kimi K3.1 Pro';
    return 'NVIDIA Nemotron + Kimi';
  }
  return (cfg.model || 'gemini-3.1-flash-lite').replace('gemini-', 'Gemini ').replace('-flash-lite', ' Flash-Lite').replace('-flash', ' Flash');
}

export function getEffectiveApiKey(): string {
  if (usesNvidiaProvider()) return 'server:nvidia';
  return getGeminiApiKey();
}

export function getGeminiApiKey(): string {
  const cfg = getStoredAiConfig();
  if (cfg.apiKey && cfg.apiKey.trim()) return cfg.apiKey.trim();
  try {
    const raw = localStorage.getItem('settings:gemini_api_key');
    if (raw && raw.trim()) return raw.trim();
  } catch {}
  // Check process env if injected by Vite
  if (typeof process !== 'undefined' && process.env && (process.env.GEMINI_API_KEY || process.env.API_KEY)) {
    const envKey = process.env.GEMINI_API_KEY || process.env.API_KEY;
    if (envKey && envKey !== 'undefined') return envKey;
  }
  return '';
}

async function doGeminiRequest(targetUrl: string, requestBody: any): Promise<{ ok: boolean; status: number; data: any; rawMsg: string }> {
  // If running inside desktop Electron app, route directly through Main process
  if (typeof window !== 'undefined' && (window as any).omsDesktop?.call) {
    try {
      const ipcRes = await (window as any).omsDesktop.call('callGemini', targetUrl, requestBody);
      if (ipcRes && typeof ipcRes.ok === 'boolean') {
        const rawMsg = ipcRes.json?.error?.message || '';
        return { ok: ipcRes.ok, status: ipcRes.status, data: ipcRes.json, rawMsg };
      }
    } catch (e) {
      console.warn('[AI] Desktop IPC call error, falling back to direct fetch:', e);
    }
  }

  // Standard fetch for Web or fallback
  const res = await fetch(targetUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(requestBody)
  });
  const data = await res.json().catch(() => ({}));
  const rawMsg = data.error?.message || '';
  return { ok: res.ok, status: res.status, data, rawMsg };
}

/** Text chat through the staff-only ai-chat Supabase function (NVIDIA hosted model). */
export async function callNvidiaChat(
  prompt: string,
  options: { systemInstruction?: string; responseSchema?: any; images?: Array<{ mimeType: string; base64Data: string }>; tier?: 'fast' | 'heavy' } = {}
): Promise<string> {
  const { supabaseStaffAuth, aiChatUrl } = await import('../src/supabaseStaffAuth');
  void supabaseStaffAuth;
  const { getStaffAccessToken } = await import('./staffToken');
  const accessToken = await getStaffAccessToken();
  if (!accessToken) throw new Error('سجّل الدخول أولاً لاستخدام الذكاء الاصطناعي.');
  let system = options.systemInstruction || '';
  if (options.responseSchema) {
    system += '\nReturn ONLY valid JSON (no markdown, no commentary) matching this JSON schema:\n' + JSON.stringify(options.responseSchema);
  }
  const messages: Array<{ role: string; content: string }> = [];
  if (system.trim()) messages.push({ role: 'system', content: system.trim() });
  messages.push({ role: 'user', content: prompt });
  const { url, apiKey } = aiChatUrl();
  const send = () => fetch(url, {
    method: 'POST',
    headers: { apikey: apiKey, Authorization: 'Bearer ' + accessToken, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      messages, temperature: getStoredAiConfig().temperature ?? 0.2, maxTokens: 4096,
      model: (() => {
        const chosen = getStoredAiConfig().nvidiaModel;
        if (chosen === NVIDIA_FAST_MODEL || chosen === NVIDIA_HEAVY_MODEL) return chosen;
        // Nemotron reads invoice photos and returns JSON in ~6 s (tested); Kimi is slower and often busy, so it is only used when asked or as server fallback.
        const heavy = options.tier === 'heavy';
        return heavy ? NVIDIA_HEAVY_MODEL : NVIDIA_FAST_MODEL;
      })(),
      images: (options.images || []).map(img => ({ mimeType: img.mimeType || 'image/jpeg', base64Data: img.base64Data.includes('base64,') ? img.base64Data.split('base64,')[1] : img.base64Data })),
    }),
    signal: AbortSignal.timeout(110000),
  });
  let res = await send().catch(() => { throw new Error('تعذر الاتصال بخدمة الذكاء الاصطناعي. تحقق من الإنترنت.'); });
  if (res.status === 502) res = await send().catch(() => res);
  if (res.status === 429) throw new Error('تم تجاوز حد الطلبات المجاني مؤقتاً. حاول بعد دقيقة.');
  if (res.status === 503) throw new Error('خدمة الذكاء الاصطناعي غير مفعّلة بعد (مفتاح NVIDIA غير مضاف).');
  if (res.status === 401) throw new Error('انتهت الجلسة. سجّل الدخول من جديد.');
  if (!res.ok) throw new Error('فشل طلب الذكاء الاصطناعي. حاول مرة أخرى.');
  const data = await res.json();
  let text = String(data?.text || '');
  if (options.responseSchema) {
    text = text.replace(/^\s*```(?:json)?\s*/i, '').replace(/\s*```\s*$/, '').trim();
  }
  return text;
}

/**
 * Core caller to Google Gemini REST API (v1beta)
 */
export async function callGeminiApi(
  prompt: string, 
  options: {
    systemInstruction?: string;
    images?: Array<{ mimeType: string; base64Data: string }>;
    responseSchema?: any;
    model?: string;
    tier?: 'fast' | 'heavy';
  } = {}
): Promise<string> {
  if (usesNvidiaProvider() && (options.images || []).every(img => /^image\//.test(img.mimeType || 'image/jpeg'))) {
    return callNvidiaChat(prompt, options);
  }
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    throw new Error('مفتاح Gemini API غير محدد. يرجى إدخال مفتاح API في صفحة الإعدادات (قسم الذكاء الاصطناعي).');
  }

  const rawModel = options.model || getStoredAiConfig().model || 'gemini-3.1-flash-lite';
  let model = rawModel.replace(/^models\//, '');
  if (model.includes('2.') || model.includes('1.5') || model === 'gemini-2.5-flash') {
    model = 'gemini-3.1-flash-lite';
  }
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

  const contents: any[] = [];
  const parts: any[] = [];

  // Add images if provided
  if (options.images && options.images.length > 0) {
    for (const img of options.images) {
      let cleanData = img.base64Data;
      if (cleanData.includes('base64,')) {
        cleanData = cleanData.split('base64,')[1];
      }
      parts.push({
        inlineData: {
          mimeType: img.mimeType || 'image/jpeg',
          data: cleanData
        }
      });
    }
  }

  // Add user prompt
  parts.push({ text: prompt });
  contents.push({ role: 'user', parts });

  const body: any = {
    contents,
    generationConfig: {
      temperature: 0.2,
      maxOutputTokens: 4096,
    }
  };

  if (options.systemInstruction) {
    body.systemInstruction = {
      parts: [{ text: options.systemInstruction }]
    };
  }

  if (options.responseSchema) {
    body.generationConfig.responseMimeType = 'application/json';
    body.generationConfig.responseSchema = options.responseSchema;
  }

  const res = await doGeminiRequest(url, body);

  if (!res.ok) {
    const rawMsg = res.rawMsg || '';

    // If the requested model is experiencing high demand, spikes, rate limits or deprecation,
    // automatically failover to highly available Gemini 3 generation models (3.1-flash-lite, 3.5-flash, 3.8-flash)
    const isRecoverableError =
      res.status === 503 ||
      res.status === 429 ||
      res.status === 500 ||
      rawMsg.toLowerCase().includes('demand') ||
      rawMsg.toLowerCase().includes('overloaded') ||
      rawMsg.toLowerCase().includes('temporar') ||
      rawMsg.toLowerCase().includes('resource_exhausted') ||
      rawMsg.toLowerCase().includes('no longer available') ||
      rawMsg.toLowerCase().includes('not found') ||
      rawMsg.includes('NOT_FOUND');

    if (isRecoverableError) {
      const fallbacks = ['gemini-3.1-flash-lite', 'gemini-3.5-flash-lite', 'gemini-3.5-flash', 'gemini-3.8-flash'];
      for (const fb of fallbacks) {
        if (fb !== model) {
          try {
            const fallbackUrl = `https://generativelanguage.googleapis.com/v1beta/models/${fb}:generateContent?key=${apiKey}`;
            const fbRes = await doGeminiRequest(fallbackUrl, body);
            if (fbRes.ok) {
              const recoveredText = fbRes.data.candidates?.[0]?.content?.parts?.[0]?.text;
              if (recoveredText) {
                // Automatically switch the user to the stable working model
                try {
                  saveStoredAiConfig({ model: fb });
                } catch {}
                return recoveredText;
              }
            }
          } catch {}
        }
      }
    }

    let msg = rawMsg;
    if (rawMsg.toLowerCase().includes('demand') || res.status === 503) {
      msg = 'تشهد خوادم Google ضغطاً مؤقتاً كبيراً (High Demand). تم تجربة النماذج البديلة، يرجى المحاولة بعد لحظات أو اختيار Gemini 3.1 Flash-Lite من الإعدادات.';
    } else if (!msg) {
      msg = `HTTP ${res.status}: فشل الاتصال بخدمة الذكاء الاصطناعي`;
    }
    throw new Error(msg);
  }

  const text = res.data.candidates?.[0]?.content?.parts?.[0]?.text || '';
  return text;
}

/**
 * Transcribes recorded voice audio (Arabic/English) via Free Gemini Multimodal Audio
 * so voice input works seamlessly even on Electron Desktop or browsers without Chrome Speech API.
 */
export async function transcribeAudioForOms(
  audioBase64: string,
  mimeType: string = 'audio/webm'
): Promise<string> {
  const transcript = await callGeminiApi(
    'استمع إلى التسجيل الصوتي التالي بدقة وحوّله إلى نص عربي واضح (أو إنجليزي لأسماء الموديلات والأكواد فقط) بدون أي مقدمات أو شروحات أو علامات إضافية — أرجع النص المنطوق فقط. مصطلحات متوقعة: متجرنا، فاتورة، عرض سعر، باقة مطبخ، موقد بلت إن، شفاط، فرن، ميكروويف، حوض استانلس ستيل، خلاط، دينار بحريني.',
    {
      images: [{ mimeType, base64Data: audioBase64 }],
      systemInstruction: 'أنت مفرّغ صوتي دقيق باللغة العربية والإنجليزية لنظام إدارة مبيعات المطابخ والأجهزة المنزلية. أعد النص المنطوق فقط كما قيل.'
    }
  );
  return (transcript || '').trim();
}

// =========================================================================
// 1. Business Copilot ("Chat With Store Data" - Strict System-Only Scope)
// =========================================================================
export const COPILOT_DEVICE_VOICE_POLICY =
  'يتناغم المساعد الذكي مع إعدادات صوت الجهاز والمستخدم لضمان استقرار الأداء وتجربة صوتية متسقة.';

export function answerLocalOmsCopilotFallback(
  userQuery: string,
  storeContext: {
    products: Product[];
    orders: Order[];
    customers: Customer[];
    deliveries?: Delivery[];
  }
): string {
  const { products = [], orders = [], customers = [], deliveries = [] } = storeContext;
  const q = userQuery.toLowerCase();
  const isOmsRelated = /(مبيع|بيع|إيراد|ربح|طلب|فواتير|فاتورة|منتج|صنف|مخزون|نواقص|نقص|عميل|عملاء|توصيل|سائق|عرض|عروض|سعر|باقة|مطبخ|نظام|متجرنا|تقرير|مصروف|كم|احصائ|ملخص|أفضل|الاكثر)/i.test(q);

  if (!isOmsRelated) {
    return 'عذراً، أنا مساعد تنفيذي مخصص حصرياً لنظام متجرنا لإدارة العمليات والمبيعات ولا أُجيب على أي استفسارات خارج نطاق النظام.';
  }

  const todayPrefix = getBahrainDateString();
  const todayOrders = orders.filter(o => o.date && getBahrainDateString(new Date(o.date)) === todayPrefix);
  const todayRevenue = todayOrders.reduce((s, o) => s + (Number(o.total) || 0), 0);
  const totalRevenue = orders.reduce((s, o) => s + (Number(o.total) || 0), 0);
  const lowStock = products.filter(p => Number(p.stock) <= Number(p.lowStockThreshold || 5));
  const pendingDel = deliveries.filter(d => d.status === 'Pending' || (d.status as string) === 'Assigned' || d.status === 'Out for Delivery');

  return [
    '📊 **ملخص نظام متجرنا الفوري (تحليل محلي مجاني):**',
    `- **مبيعات اليوم:** ${todayRevenue.toFixed(3)} د.ب (${todayOrders.length} طلبات)`,
    `- **إجمالي الفواتير المسجلة:** ${orders.length} طلب بقيمة ${totalRevenue.toFixed(3)} د.ب`,
    `- **المخزون الحرج (النواقص):** ${lowStock.length} أصناف (${lowStock.slice(0, 4).map(p => `${p.name} [${p.stock}]`).join('، ') || 'لا يوجد'})`,
    `- **التوصيلات قيد المتابعة:** ${pendingDel.length} شحنات · **إجمالي العملاء:** ${customers.length}`,
    '',
    '💡 *لتفعيل المحادثة التحليلية الأعمق أو التفريغ الصوتي بالذكاء الاصطناعي في نسخة سطح المكتب، أضف مفتاح Google AI Studio المجاني في الإعدادات.*'
  ].join('\n');
}

export async function askBusinessCopilot(
  userQuery: string,
  storeContext: {
    products: Product[];
    orders: Order[];
    customers: Customer[];
    deliveries?: Delivery[];
    expenses?: any[];
  }
): Promise<string> {
  if (!getEffectiveApiKey()) {
    return answerLocalOmsCopilotFallback(userQuery, storeContext);
  }

  const { products = [], orders = [], customers = [], deliveries = [], expenses = [] } = storeContext;

  // Calculate quick metrics to ground the model
  const totalRevenue = orders.reduce((sum, o) => sum + (Number(o.total) || 0), 0);
  const totalOrdersCount = orders.length;
  const lowStockCount = products.filter(p => p.stock <= (p.lowStockThreshold || 5)).length;
  const pendingDeliveries = deliveries.filter(d => d.status === 'Pending' || (d.status as string) === 'Assigned').length;

  const summaryContext = {
    businessName: 'متجرنا (Your Company)',
    location: 'سوق واقف - مدينة حمد - مملكة البحرين',
    currency: 'دينار بحريني (BHD)',
    totalOrders: totalOrdersCount,
    totalRevenueBHD: totalRevenue.toFixed(3),
    totalCustomers: customers.length,
    totalProducts: products.length,
    lowStockItemsCount: lowStockCount,
    pendingDeliveriesCount: pendingDeliveries,
    topProductsSample: products.slice(0, 15).map(p => ({
      name: p.name,
      sku: p.sku,
      price: p.salePrice,
      stock: p.stock
    })),
    recentOrdersSample: orders.slice(0, 10).map(o => ({
      orderNumber: o.orderNumber,
      total: o.total,
      date: o.date,
      paymentMethod: o.paymentMethod,
      status: o.status
    }))
  };

  const systemInstruction = `أنت المساعد الإداري والتنفيذي الذكي لنظام إدارة العمليات (OMS) لمؤسسة "متجرنا" في مملكة البحرين.
توجيه تناغم إلزامي: ${COPILOT_DEVICE_VOICE_POLICY}
قاعدة نطاق صارمة لا استثناء فيها:
- أنت مخصص حصرياً لنظام Business OMS، وبيانات مبيعاته، الفواتير، المخزون، عروض الأسعار، باقات المطابخ، العملاء، الموردين، التوصيل، الصيانة، والإعدادات.
- يُمنع منعاً باتاً الإجابة على أي أسئلة عامة أو خارجية لا تخص عمل المؤسسة والنظام (مثل السياسة، الدين، الرياضة، الطقس، البرمجة العامة، التاريخ، الطبخ، أو الدردشة العامة).
- إذا كان السؤال خارج نطاق النظام أو بيانات المعرض، اعتذر فوراً في سطر واحد فقط بالصيغة التالية دون إضافات:
"عذراً، أنا مساعد تنفيذي مخصص حصرياً لنظام متجرنا لإدارة العمليات والمبيعات ولا أُجيب على أي استفسارات خارج نطاق النظام."
عندما يكون السؤال ضمن النظام، قدّم إجابات دقيقة وموجزة باللغة العربية بالاعتماد على البيانات المرفقة والعملة هي الدينار البحريني (BHD).`;

  const prompt = `سياق بيانات المعرض الحالية:
${JSON.stringify(summaryContext, null, 2)}

سؤال المدير / المستخدم:
"${userQuery}"

أجب باحترافية، وقدم أرقاماً مباشرة وتوصيات قابلة للتنفيذ:`;

  return await callGeminiApi(prompt, { systemInstruction, tier: 'fast' });
}

// =========================================================================
// 2. Smart Quotation & Order Generator
// =========================================================================
export interface GeneratedQuotationItem {
  productId?: string;
  name: string;
  quantity: number;
  unitPrice: number;
  total: number;
  notes?: string;
}

export interface GeneratedQuotationResult {
  customerName?: string;
  customerPhone?: string;
  items: GeneratedQuotationItem[];
  subtotal: number;
  discountAmount: number;
  vatAmount: number;
  total: number;
  notes: string;
}

export async function generateQuotationFromPrompt(
  naturalText: string,
  catalog: Product[]
): Promise<GeneratedQuotationResult> {
  const compactCatalog = catalog.slice(0, 50).map(p => ({
    id: p.id,
    name: p.name,
    sku: p.sku,
    category: p.category,
    price: p.salePrice,
    stock: p.stock
  }));

  const systemInstruction = `أنت خبير تسعير وإنشاء عروض أسعار وفواتير لنظام متجرنا في البحرين (مطابخ، أثاث، أجهزة، صحي).
وظيفتك تحويل طلب العميل الطبيعي المكتوب باللغة العربية إلى تفاصيل عرض سعر دقيقة ومطابقة للمنتجات المتوفرة قدر الإمكان.
العملة: دينار بحريني BHD. نسبة الضريبة VAT هي 10% إذا كانت مشمولة.
أخرج النتيجة حصراً بصيغة JSON مطابقة للشروط.`;

  const prompt = `كتالوج عينة من المنتجات المتوفرة:
${JSON.stringify(compactCatalog)}

طلب العميل / المبيعات:
"${naturalText}"

قم بمطابقة الأصناف، واستخراج اسم العميل ورقم الهاتف إن وُجد، وتحديد الأسعار والكميات المناسبة مع حساب الإجمالي.
أعد الناتج بتنسيق JSON حصراً:
{
  "customerName": "...",
  "customerPhone": "...",
  "items": [
    {
      "productId": "id أو فارغ إذا كان صنف مخصص",
      "name": "اسم المنتج",
      "quantity": 1,
      "unitPrice": 25.000,
      "total": 25.000,
      "notes": "ملاحظات التركيب أو المقاس"
    }
  ],
  "subtotal": 100.000,
  "discountAmount": 10.000,
  "vatAmount": 9.000,
  "total": 99.000,
  "notes": "شروط العرض والتركيب"
}`;

  const rawJson = await callGeminiApi(prompt, { systemInstruction });
  const cleaned = rawJson.replace(/```json/g, '').replace(/```/g, '').trim();
  return JSON.parse(cleaned);
}

// =========================================================================
// 3. POS Smart Cross-Selling & Recommendations
// =========================================================================
export interface CrossSellSuggestion {
  product: Product;
  reason: string;
  confidence: number;
}

export function getPosCrossSellSuggestions(
  cartItems: OrderItem[],
  allProducts: Product[]
): CrossSellSuggestion[] {
  if (!cartItems || cartItems.length === 0 || !allProducts || allProducts.length === 0) {
    return [];
  }

  const cartProductIds = new Set(cartItems.map(it => it.productId));
  const cartNames = cartItems.map(it => (it.name || '').toLowerCase()).join(' ');

  const suggestions: CrossSellSuggestion[] = [];

  // Rules based on kitchen & home interior logic
  for (const prod of allProducts) {
    if (cartProductIds.has(prod.id)) continue;
    if (prod.stock <= 0) continue;

    const pName = prod.name.toLowerCase();
    const pCat = (prod.category || '').toLowerCase();

    // Sinks & Mixers rule
    if ((cartNames.includes('مغسلة') || cartNames.includes('حوض') || cartNames.includes('sink')) && 
        (pName.includes('خلاط') || pName.includes('mixer') || pName.includes('سيليكون') || pName.includes('صفاية'))) {
      suggestions.push({
        product: prod,
        reason: 'موصى به كملحق أساسي لأحواض ومغاسل المطبخ',
        confidence: 0.95
      });
      continue;
    }

    // Cookers & Hoods rule
    if ((cartNames.includes('فرن') || cartNames.includes('طباخ') || cartNames.includes('cooker') || cartNames.includes('stove')) &&
        (pName.includes('شفاط') || pName.includes('hood') || pName.includes('غاز') || pName.includes('منظم'))) {
      suggestions.push({
        product: prod,
        reason: 'غالباً يتم شراؤه لشفط وتدوير الهواء مع الأفران والمواقد',
        confidence: 0.9
      });
      continue;
    }

    // Kitchen Cabinets & Handles rule
    if ((cartNames.includes('مطبخ') || cartNames.includes('دولاب') || cartNames.includes('cabinet')) &&
        (pName.includes('مقبض') || pName.includes('مفصلة') || pName.includes('إضاءة') || pName.includes('سبوت'))) {
      suggestions.push({
        product: prod,
        reason: 'إكسسوار تكميلي لمطابخ وخزائن متجرنا',
        confidence: 0.85
      });
      continue;
    }
  }

  // Fallback: If no rule matched, suggest best-selling high-stock accessories
  if (suggestions.length === 0) {
    const accessories = allProducts
      .filter(p => !cartProductIds.has(p.id) && p.stock > 3 && p.salePrice < 40)
      .slice(0, 3);
    for (const acc of accessories) {
      suggestions.push({
        product: acc,
        reason: 'الأكثر طلباً كإضافة سريعة مع المشتريات',
        confidence: 0.7
      });
    }
  }

  return suggestions.slice(0, 3);
}

// =========================================================================
// 4. Vision Diagnostics for Maintenance & Repairs
// =========================================================================
export interface MaintenanceDiagnosisResult {
  detectedIssue: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  recommendedActions: string[];
  suggestedParts: Array<{ name: string; estimatedPrice: number; inStockMatch?: string }>;
  estimatedLaborHours: number;
  estimatedTotalBHD: number;
  safetyAdvice: string;
}

export async function diagnoseMaintenancePhoto(
  imageBase64: string,
  customerNotes: string,
  catalog: Product[]
): Promise<MaintenanceDiagnosisResult> {
  const partsCatalog = catalog.slice(0, 40).map(p => ({ id: p.id, name: p.name, price: p.salePrice }));

  const systemInstruction = `أنت مهندس صيانة وترميم خبير في شركة متجرنا بالبحرين.
تستلم صوراً لأعطال المطابخ، الأجهزة، الأدوات الصحية، والأثاث.
وظيفتك فحص الصورة بدقة، وتحديد سبب العطل، واقتراح خطة الإصلاح وقطع الغيار المطلوبة وتكلفتها بالدينار البحريني BHD.
أخرج الناتج بتنسيق JSON دقيق.`;

  const prompt = `ملاحظات العميل: "${customerNotes || 'يرجى فحص العطل في الصورة'}"
كتالوج قطع الغيار المتاحة:
${JSON.stringify(partsCatalog)}

افحص الصورة واشرح العطل وخطة الإصلاح بدقة:
{
  "detectedIssue": "وصف العطل بدقة واحترافية",
  "severity": "low / medium / high / critical",
  "recommendedActions": ["خطوة 1", "خطوة 2"],
  "suggestedParts": [
    { "name": "اسم القطعة", "estimatedPrice": 12.500, "inStockMatch": "اسم الصنف المطابق إن وُجد" }
  ],
  "estimatedLaborHours": 2,
  "estimatedTotalBHD": 35.000,
  "safetyAdvice": "نصائح وإرشادات السلامة"
}`;

  const rawJson = await callGeminiApi(prompt, {
    systemInstruction,
    images: [{ mimeType: 'image/jpeg', base64Data: imageBase64 }]
  });

  const cleaned = rawJson.replace(/```json/g, '').replace(/```/g, '').trim();
  return JSON.parse(cleaned);
}

// =========================================================================
// 5. Vision OCR for Vendor Invoices (سندات وفواتير الموردين)
// =========================================================================
export interface ParsedVendorInvoiceResult {
  supplierName: string;
  invoiceNumber: string;
  date: string;
  items: Array<{
    name: string;
    sku?: string;
    quantity: number;
    purchasePrice: number;
    total: number;
  }>;
  totalAmount: number;
  currency: string;
  notes: string;
}

export async function parseVendorInvoicePhoto(
  imageBase64: string,
  knownSuppliers: Supplier[]
): Promise<ParsedVendorInvoiceResult> {
  const supplierList = knownSuppliers.map(s => s.name);

  const systemInstruction = `أنت مدقق ومحاسب مشتريات ذكي لنظام متجرنا في البحرين.
مهمتك فحص صور فواتير المشتريات الورقية أو الرقمية الصادرة من الموردين واستخراج البيانات كاملة بصيغة JSON منظمة.`;

  const prompt = `قائمة الموردين المعتمدين لدى المؤسسة:
${JSON.stringify(supplierList)}

قم بقراءة الفاتورة المرفقة بالكامل واستخرج:
1. اسم المورد (طابقه مع القائمة إذا أمكن).
2. رقم الفاتورة وتاريخها.
3. كل صنف، كميته، وسعر شرائه وإجمالي الصنف.
4. الإجمالي النهائي والعملة.

أخرج النتيجة بصيغة JSON حصراً:
{
  "supplierName": "اسم المورد",
  "invoiceNumber": "INV-12345",
  "date": "YYYY-MM-DD",
  "items": [
    {
      "name": "اسم الصنف",
      "sku": "رمز الكود إن وُجد",
      "quantity": 10,
      "purchasePrice": 15.000,
      "total": 150.000
    }
  ],
  "totalAmount": 150.000,
  "currency": "BHD / SAR / USD",
  "notes": "ملاحظات الفاتورة إن وُجدت"
}`;

  const rawJson = await callGeminiApi(prompt, {
    systemInstruction,
    images: [{ mimeType: 'image/jpeg', base64Data: imageBase64 }]
  });

  const cleaned = rawJson.replace(/```json/g, '').replace(/```/g, '').trim();
  return JSON.parse(cleaned);
}

// =========================================================================
// 6. Predictive Inventory & Run-Out Date Forecasting
// =========================================================================
export interface InventoryForecastItem {
  product: Product;
  dailyVelocity: number;      // sales per day
  daysUntilStockout: number;  // estimated days left
  depletionDate: string;      // YYYY-MM-DD
  recommendedReorderQty: number;
  urgency: 'critical' | 'warning' | 'healthy' | 'overstocked';
  rationale: string;
}

export function calculateInventoryForecasts(
  products: Product[],
  orders: Order[]
): InventoryForecastItem[] {
  // Analyze last 60 days of sales
  const now = new Date();
  const sixtyDaysAgo = new Date();
  sixtyDaysAgo.setDate(now.getDate() - 60);

  const productSalesMap = new Map<string, number>();

  for (const order of orders) {
    const oDate = new Date(order.date || (order as any).createdAt || now);
    if (oDate >= sixtyDaysAgo && order.status !== 'Cancelled') {
      for (const item of (order.items || [])) {
        if (item.productId) {
          const current = productSalesMap.get(item.productId) || 0;
          productSalesMap.set(item.productId, current + (item.quantity || 1));
        }
      }
    }
  }

  const results: InventoryForecastItem[] = [];

  for (const product of products) {
    const soldIn60Days = productSalesMap.get(product.id) || 0;
    const dailyVelocity = soldIn60Days / 60; // units per day
    const currentStock = Math.max(0, product.stock || 0);

    let daysUntilStockout = 999;
    let urgency: 'critical' | 'warning' | 'healthy' | 'overstocked' = 'healthy';
    let rationale = 'المخزون متوازن ومطابق لوتيرة الاستهلاك.';

    if (currentStock === 0) {
      daysUntilStockout = 0;
      urgency = 'critical';
      rationale = 'المنتج نافد تماماً حالياً من المعرض والمستودع.';
    } else if (dailyVelocity > 0) {
      daysUntilStockout = Math.round(currentStock / dailyVelocity);
      if (daysUntilStockout <= 7) {
        urgency = 'critical';
        rationale = `معدل بيع سريع (${soldIn60Days} قطعة آخر شهرين). سينفد خلال ${daysUntilStockout} أيام فقط.`;
      } else if (daysUntilStockout <= 20) {
        urgency = 'warning';
        rationale = `الرصيد يوشك على الوصول للحد الأدنى خلال ${daysUntilStockout} يوماً.`;
      } else if (daysUntilStockout > 180) {
        urgency = 'overstocked';
        rationale = 'مخزون راكد أو بطيء الحركة مقارنة بالكمية الحالية.';
      }
    } else {
      if (currentStock <= (product.lowStockThreshold || 3)) {
        urgency = 'warning';
        daysUntilStockout = 30;
        rationale = 'كمية المخزون منخفضة بالرغم من بطء الحركة مؤخراً.';
      } else if (currentStock > 30) {
        urgency = 'overstocked';
        rationale = 'لم يتم بيع أي قطعة خلال 60 يوماً؛ منتج راكد.';
      }
    }

    const depletion = new Date();
    depletion.setDate(now.getDate() + Math.min(daysUntilStockout, 365));
    const depletionDateStr = getBahrainDateString(depletion);

    // Suggest 45-day supply as optimal reorder quantity
    const recommendedQty = Math.max(5, Math.ceil(dailyVelocity * 45) || (product.lowStockThreshold ? product.lowStockThreshold * 2 : 10));

    results.push({
      product,
      dailyVelocity: Number(dailyVelocity.toFixed(2)),
      daysUntilStockout,
      depletionDate: depletionDateStr,
      recommendedReorderQty: recommendedQty,
      urgency,
      rationale
    });
  }

  // Sort critical first, then warning
  return results.sort((a, b) => {
    const rank = { critical: 0, warning: 1, healthy: 2, overstocked: 3 };
    return rank[a.urgency] - rank[b.urgency] || a.daysUntilStockout - b.daysUntilStockout;
  });
}

// =========================================================================
// 7. Smart Delivery Route Optimization for Bahrain
// =========================================================================
export interface OptimizedDeliveryStop {
  delivery: Delivery;
  orderNumber: string;
  customerName: string;
  area: string;
  governorate: 'العاصمة' | 'المحرق' | 'الشمالية' | 'الجنوبية' | 'غير محدد';
  recommendedSequence: number;
  estimatedTimeSlot: string;
  whatsappEtaDraft: string;
}

const BAHRAIN_AREA_MAP: Record<string, 'العاصمة' | 'المحرق' | 'الشمالية' | 'الجنوبية'> = {
  'المنامة': 'العاصمة', 'الجفير': 'العاصمة', 'العدلية': 'العاصمة', 'أم الحصم': 'العاصمة', 'السلمانية': 'العاصمة', 'الماحوز': 'العاصمة', 'طوبلي': 'العاصمة', 'سند': 'العاصمة',
  'المحرق': 'المحرق', 'عراد': 'المحرق', 'الحد': 'المحرق', 'قلالي': 'المحرق', 'البسيتين': 'المحرق', 'ديار المحرق': 'المحرق', 'أمواج': 'المحرق',
  'سار': 'الشمالية', 'الجنبية': 'الشمالية', 'البديع': 'الشمالية', 'الهملة': 'الشمالية', 'الجسرة': 'الشمالية', 'الشاخورة': 'الشمالية', 'كرانة': 'الشمالية', 'جدحفص': 'الشمالية', 'مدينة حمد': 'الشمالية', 'سوق واقف': 'الشمالية',
  'الرفاع': 'الجنوبية', 'الرفاع الشرقي': 'الجنوبية', 'الرفاع الغربي': 'الجنوبية', 'البوكوارة': 'الجنوبية', 'الحنينية': 'الجنوبية', 'مدينة عيسى': 'الجنوبية', 'عوالي': 'الجنوبية', 'الصخير': 'الجنوبية'
};

export function optimizeBahrainDeliveryRoute(
  deliveries: Delivery[],
  orders: Order[],
  customers: Customer[]
): OptimizedDeliveryStop[] {
  const customerMap = new Map(customers.map(c => [c.id, c]));
  const orderMap = new Map(orders.map(o => [o.id, o]));

  const stops: OptimizedDeliveryStop[] = [];

  deliveries.forEach(del => {
    const cust = customerMap.get(del.customerId);
    const ord = orderMap.get(del.orderId);

    const address = (del.address || (del as any).deliveryAddress || cust?.address || '').trim();
    let detectedArea = 'سوق واقف';
    let gov: any = 'الشمالية';

    for (const [keyArea, keyGov] of Object.entries(BAHRAIN_AREA_MAP)) {
      if (address.includes(keyArea)) {
        detectedArea = keyArea;
        gov = keyGov;
        break;
      }
    }

    stops.push({
      delivery: del,
      orderNumber: ord?.orderNumber || del.orderId,
      customerName: cust?.name || (del as any).customerName || 'عميل متجرنا',
      area: detectedArea,
      governorate: gov,
      recommendedSequence: 0,
      estimatedTimeSlot: '',
      whatsappEtaDraft: ''
    });
  });

  // Sort by governorate clustering (Central hub at Hamad Town/Souq Waqif -> Northern -> Capital -> Muharraq -> Southern)
  const govPriority: Record<string, number> = {
    'الشمالية': 1,
    'العاصمة': 2,
    'المحرق': 3,
    'الجنوبية': 4,
    'غير محدد': 5
  };

  stops.sort((a, b) => (govPriority[a.governorate] || 5) - (govPriority[b.governorate] || 5));

  // Assign sequences and time slots starting from 10:00 AM
  let startHour = 10;
  let startMin = 0;

  stops.forEach((stop, index) => {
    stop.recommendedSequence = index + 1;
    const timeFormatted = `${startHour.toString().padStart(2, '0')}:${startMin.toString().padStart(2, '0')}`;
    stop.estimatedTimeSlot = `${timeFormatted} - ${(startHour + 1).toString().padStart(2, '0')}:${startMin.toString().padStart(2, '0')}`;
    
    stop.whatsappEtaDraft = `مرحباً ${stop.customerName}،\nطلبكم رقم (${stop.orderNumber}) من متجرنا في طريقه إليكم لمنطقة ${stop.area}.\nموعد الوصول المتوقع للمندوب: بين ${stop.estimatedTimeSlot}.\n\nشكراً لتعاملكم معنا! ✨`;

    startMin += 45;
    if (startMin >= 60) {
      startHour += Math.floor(startMin / 60);
      startMin = startMin % 60;
    }
  });

  return stops;
}

// =========================================================================
// 7. Interactive Assistant Invoice Creation Workflow (Gather -> Preview -> Confirm/Cancel)
// =========================================================================
export interface CopilotInvoiceDraftItem {
  productId: string;
  name: string;
  sku: string;
  price: number;
  quantity: number;
  imageUrl?: string;
  stock: number;
}

export interface CopilotInvoiceDraft {
  id: string;
  customerId: string;
  customerName: string;
  items: CopilotInvoiceDraftItem[];
  paymentMethod: Order['paymentMethod'];
  deliveryOption: 'none' | 'charge' | 'free';
  deliveryFee: number;
  discount: number;
  vatPercent: number;
  isVatEnabled: boolean;
  subtotal: number;
  vatAmount: number;
  total: number;
  notes: string;
}

export type CopilotDraftTurnResult =
  | { kind: 'none' }
  | { kind: 'approve'; draft: CopilotInvoiceDraft }
  | { kind: 'cancel' }
  | { kind: 'clarify'; draft: CopilotInvoiceDraft; replyText: string; missingFields: string[] }
  | { kind: 'preview'; draft: CopilotInvoiceDraft; replyText: string };

export function recomputeCopilotDraftTotals(draft: CopilotInvoiceDraft): CopilotInvoiceDraft {
  const subtotal = Number(
    draft.items.reduce((sum, it) => sum + Number(it.price || 0) * Number(it.quantity || 1), 0).toFixed(3)
  );
  const discounted = Math.max(0, subtotal * (1 - Number(draft.discount || 0) / 100));
  const vatAmount = draft.isVatEnabled ? Number((discounted * (Number(draft.vatPercent || 10) / 100)).toFixed(3)) : 0;
  const deliveryFee = draft.deliveryOption === 'charge' ? Number(draft.deliveryFee || 2) : 0;
  const total = Number((discounted + vatAmount + deliveryFee).toFixed(3));
  return {
    ...draft,
    subtotal,
    vatAmount,
    deliveryFee,
    total
  };
}

export function parseCopilotDraftDecision(rawText: string): 'approve' | 'cancel' | null {
  const clean = String(rawText || '').trim().toLowerCase().replace(/[.،,!؟?]/g, '');
  if (/^(?:نعم\s+)?(?:صحيح|اعتمد الفاتورة|اعتمد|اكد الحفظ|أكد الحفظ|موافق|حفظ الفاتورة|approve(?:\s+invoice)?)$/.test(clean)) {
    return 'approve';
  }
  if (/^(?:لا\s+)?(?:إلغاء|الغاء|الغي|إلغاء الفاتورة|الغاء الفاتورة|تراجع|لا تحفظ|cancel)$/.test(clean)) {
    return 'cancel';
  }
  return null;
}

const ARABIC_KEYWORD_HINTS: Array<{ ar: RegExp; en: RegExp }> = [
  { ar: /ميكروويف|مايكرويف/, en: /microwave/i },
  { ar: /حوض|مغسلة|مغسل/, en: /sink|waterfall|basin/i },
  { ar: /شفاط|مدخنة|هود/, en: /hood|chimney|exhaust/i },
  { ar: /موقد|طباخ|عين|فرن غاز/, en: /stove|hob|cooker|burner/i },
  { ar: /فرن كهرب|فرن بلت|فرن/, en: /oven|built-in oven/i },
  { ar: /خلاط|حنفية|ميكسر/, en: /faucet|mixer|tap/i },
  { ar: /سلة|سلال|درج|اكسسوار|مفصلة/, en: /basket|hinge|pull out|corner/i }
];

function extractCustomerFromInvoiceText(text: string): string {
  const match = text.match(/(?:باسم|للعميل|العميل|عميل)\s+([^\d،,\n]+?)(?=\s+(?:عدد|كمية|حبة|حوض|مغسلة|شفاط|موقد|طباخ|فرن|ميكروويف|خلاط|سلة|نقدا|نقداً|كاش|بنفت|بطاقة|توصيل|مع|بـ|بسعر|خصم)|$)/i);
  if (!match) return '';
  return match[1].replace(/\s+/g, ' ').trim();
}

function matchProductsFromText(text: string, catalog: Product[]): CopilotInvoiceDraftItem[] {
  const activeCatalog = catalog.filter(p => p.status !== 'Inactive');
  if (!activeCatalog.length) return [];
  const lower = text.toLowerCase();
  const picked: CopilotInvoiceDraftItem[] = [];
  const usedIds = new Set<string>();

  const pushProduct = (prod: Product, qty: number) => {
    if (!prod || usedIds.has(prod.id)) return;
    usedIds.add(prod.id);
    picked.push({
      productId: prod.id,
      name: prod.name,
      sku: prod.sku || prod.id,
      price: Number(prod.salePrice || 0),
      quantity: Math.max(1, qty),
      imageUrl: prod.imageUrl,
      stock: Number(prod.stock || 0)
    });
  };

  // Match explicit SKUs first
  for (const prod of activeCatalog) {
    if (prod.sku && lower.includes(prod.sku.toLowerCase())) {
      pushProduct(prod, 1);
    }
  }

  // Match exact full names or partial distinctive product names
  for (const prod of activeCatalog) {
    if (prod.name && prod.name.length > 4 && lower.includes(prod.name.toLowerCase())) {
      pushProduct(prod, 1);
    }
  }

  // Match Arabic showroom category/product keywords
  for (const hint of ARABIC_KEYWORD_HINTS) {
    const arMatch = text.match(hint.ar);
    if (!arMatch || arMatch.index === undefined) continue;
    const matchIdx = arMatch.index;
    const kwEnd = matchIdx + arMatch[0].length;
    const prevSep = Math.max(
      -1,
      text.lastIndexOf('،', matchIdx),
      text.lastIndexOf(',', matchIdx),
      text.lastIndexOf('+', matchIdx),
      text.lastIndexOf(' و ', matchIdx),
      text.lastIndexOf(' و', matchIdx)
    );
    const beforePhrase = text.slice(Math.max(0, prevSep + 1, matchIdx - 16), matchIdx);
    const afterPhrase = text.slice(kwEnd, kwEnd + 16);
    const beforeNums = beforePhrase.match(/(\d+)/g);
    const afterMatch = afterPhrase.match(/^\s*(?:عدد|كمية|x|×)?\s*(\d+)/i);
    const qty = beforeNums ? Number(beforeNums[beforeNums.length - 1]) : (afterMatch ? Number(afterMatch[1]) : 1);
    const candidate =
      activeCatalog.find(p => Number(p.stock) > 0 && hint.en.test(`${p.name} ${p.category || ''}`)) ||
      activeCatalog.find(p => hint.en.test(`${p.name} ${p.category || ''}`));
    if (candidate) {
      pushProduct(candidate, qty);
    }
  }

  return picked;
}

export function processCopilotInvoiceTurn(
  userText: string,
  catalog: Product[],
  customers: Customer[],
  activeDraft: CopilotInvoiceDraft | null
): CopilotDraftTurnResult {
  const trimmed = String(userText || '').trim();
  if (!trimmed) return { kind: 'none' };

  // Handle explicit approve or cancel ONLY when a draft exists
  if (activeDraft) {
    const decision = parseCopilotDraftDecision(trimmed);
    if (decision === 'approve') {
      if (activeDraft.items.length === 0) {
        return {
          kind: 'clarify',
          draft: activeDraft,
          missingFields: ['items'],
          replyText: `مسودة فاتورة "${activeDraft.customerName}" ما زالت بدون منتجات. حدد اسم الصنف والكمية أولاً قبل الاعتماد.`
        };
      }
      return { kind: 'approve', draft: recomputeCopilotDraftTotals(activeDraft) };
    }
    if (decision === 'cancel') {
      return { kind: 'cancel' };
    }
  }

  const hasCreateIntent = /(?:أنشئ|انشئ|إنشاء|انشاء|اعمل|سوّ?ي|اصدار|إصدار|جهّ?ز)\s*(?:لي\s+)?فاتورة/i.test(trimmed) || /create invoice/i.test(trimmed);
  if (!hasCreateIntent && !activeDraft) {
    return { kind: 'none' };
  }

  const extractedName = extractCustomerFromInvoiceText(trimmed);
  const existingCustomer = extractedName
    ? customers.find(c => c.name.toLowerCase().includes(extractedName.toLowerCase()))
    : undefined;

  const customerName = extractedName || activeDraft?.customerName || existingCustomer?.name || '';
  const customerId = existingCustomer?.id || activeDraft?.customerId || 'Walk-in';

  const matchedNewItems = matchProductsFromText(trimmed, catalog);
  const mergedItems = matchedNewItems.length > 0
    ? matchedNewItems
    : (activeDraft?.items || []);

  let paymentMethod: Order['paymentMethod'] = activeDraft?.paymentMethod || 'Cash';
  if (/بنفت|benefit/i.test(trimmed)) paymentMethod = 'BenefitPay';
  else if (/بطاقة|فيزا|ماستر|card/i.test(trimmed)) paymentMethod = 'Card';
  else if (/مزدوج|split/i.test(trimmed)) paymentMethod = 'Split';
  else if (/نقد|كاش|cash/i.test(trimmed)) paymentMethod = 'Cash';

  let deliveryOption: 'none' | 'charge' | 'free' = activeDraft?.deliveryOption || 'none';
  if (/توصيل مجاني|شحن مجاني/i.test(trimmed)) deliveryOption = 'free';
  else if (/توصيل|شحن|delivery/i.test(trimmed)) deliveryOption = 'charge';

  const draft = recomputeCopilotDraftTotals({
    id: activeDraft?.id || `draft_${Date.now()}`,
    customerId,
    customerName: customerName || 'عميل نقدي',
    items: mergedItems,
    paymentMethod,
    deliveryOption,
    deliveryFee: deliveryOption === 'charge' ? 2 : 0,
    discount: activeDraft?.discount || 0,
    vatPercent: 10,
    isVatEnabled: false,
    subtotal: 0,
    vatAmount: 0,
    total: 0,
    notes: activeDraft?.notes || 'مسودة فاتورة عبر المساعد الذكي'
  });

  const missingFields: string[] = [];
  if (!customerName) missingFields.push('customer');
  if (draft.items.length === 0) missingFields.push('items');

  if (draft.items.length === 0) {
    const custLabel = customerName ? `للعميل **${customerName}**` : 'جديدة';
    const questions = [
      `لإعداد مسودة الفاتورة ${custLabel} للمراجعة (بدون حفظ نهائي بعد)، يرجى تزويدي بالبيانات الناقصة التالية:`,
      !customerName ? '1. **اسم العميل** المطلوب للفاتورة؟' : null,
      `${!customerName ? '2' : '1'}. **المنتجات والكميات** المطلوبة (مثل: حوض مطبخ + شفاط، أو اختر من الأزرار السريعة أدناه)؟`,
      `${!customerName ? '3' : '2'}. **طريقة الدفع** (نقداً / بطاقة / بنفت بي) وهل يلزم **توصيل**؟`
    ].filter(Boolean);

    return {
      kind: 'clarify',
      draft,
      missingFields,
      replyText: questions.join('\n')
    };
  }

  return {
    kind: 'preview',
    draft,
    replyText: `تم تجهيز مسودة فاتورة باسم **"${draft.customerName}"** للمراجعة فقط (لم يتم الحفظ في قاعدة البيانات بعد). يمكنك تعديل الكميات أو الدفع من البطاقة أدناه، ثم اضغط أو قل **"اعتمد الفاتورة"** للحفظ أو **"إلغاء"** للتراجع.`
  };
}

