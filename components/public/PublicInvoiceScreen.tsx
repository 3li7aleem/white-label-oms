import React, { useContext, useEffect, useState } from 'react';
import { Printer, CheckCircle2, ShieldCheck, ArrowRight, Share2, Phone, QrCode, Package, Lock } from 'lucide-react';
import { getSupabaseInvoiceShare } from '../../src/dataService';
import { formatBahrainDate, formatBahrainTime } from '../../lib/utils';
import { AppContext } from '../../contexts/AppContext';
import {
  buildOrderVerificationUrl,
  decryptInvoicePayload,
  expandCompactVerificationOrder,
  parseShortVerificationCode,
  verifyShortOrderSignature
} from '../../lib/invoiceCrypto';
import { generateBrandedQrDataUrl } from '../../lib/qrWithLogo';
import { printDocumentCleanly } from '../../lib/printExportHelper';

function enrichOrderFromLocalData(
  rawOrder: any,
  localProducts: any[] = [],
  localCustomers: any[] = []
): any {
  if (!rawOrder || typeof rawOrder !== 'object') return rawOrder;
  const cust = localCustomers.find(c => c.id === rawOrder.customerId);
  const items = Array.isArray(rawOrder.items) ? rawOrder.items : [];
  return {
    ...rawOrder,
    customerName: rawOrder.customerName || cust?.name,
    customerPhone: rawOrder.customerPhone || cust?.phone,
    items: items.map((item: any) => {
      const prod = localProducts.find(
        p => p.id === item.productId || (item.sku && p.sku === item.sku) || (item.productId && p.sku === item.productId)
      );
      return {
        ...item,
        name: item.name || item.productName || prod?.name,
        sku: item.sku || prod?.sku,
        imageUrl: item.imageUrl || prod?.imageUrl || ''
      };
    })
  };
}

async function enrichOrderWithProductsAndCustomer(
  rawOrder: any,
  localProducts: any[] = [],
  localCustomers: any[] = []
): Promise<any> {
  if (!rawOrder || typeof rawOrder !== 'object') return rawOrder;

  const preEnriched = enrichOrderFromLocalData(rawOrder, localProducts, localCustomers);
  let customerName = preEnriched.customerName;
  let customerPhone = preEnriched.customerPhone;

  const rawItems: any[] = Array.isArray(preEnriched.items) ? preEnriched.items : [];
  const enrichedItems = await Promise.all(
    rawItems.map(async (item) => {
      if (item.name && item.imageUrl) return item;
      return {
        ...item,
        name: item.name || item.productName,
        imageUrl: item.imageUrl || ''
      };
    })
  );

  return {
    ...preEnriched,
    customerName: customerName || preEnriched.customerName,
    customerPhone: customerPhone || preEnriched.customerPhone,
    items: enrichedItems
  };
}

async function resolveOrderCandidate(
  lookupId: string,
  ctxOrders: any[],
  ctxProducts: any[],
  ctxCustomers: any[],
  hubUrl: string
): Promise<{ order?: any; html?: string } | null> {
  if (!lookupId) return null;

  const inMemoryOrder = ctxOrders.find(
    o => o.orderNumber === lookupId || o.id === lookupId
  );
  if (inMemoryOrder) {
    return { order: enrichOrderFromLocalData(inMemoryOrder, ctxProducts, ctxCustomers) };
  }

  try {
    const cachedRaw = localStorage.getItem('oms_recent_verified_orders');
    if (cachedRaw) {
      const cachedList = JSON.parse(cachedRaw);
      if (Array.isArray(cachedList)) {
        const found = cachedList.find((o: any) => o?.orderNumber === lookupId || o?.id === lookupId);
        if (found) {
          return { order: enrichOrderFromLocalData(found, ctxProducts, ctxCustomers) };
        }
      }
    }
  } catch {}

  if (typeof window !== 'undefined' && (window as any).omsDesktop) {
    try {
      const list = await (window as any).omsDesktop.call('list', 'orders');
      const match = Array.isArray(list) ? list.find((o: any) => o.orderNumber === lookupId || o.id === lookupId) : null;
      if (match) {
        const prods = await (window as any).omsDesktop.call('list', 'products').catch(() => []);
        const custs = await (window as any).omsDesktop.call('list', 'customers').catch(() => []);
        return { order: enrichOrderFromLocalData(match, prods || [], custs || []) };
      }
    } catch {}
  }

  const candidateBases = [
    hubUrl,
    'http://localhost:3050',
    'http://localhost:3051'
  ].filter(Boolean);

  for (const base of candidateBases) {
    try {
      const res = await fetch(`${base.replace(/\/+$/, '')}/invoice/${encodeURIComponent(lookupId)}`);
      if (res.ok) {
        const html = await res.text();
        if (html && html.includes('فاتورة مبيعات') && !html.includes('<div id="root"></div>')) {
          return { html };
        }
      }
    } catch {}
  }

  return null;
}

export const PublicInvoiceScreen: React.FC = () => {
  const appCtx = useContext(AppContext);
  const ctxOrders = appCtx?.orders || [];
  const ctxProducts = appCtx?.products || [];
  const ctxCustomers = appCtx?.customers || [];

  const [invoiceHtml, setInvoiceHtml] = useState<string | null>(null);
  const [orderData, setOrderData] = useState<any | null>(null);
  const [qrCodeUrl, setQrCodeUrl] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  let orderId = '';
  let hubUrl = '';
  let inlineData = '';
  let verifyToken = '';
  let shareToken = '';

  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    shareToken = new URLSearchParams(window.location.hash.slice(1)).get('share') || '';
    const q = params.get('invoice') || params.get('id') || params.get('order');
    hubUrl = params.get('hub') || '';
    inlineData = params.get('d') || '';
    verifyToken = params.get('verify') || params.get('v') || '';

    if (q) {
      orderId = q.trim();
    } else {
      const match = window.location.pathname.match(/\/(?:invoice|verify)\/([^/?#]+)/) || window.location.hash.match(/(?:invoice|verify)\/([^/?#]+)/);
      if (match) orderId = decodeURIComponent(match[1].trim());
    }
  }

  useEffect(() => {
    let active = true;

    const tryFetchInvoice = async () => {
      if (shareToken) {
        const snapshot = /^[a-f0-9]{48}$/.test(shareToken)
          ? await getSupabaseInvoiceShare(shareToken).catch(() => null)
          : null;
        if (active) {
          setOrderData(snapshot);
          setError(snapshot ? null : 'تعذّر فتح رابط الفاتورة. يرجى المحاولة مرة أخرى أو التواصل مع المعرض.');
          setLoading(false);
        }
        return;
      }
      // 1. Short signed verification link (`?v=ORD-1020-A9X4K2M8Q7`) OR encrypted `MH1.*` token
      if (verifyToken) {
        const decrypted = decryptInvoicePayload(verifyToken);
        if (decrypted) {
          const expanded = enrichOrderFromLocalData(
            expandCompactVerificationOrder(decrypted),
            ctxProducts,
            ctxCustomers
          );
          if (active) {
            setOrderData(expanded);
            setError(null);
            setLoading(false);
          }
          if (expanded.items?.some((it: any) => !it.imageUrl && it.productId)) {
            enrichOrderWithProductsAndCustomer(expanded, ctxProducts, ctxCustomers)
              .then(enriched => {
                if (active && enriched) setOrderData(enriched);
              })
              .catch(() => {});
          }
          return;
        }

        const parsedShort = parseShortVerificationCode(verifyToken);
        if (parsedShort) {
          const resolved = await resolveOrderCandidate(
            parsedShort.orderNumber,
            ctxOrders,
            ctxProducts,
            ctxCustomers,
            hubUrl
          );
          if (resolved?.order && verifyShortOrderSignature(resolved.order, verifyToken)) {
            if (active) {
              setOrderData({ ...resolved.order, verifiedSignature: true });
              setError(null);
              setLoading(false);
            }
            return;
          }
          if (active) {
            setError(
              resolved?.order
                ? 'رابط التحقق المشفر غير صالح أو تم التلاعب به.'
                : `تعذر العثور على الفاتورة رقم "${parsedShort.orderNumber}" للتحقق منها حالياً.`
            );
            setLoading(false);
          }
          return;
        }

        if (active) {
          setError('رابط التحقق المشفر غير صالح أو تم التلاعب به.');
          setLoading(false);
        }
        return;
      }

      // 2. Legacy base64 inline snapshot (`?d=...`)
      if (inlineData) {
        try {
          const decodedStr = decodeURIComponent(escape(atob(inlineData)));
          const parsed = JSON.parse(decodedStr);
          if (parsed && (parsed.orderNumber || parsed.total)) {
            const immediate = enrichOrderFromLocalData(parsed, ctxProducts, ctxCustomers);
            if (active) {
              setOrderData(immediate);
              setError(null);
              setLoading(false);
            }
            enrichOrderWithProductsAndCustomer(immediate, ctxProducts, ctxCustomers)
              .then(enriched => {
                if (active && enriched) setOrderData(enriched);
              })
              .catch(() => {});
            return;
          }
        } catch (e) {
          console.warn('Failed to parse inline invoice data:', e);
        }
      }

      if (!orderId) {
        if (active) {
          setError('رقم الفاتورة غير محدد.');
          setLoading(false);
        }
        return;
      }

      // 3. Direct invoice lookup (`?invoice=ORD-1020`)
      const resolved = await resolveOrderCandidate(
        orderId,
        ctxOrders,
        ctxProducts,
        ctxCustomers,
        hubUrl
      );
      if (resolved?.order) {
        if (active) {
          setOrderData(resolved.order);
          setError(null);
          setLoading(false);
        }
        return;
      }
      if (resolved?.html) {
        if (active) {
          setInvoiceHtml(resolved.html);
          setError(null);
          setLoading(false);
        }
        return;
      }

      if (active) {
        setError(`تعذر العثور على الفاتورة رقم "${orderId}". يرجى مسح رمز الـ QR المشفر من الفاتورة أو مراجعة إدارة المعرض.`);
        setLoading(false);
      }
    };

    tryFetchInvoice();
    return () => { active = false; };
  }, [orderId, hubUrl, inlineData, verifyToken, shareToken, ctxOrders.length, ctxProducts.length]);

  useEffect(() => {
    if (!orderData && !orderId) return;
    const verifyUrl = shareToken ? window.location.href : orderData
      ? buildOrderVerificationUrl(orderData, ctxCustomers, ctxProducts)
      : `${window.location.origin}/?invoice=${encodeURIComponent(orderId)}`;
    let savedLogo: string | undefined;
    try {
      savedLogo = localStorage.getItem('settings:logoUrl') || undefined;
    } catch {}
    generateBrandedQrDataUrl(verifyUrl, {
      logoUrl: savedLogo,
      size: 420,
      margin: 3,
      darkColor: '#0f172a',
      borderColor: '#cbd5e1',
      includeLogo: true
    })
      .then(setQrCodeUrl)
      .catch(() => {});
  }, [orderData, orderId, shareToken, ctxCustomers, ctxProducts]);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4" dir="rtl">
        <div className="w-12 h-12 border-4 border-amber-500 border-t-transparent rounded-full animate-spin mb-4" />
        <p className="text-slate-600 font-bold text-sm">جاري جلب وتوثيق بيانات الفاتورة الرقمية...</p>
      </div>
    );
  }

  if (error || (!invoiceHtml && !orderData)) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4" dir="rtl">
        <div className="max-w-md w-full bg-white rounded-2xl shadow-xl border border-slate-200 p-8 text-center">
          <div className="w-16 h-16 bg-amber-50 text-amber-600 rounded-full flex items-center justify-center mx-auto mb-4 font-bold text-2xl shadow-inner">
            📄
          </div>
          <h2 className="text-xl font-black text-slate-900 mb-2">متجرنا</h2>
          <p className="text-slate-600 text-sm mb-6">{error || 'لم يتم العثور على الفاتورة المطلوبة.'}</p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-2">
            <a
              href="/"
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition shadow"
            >
              <span>الانتقال للموقع الرئيسي</span>
              <ArrowRight className="w-4 h-4 rtl:rotate-180" />
            </a>
            <a
              href="tel:[رقم الهاتف]"
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-amber-500 hover:bg-amber-600 text-slate-950 rounded-xl text-xs font-black transition shadow"
            >
              <Phone className="w-4 h-4" />
              <span>الاتصال بالمعرض</span>
            </a>
          </div>
        </div>
      </div>
    );
  }

  // If server-rendered HTML was loaded, display it
  if (invoiceHtml) {
    return (
      <div className="min-h-screen bg-slate-100 p-2 sm:p-6 flex flex-col items-center">
        <div className="w-full max-w-3xl flex justify-between items-center mb-4 px-2 no-print" dir="rtl">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-600" />
            <span className="text-xs font-bold text-slate-700">فاتورة مبيعات رقمية معتمدة — متجرنا</span>
          </div>
          <button
            onClick={() => void printDocumentCleanly()}
            className="inline-flex items-center gap-2 px-4 py-2 bg-slate-900 text-white text-xs font-bold rounded-xl shadow hover:bg-slate-800 transition cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>طباعة الفاتورة</span>
          </button>
        </div>
        <div 
          className="w-full max-w-3xl bg-white rounded-2xl shadow-xl overflow-hidden border border-slate-200"
          dangerouslySetInnerHTML={{ __html: invoiceHtml }}
        />
      </div>
    );
  }

  // Otherwise, render structured order data directly
  const order = orderData;
  const items = order.items || [];
  const orderDate = order.date ? new Date(order.date) : new Date();
  const formattedDate = formatBahrainDate(orderDate, 'ar-BH', { year: 'numeric', month: 'long', day: 'numeric' });
  const formattedTime = formatBahrainTime(orderDate, 'ar-BH', { hour: '2-digit', minute: '2-digit' });
  const subtotal = Number(order.subtotal || order.total || 0).toFixed(3);
  const discount = Number(order.discount || 0).toFixed(3);
  const total = Number(order.total || 0).toFixed(3);
  const rawVatSum = items.reduce((sum: number, it: any) => sum + Number(it?.vatAmount || 0), 0);
  const vatAmount = Number(order.vatAmount || rawVatSum || 0).toFixed(3);

  const handleWhatsAppShare = () => {
    const shareUrl = shareToken ? window.location.href : buildOrderVerificationUrl(order, ctxCustomers, ctxProducts);
    const text = `فاتورة مبيعات رقمية موثقة من متجرنا رقم ${order.orderNumber || order.id} بمبلغ ${total} د.ب.\nرابط الفاتورة المعتمدة:\n${shareUrl}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
  };

  return (
    <div className="min-h-screen bg-slate-100 p-2 sm:p-6 flex flex-col items-center font-sans selection:bg-amber-500 selection:text-slate-950" dir="rtl">
      {/* Top Action Bar */}
      <div className="w-full max-w-3xl flex justify-between items-center mb-4 px-2 no-print">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-emerald-600" />
          <span className="text-xs sm:text-sm font-bold text-slate-800">
            فاتورة مبيعات رقمية معتمدة — متجرنا
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleWhatsAppShare}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow transition cursor-pointer"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">مشاركة واتساب</span>
          </button>
          <button
            onClick={() => void printDocumentCleanly()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl shadow transition cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>طباعة</span>
          </button>
        </div>
      </div>

      {/* Main Invoice Card */}
      <div className="w-full max-w-3xl bg-white rounded-3xl shadow-2xl overflow-hidden border border-slate-200">
        {/* Brand Banner Header */}
        <div className="bg-gradient-to-r from-slate-950 via-slate-900 to-slate-950 text-white p-6 sm:p-8 relative overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative z-10">
            <div>
              <div className="inline-flex items-center gap-2 bg-amber-500/20 text-amber-300 border border-amber-500/30 px-3 py-1 rounded-full text-xs font-bold mb-3">
                <CheckCircle2 className="w-3.5 h-3.5 text-amber-400" />
                <span>فاتورة مبيعات موثقة</span>
                {order.verifiedSignature && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[10px]">
                    <Lock className="w-2.5 h-2.5" />
                    <span>تحقق مشفر</span>
                  </span>
                )}
              </div>
              <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">متجرنا</h1>
              <p className="text-xs sm:text-sm text-slate-400 mt-1 font-medium">
                أجهزة المطابخ البلت-إن • أحواض استانلس ستيل • إكسسوارات وخلاطات المطابخ
              </p>
            </div>
            <div className="text-left sm:text-right rtl:sm:text-left text-xs text-slate-300 border-t sm:border-t-0 sm:border-r rtl:sm:border-r-0 rtl:sm:border-l border-slate-800 pt-3 sm:pt-0 sm:pr-4 rtl:sm:pr-0 rtl:sm:pl-4 space-y-1">
              <div>هاتف المعرض: <span className="font-mono text-white"></span></div>
            </div>
          </div>
        </div>

        {/* Invoice Metadata Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 sm:p-6 bg-slate-50 border-b border-slate-200 text-xs">
          <div className="bg-white p-3 rounded-xl border border-slate-200/80 shadow-2xs">
            <span className="text-slate-500 text-[11px] block font-medium mb-1">رقم الفاتورة</span>
            <span className="font-mono font-black text-amber-600 text-sm">{order.orderNumber || order.id}</span>
          </div>
          <div className="bg-white p-3 rounded-xl border border-slate-200/80 shadow-2xs">
            <span className="text-slate-500 text-[11px] block font-medium mb-1">تاريخ ووقت الإصدار</span>
            <span className="font-bold text-slate-800 text-[11px]">{formattedDate}</span>
            <span className="block font-mono text-[10px] text-slate-400">{formattedTime}</span>
          </div>
          <div className="bg-white p-3 rounded-xl border border-slate-200/80 shadow-2xs">
            <span className="text-slate-500 text-[11px] block font-medium mb-1">العميل</span>
            <span className="font-bold text-slate-800 truncate block">{order.customerName || 'عميل نقدي'}</span>
            {order.customerPhone && <span className="font-mono text-[10px] text-slate-400">{order.customerPhone}</span>}
          </div>
          <div className="bg-white p-3 rounded-xl border border-slate-200/80 shadow-2xs">
            <span className="text-slate-500 text-[11px] block font-medium mb-1">طريقة وسداد الدفع</span>
            <span className="font-bold text-emerald-600 flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3" />
              <span>مدفوعة ({order.paymentMethod === 'BenefitPay' ? 'بنفت بي' : order.paymentMethod === 'Card' ? 'بطاقة' : order.paymentMethod === 'Split' ? 'دفع مزدوج' : 'نقداً'})</span>
            </span>
          </div>
        </div>

        {/* Line Items Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100/80 border-b border-slate-200 text-slate-600 text-[11px] font-bold">
                <th className="py-3 px-4 w-12 text-center">#</th>
                <th className="py-3 px-3 w-16 text-center">الصورة</th>
                <th className="py-3 px-4">الصنف / البيان</th>
                <th className="py-3 px-4 text-center w-20">الكمية</th>
                <th className="py-3 px-4 text-left w-24">سعر الوحدة</th>
                <th className="py-3 px-4 text-left w-28">الإجمالي</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((item: any, idx: number) => {
                const itemPrice = Number(item.price || 0).toFixed(3);
                const itemTotal = (Number(item.price || 0) * (item.quantity || 1)).toFixed(3);
                return (
                  <tr key={idx} className="hover:bg-slate-50/60 transition-colors">
                    <td className="py-3 px-4 text-center text-slate-400 font-mono">{idx + 1}</td>
                    <td className="py-2.5 px-3 text-center">
                      {item.imageUrl ? (
                        <img src={item.imageUrl} alt={item.name || 'Product'} className="w-12 h-12 rounded-xl object-cover border border-slate-200 bg-slate-50 mx-auto" />
                      ) : (
                        <div className="w-12 h-12 rounded-xl border border-slate-200 bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                          <Package className="w-5 h-5" />
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900">{item.name || item.productName || `صنف #${idx + 1}`}</div>
                      {item.sku && <div className="text-[10px] font-mono text-slate-400">SKU: {item.sku}</div>}
                    </td>
                    <td className="py-3 px-4 text-center font-bold text-slate-800">{item.quantity || 1}</td>
                    <td className="py-3 px-4 text-left font-mono text-slate-700">{itemPrice} د.ب</td>
                    <td className="py-3 px-4 text-left font-mono font-bold text-slate-900">{itemTotal} د.ب</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Totals, QR Verification & Financial Breakdown */}
        <div className="p-6 bg-slate-50/60 border-t border-slate-200 flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-4">
          <div className="flex items-center gap-3.5 bg-white p-3.5 rounded-2xl border border-slate-200 shadow-sm">
            {qrCodeUrl ? (
              <img src={qrCodeUrl} alt="Invoice Verification QR Code" className="w-28 h-28 rounded-xl border border-slate-200 bg-white p-1 shrink-0 object-contain" />
            ) : (
              <div className="w-28 h-28 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-400 shrink-0">
                <QrCode className="w-8 h-8" />
              </div>
            )}
            <div className="text-xs text-slate-500 max-w-xs space-y-1">
              <p className="font-bold text-slate-800">رمز التحقق (QR Code)</p>
              <p className="text-[11px] leading-relaxed">
                امسح الرمز للوصول السريع لهذه الفاتورة الرقمية المعتمدة والتحقق من الأصناف والسداد.
              </p>
            </div>
          </div>

          <div className="w-full sm:w-72 bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-2 text-xs">
            <div className="flex justify-between text-slate-600">
              <span>المجموع الفرعي:</span>
              <span className="font-mono font-bold text-slate-800">{subtotal} د.ب</span>
            </div>
            {Number(discount) > 0 && (
              <div className="flex justify-between text-emerald-600 font-bold">
                <span>الخصم المطبق:</span>
                <span className="font-mono">-{discount} د.ب</span>
              </div>
            )}
            {Number(vatAmount) > 0 && (
              <div className="flex justify-between text-slate-500 text-[11px]">
                <span>قيمة مضافة:</span>
                <span className="font-mono font-semibold">{vatAmount} د.ب</span>
              </div>
            )}
            <div className="pt-2 border-t-2 border-slate-900 flex justify-between items-center text-sm font-black">
              <span className="text-slate-900">المبلغ الإجمالي النهائي:</span>
              <span className="font-mono text-base text-amber-600">{total} د.ب</span>
            </div>
          </div>
        </div>

        {/* Official Verification Seal Footer */}
        <div className="p-4 bg-emerald-50 border-t border-emerald-200/80 text-emerald-900 flex items-center gap-3 text-xs">
          <ShieldCheck className="w-6 h-6 text-emerald-600 shrink-0" />
          <div>
            <span className="font-bold block">توثيق نظام Business OMS المعتمد:</span>
            <span className="text-[11px] text-emerald-800">
              تم إصدار وتوثيق هذه الفاتورة إلكترونياً وهي مسجلة في قاعدة البيانات الرسمية لمتجرنا وتعتبر سنداً قانونياً معتمداً.
            </span>
          </div>
        </div>
      </div>

      <style>{`
        @media print {
          body { background: #fff !important; padding: 0 !important; }
          .no-print { display: none !important; }
        }
      `}</style>
    </div>
  );
};

export default PublicInvoiceScreen;
