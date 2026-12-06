/**
 * Your Company WhatsApp & MCP Communication Engine
 * Supports:
 * - Direct wa.me link generation (Universal zero-cost)
 * - UltraMsg REST API (Instance ID + Token)
 * - Green API (idInstance + apiTokenInstance)
 * - WhatsApp Cloud API (Meta Graph API)
 * - Automatic phone number normalization for Bahrain (+973) and GCC
 */

export interface WhatsAppConfig {
  provider: 'direct' | 'ultramsg' | 'greenapi' | 'meta_cloud';
  senderPhone: string;
  autoSendInvoice: boolean;
  autoSendTracking: boolean;
  autoSendOrderReady?: boolean;
  autoSendPaymentReminder?: boolean;
  instanceId?: string;
  token?: string;
  greenIdInstance?: string;
  greenApiToken?: string;
  metaPhoneNumberId?: string;
  metaAccessToken?: string;
  invoiceMessageTemplate?: string;
  trackingMessageTemplate?: string;
  orderReadyTemplate?: string;
  paymentReminderTemplate?: string;
}

export const DEFAULT_WHATSAPP_CONFIG: WhatsAppConfig = {
  provider: 'direct',
  senderPhone: '[رقم الهاتف]',
  autoSendInvoice: true,
  autoSendTracking: true,
  autoSendOrderReady: true,
  autoSendPaymentReminder: true,
  instanceId: '',
  token: '',
  greenIdInstance: '',
  greenApiToken: '',
  metaPhoneNumberId: '',
  metaAccessToken: '',
  invoiceMessageTemplate: 'مرحباً {{customerName}}،\nشكراً لتسوقك من متجرنا!\n🧾 فاتورة رقم: {{orderNumber}}\n💰 الإجمالي: {{total}} د.ب\n🔗 رابط الفاتورة الرقمية: {{invoiceUrl}}\n\nيسعدنا خدمتكم دائماً! ✨',
  trackingMessageTemplate: 'عزيزنا العميل {{customerName}}،\nتم تجهيز وتوجيه طلبك رقم {{orderNumber}} مع مندوب التوصيل ({{driverName}}).\n🚚 تتبع طلبك مباشرة: {{trackingUrl}}\n📄 الفاتورة الرقمية: {{invoiceUrl}}\n\nمتجرنا 🤍',
  orderReadyTemplate: 'مرحباً {{customerName}}،\nيسعدنا إعلامكم بأن طلبكم رقم *{{orderNumber}}* بقيمة *{{total}}* جاهز الآن لدى متجرنا! ✨📦\nيمكنكم الاستلام من المعرض أو التنسيق للتوصيل.\n🔗 الفاتورة الرقمية: {{invoiceUrl}}\n📞 للاستفسار: ',
  paymentReminderTemplate: 'السلام عليكم {{customerName}}،\nنود تذكيركم بلطف بوجود دفعة مستحقة / متأخرة بمبلغ *{{amountDue}}* خاصة بـ ({{referenceNumber}}){{dueDateText}}.\n💳 يمكنكم السداد بسهولة عبر بنفت بي (BenefitPay) أو في معرض متجرنا.\n📞 للاستفسار: '
};

export function renderWhatsAppTemplate(
  template: string,
  vars: Record<string, string | number | undefined | null>
): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_match, key) => {
    const val = vars[key];
    return val !== undefined && val !== null ? String(val) : '';
  });
}

const DEFAULT_CLOUD_ORIGIN = (typeof window !== 'undefined' && /^https?:/.test(window.location.origin))
  ? window.location.origin.replace(/\/$/, '')
  : String((import.meta as any).env?.VITE_STOREFRONT_ORIGIN || '').trim().replace(/\/$/, '');

function isNonPublicOrigin(url?: string): boolean {
  const val = String(url || '').trim().toLowerCase();
  if (!val) return true;
  if (val.startsWith('file:')) return true;
  if (val.includes('trycloudflare.com')) return true;
  return /^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\]|192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/i.test(val);
}

export function buildPublicOrderUrl(
  type: 'invoice' | 'track',
  orderNumber: string,
  publicServerUrl?: string
): string {
  const configured = publicServerUrl?.trim() || '';
  let base = DEFAULT_CLOUD_ORIGIN;
  if (configured && !isNonPublicOrigin(configured)) {
    base = configured;
  } else if (typeof window !== 'undefined' && window.location?.origin && !isNonPublicOrigin(window.location.origin)) {
    base = window.location.origin;
  }
  return `${base.replace(/\/+$/, '')}/?${type}=${encodeURIComponent(orderNumber)}`;
}

/**
 * Normalizes phone numbers to international format.
 * Prepend Bahrain code 973 if 8 digits starting with 1, 3, 6, 7.
 */
export function cleanPhoneForWhatsApp(phone: string | number | undefined | null): string {
  if (!phone) return '';
  let clean = String(phone).replace(/[^\d]/g, '');
  if (clean.startsWith('00')) clean = clean.slice(2);
  if (clean.length === 8 && /^[1367]/.test(clean)) {
    clean = '973' + clean;
  }
  return clean;
}

export function getStoredWhatsAppConfig(): WhatsAppConfig {
  try {
    const saved = localStorage.getItem('settings:whatsapp');
    if (saved) {
      return { ...DEFAULT_WHATSAPP_CONFIG, ...JSON.parse(saved) };
    }
  } catch (e) {
    console.error('Failed to parse saved whatsapp settings', e);
  }
  return DEFAULT_WHATSAPP_CONFIG;
}

export function saveStoredWhatsAppConfig(config: Partial<WhatsAppConfig>): WhatsAppConfig {
  const current = getStoredWhatsAppConfig();
  const updated: WhatsAppConfig = { ...current, ...config };
  localStorage.setItem('settings:whatsapp', JSON.stringify(updated));
  
  // If desktop bridge is available, sync to SQLite preferences
  try {
    const bridge = (window as any).omsDesktop;
    if (bridge?.setPreference) {
      bridge.setPreference('settings:whatsapp', JSON.stringify(updated));
    }
  } catch (e) {
    console.warn('Could not sync whatsapp settings to desktop preference', e);
  }
  return updated;
}

export interface SendWhatsAppResult {
  success: boolean;
  method: 'api' | 'wa.me';
  url?: string;
  error?: string;
  provider: string;
}

/**
 * Sends a WhatsApp message using the active provider (UltraMsg, GreenAPI, Meta Cloud, or Direct wa.me).
 */
export async function sendWhatsAppMessage(options: {
  phone: string;
  message: string;
  config?: WhatsAppConfig;
  fallbackToWaMe?: boolean;
}): Promise<SendWhatsAppResult> {
  const config = options.config || getStoredWhatsAppConfig();
  const formattedPhone = cleanPhoneForWhatsApp(options.phone);
  const waUrl = formattedPhone 
    ? `https://wa.me/${formattedPhone}?text=${encodeURIComponent(options.message)}`
    : `https://wa.me/?text=${encodeURIComponent(options.message)}`;

  // 1. Direct wa.me mode
  if (config.provider === 'direct') {
    if (options.fallbackToWaMe !== false && typeof window !== 'undefined') {
      window.open(waUrl, '_blank');
    }
    return { success: true, method: 'wa.me', url: waUrl, provider: 'direct' };
  }

  // First try the local backend route /api/whatsapp/send (avoids CORS)
  try {
    const backendRes = await fetch('/api/whatsapp/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        phone: formattedPhone,
        message: options.message,
        config
      })
    });
    if (backendRes.ok) {
      const backendData = await backendRes.json();
      if (backendData.ok) {
        return { success: true, method: 'api', provider: config.provider };
      }
    }
  } catch {
    // If backend route not reachable (e.g. static web), proceed to client-side API calls
  }

  // 2. UltraMsg API (Client-side)
  if (config.provider === 'ultramsg' && config.instanceId && config.token) {
    try {
      const endpoint = `https://api.ultramsg.com/${config.instanceId}/messages/chat`;
      const params = new URLSearchParams();
      params.append('token', config.token);
      params.append('to', formattedPhone);
      params.append('body', options.message);

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: params.toString()
      });
      const data = await res.json();
      if (data && (data.sent === 'true' || data.sent === true || data.id)) {
        return { success: true, method: 'api', provider: 'ultramsg' };
      } else {
        throw new Error(data?.message || 'UltraMsg API rejected message');
      }
    } catch (err: any) {
      console.warn('UltraMsg API failed, falling back to wa.me:', err);
      if (options.fallbackToWaMe !== false && typeof window !== 'undefined') {
        window.open(waUrl, '_blank');
      }
      return { success: false, method: 'wa.me', url: waUrl, error: err.message, provider: 'ultramsg' };
    }
  }

  // 3. Green API (Client-side)
  if (config.provider === 'greenapi' && config.greenIdInstance && config.greenApiToken) {
    try {
      const endpoint = `https://api.green-api.com/waInstance${config.greenIdInstance}/sendMessage/${config.greenApiToken}`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chatId: `${formattedPhone}@c.us`,
          message: options.message
        })
      });
      const data = await res.json();
      if (data && data.idMessage) {
        return { success: true, method: 'api', provider: 'greenapi' };
      } else {
        throw new Error(data?.message || 'Green API rejected message');
      }
    } catch (err: any) {
      console.warn('Green API failed, falling back to wa.me:', err);
      if (options.fallbackToWaMe !== false && typeof window !== 'undefined') {
        window.open(waUrl, '_blank');
      }
      return { success: false, method: 'wa.me', url: waUrl, error: err.message, provider: 'greenapi' };
    }
  }

  // Fallback to wa.me
  if (options.fallbackToWaMe !== false && typeof window !== 'undefined') {
    window.open(waUrl, '_blank');
  }
  return { success: true, method: 'wa.me', url: waUrl, provider: 'direct' };
}

export async function sendOrderReadyWhatsApp(options: {
  phone: string;
  customerName: string;
  orderNumber: string;
  totalFormatted: string;
  language?: 'ar' | 'en';
  publicServerUrl?: string;
  config?: WhatsAppConfig;
  fallbackToWaMe?: boolean;
}): Promise<SendWhatsAppResult> {
  const cfg = options.config || getStoredWhatsAppConfig();
  const invoiceUrl = buildPublicOrderUrl('invoice', options.orderNumber, options.publicServerUrl);
  const isAr = options.language !== 'en';
  const message = isAr
    ? renderWhatsAppTemplate(cfg.orderReadyTemplate || DEFAULT_WHATSAPP_CONFIG.orderReadyTemplate!, {
        customerName: options.customerName,
        orderNumber: options.orderNumber,
        total: options.totalFormatted,
        invoiceUrl
      })
    : `Hello ${options.customerName},\nYour order *#${options.orderNumber}* (${options.totalFormatted}) at *Your Company* is now ready! ✨📦\nDigital Invoice: ${invoiceUrl}\nContact: `;

  return sendWhatsAppMessage({
    phone: options.phone,
    message,
    config: cfg,
    fallbackToWaMe: options.fallbackToWaMe
  });
}

export async function sendDeliveryAlertWhatsApp(options: {
  phone: string;
  customerName: string;
  orderNumber: string;
  status: 'Pending' | 'Out for Delivery' | 'Delivered';
  address: string;
  driverName?: string;
  driverPhone?: string;
  language?: 'ar' | 'en';
  publicServerUrl?: string;
  config?: WhatsAppConfig;
  fallbackToWaMe?: boolean;
}): Promise<SendWhatsAppResult> {
  const cfg = options.config || getStoredWhatsAppConfig();
  const isAr = options.language !== 'en';
  const invoiceUrl = buildPublicOrderUrl('invoice', options.orderNumber, options.publicServerUrl);
  const trackingUrl = buildPublicOrderUrl('track', options.orderNumber, options.publicServerUrl);
  const driverLabel = options.driverName
    ? `${options.driverName}${options.driverPhone ? ` - ${options.driverPhone}` : ''}`
    : (isAr ? 'سائق التوصيل' : 'Delivery Courier');

  let message = '';
  if (options.status === 'Delivered') {
    message = isAr
      ? `مرحباً ${options.customerName}،\nيسر إدارة *متجرنا* إعلامك بأنه تم تسليم طلبك رقم *${options.orderNumber}* بنجاح! 📦✨\n\n📄 *رابط الفاتورة المعتمدة:* ${invoiceUrl}\n\nنتمنى لك تجربة متميزة ويسعدنا دائماً خدمتك.\nمتجرنا — هاتف: `
      : `Hello ${options.customerName},\n*Your Company* confirms your order *#${options.orderNumber}* has been delivered! 📦✨\n📄 Invoice: ${invoiceUrl}`;
  } else if (options.status === 'Out for Delivery') {
    if (isAr && cfg.trackingMessageTemplate) {
      message = renderWhatsAppTemplate(cfg.trackingMessageTemplate, {
        customerName: options.customerName,
        orderNumber: options.orderNumber,
        driverName: driverLabel,
        trackingUrl,
        invoiceUrl
      });
    } else {
      message = isAr
        ? `مرحباً ${options.customerName}،\nطلبك رقم *${options.orderNumber}* جاهز وفي الطريق إليك مع المندوب (${driverLabel}). 🚚\nالعنوان: ${options.address}\n\n📍 *تتبع مسار الشحنة:* ${trackingUrl}\n📄 *الفاتورة الرقمية:* ${invoiceUrl}\n\nمتجرنا — هاتف: `
        : `Hello ${options.customerName},\nYour order *#${options.orderNumber}* is out for delivery with (${driverLabel}). 🚚\nAddress: ${options.address}\n📍 Track: ${trackingUrl}\n📄 Invoice: ${invoiceUrl}`;
    }
  } else {
    message = isAr
      ? `مرحباً ${options.customerName}،\nتم تجهيز وتأكيد طلبك رقم *${options.orderNumber}* للتوصيل إلى: ${options.address}. 📦🚚\n\n📍 *تتبع الطلب:* ${trackingUrl}\n📄 *رابط الفاتورة المعتمدة:* ${invoiceUrl}\n\nمتجرنا — هاتف: `
      : `Hello ${options.customerName},\nYour order *#${options.orderNumber}* is ready and scheduled for delivery to: ${options.address}.\n📍 Track: ${trackingUrl}\n📄 Invoice: ${invoiceUrl}`;
  }

  return sendWhatsAppMessage({
    phone: options.phone,
    message,
    config: cfg,
    fallbackToWaMe: options.fallbackToWaMe
  });
}

export async function sendOverduePaymentWhatsApp(options: {
  phone: string;
  customerName: string;
  referenceNumber: string;
  amountDueFormatted: string;
  dueDate?: string;
  language?: 'ar' | 'en';
  config?: WhatsAppConfig;
  fallbackToWaMe?: boolean;
}): Promise<SendWhatsAppResult> {
  const cfg = options.config || getStoredWhatsAppConfig();
  const isAr = options.language !== 'en';
  const dueDateText = options.dueDate
    ? (isAr ? ` (تاريخ الاستحقاق: ${options.dueDate})` : ` (Due Date: ${options.dueDate})`)
    : '';

  const message = isAr
    ? renderWhatsAppTemplate(cfg.paymentReminderTemplate || DEFAULT_WHATSAPP_CONFIG.paymentReminderTemplate!, {
        customerName: options.customerName,
        referenceNumber: options.referenceNumber,
        amountDue: options.amountDueFormatted,
        dueDateText
      })
    : `Hello ${options.customerName},\nFriendly payment reminder regarding (${options.referenceNumber}) with an overdue/outstanding balance of *${options.amountDueFormatted}*${dueDateText}.\nYou may settle conveniently via BenefitPay or at Your Company showroom.\nContact: `;

  return sendWhatsAppMessage({
    phone: options.phone,
    message,
    config: cfg,
    fallbackToWaMe: options.fallbackToWaMe
  });
}
