import React, { useState, useEffect } from 'react';
import { Order } from '../../types';
import { useTranslation } from '../../contexts/LanguageContext';
import { shiftBahrainDateString } from '../../lib/utils';
import { useAppContext } from '../../contexts/AppContext';
import { useSettings } from '../../contexts/SettingsContext';
import { StorageImage } from '../StorageImage';
import { shareInvoice } from '../../lib/publicInvoiceShare';
import { generateBrandedQrDataUrl } from '../../lib/qrWithLogo';
import { getBrandAssets } from '../../lib/brandAssets';
import { MH_A4_METRICS, MH_BODY_BOUNDS } from '../../lib/letterheadLayout';

interface InvoiceTemplateProps {
  order: Order;
  settings: ReturnType<typeof useSettings>['settings'];
  /** Set true inside paginated `LetterheadPreviewShell`, false for standalone Settings thumbnail preview */
  bodyOnly?: boolean;
  onQrPending?: (pending: boolean) => void;
}

const InvoiceTemplate: React.FC<InvoiceTemplateProps> = ({ order, settings, bodyOnly = false, onQrPending }) => {
  const BRAND = getBrandAssets();
  const { t, language, formatCurrency, formatNumber, formatDate, formatTime } = useTranslation();
  const { customers, products, employees } = useAppContext();

  const customer = customers.find(c => c.id === order.customerId);
  const salesperson = employees.find(e => e.id === order.employeeId);
  const isAr = language === 'ar';

  const { invoiceSettings, logoUrl, footerText } = settings;

  const {
    vatNumber = '',
    showProductImage = true,
    showWarranty = true,
    showSalesperson = true,
    showDiscount = true,
    showStampSignature = true,
    showQrCode = true,
    footerNote,
  } = (invoiceSettings as any) || {};

  const vatPercent = order.items[0]?.vatPercent || 10;
  const vatAmount = order.items.reduce((sum, item) => sum + (item.vatAmount || 0), 0);
  const [qrCodeUrl, setQrCodeUrl] = useState<string>('');
  const [qrUnavailable, setQrUnavailable] = useState(false);

  useEffect(() => {
    if (!bodyOnly || showQrCode === false) return;
    let active = true;
    setQrCodeUrl('');
    setQrUnavailable(false);
    onQrPending?.(true);
    shareInvoice(order, products).then(invoiceUrl => generateBrandedQrDataUrl(invoiceUrl, {
      logoUrl: logoUrl || undefined,
      size: 420,
      margin: 3,
      darkColor: '#0A222D',
      borderColor: '#cbd5e1',
      includeLogo: true
    }))
      .then(url => { if (active) setQrCodeUrl(url); })
      .catch(() => { if (active) setQrUnavailable(true); })
      .finally(() => { if (active) onQrPending?.(false); });
    return () => { active = false; };
  }, [bodyOnly, order, products, logoUrl, showQrCode, onQrPending]);

  const bodyBlocks = (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="space-y-3.5 text-slate-900 font-sans"
      style={{ direction: isAr ? 'rtl' : 'ltr', letterSpacing: '0px' }}
    >
      {/* Invoice Title & Metadata Strip */}
      <div
        data-print-block="invoice-meta"
        className="flex flex-wrap justify-between items-center gap-3 pb-2.5 border-b-2 border-[#0A222D]"
      >
        <div className="flex items-center gap-3">
          <div className="px-3.5 py-1.5 rounded-lg bg-[#0A222D] text-white font-bold text-sm">
            {isAr ? 'فاتورة مبيعات' : 'SALES INVOICE'}
          </div>
          <div className="text-xs text-slate-600">
            <span className="font-bold text-slate-800">{isAr ? 'رقم الفاتورة:' : 'Invoice No:'}</span>{' '}
            <span dir="ltr" className="inline-block font-mono font-black text-sm text-[#0A222D]">
              {order.orderNumber}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
          <div>
            <span className="font-bold text-slate-700">{isAr ? 'التاريخ: ' : 'Date: '}</span>
            <span>{formatDate(order.date)}</span>
          </div>
          <div>
            <span className="font-bold text-slate-700">{isAr ? 'الوقت: ' : 'Time: '}</span>
            <span>{formatTime(order.date)}</span>
          </div>
          {showSalesperson && salesperson && (
            <div>
              <span className="font-bold text-slate-700">{isAr ? 'البائع: ' : 'Salesperson: '}</span>
              <span>{salesperson.name}</span>
            </div>
          )}
        </div>
      </div>

      {/* Bill To & Payment Info Card */}
      <div
        data-print-block="customer-payment"
        className="grid grid-cols-2 gap-4 bg-slate-50 p-3.5 rounded-xl border border-slate-200 text-xs"
      >
        <div className="space-y-0.5">
          <span className="text-[11px] font-bold text-slate-500 block mb-1">
            {isAr ? 'بيانات العميل (فاتورة إلى)' : 'Billed To (Customer)'}
          </span>
          <p className="font-bold text-sm text-slate-900">
            {order.customerName || customer?.name || t('general.not_applicable')}
          </p>
          {(order.customerPhone || customer?.phone) && (
            <p className="text-slate-600">
              <span>{isAr ? 'الهاتف: ' : 'Phone: '}</span>
              <span dir="ltr" className="inline-block font-mono font-semibold">
                {order.customerPhone || customer?.phone}
              </span>
            </p>
          )}
          {customer?.address && (
            <p className="text-slate-600">
              <span>{isAr ? 'العنوان: ' : 'Address: '}</span>
              <span>{customer.address}</span>
            </p>
          )}
        </div>

        <div className="space-y-0.5 text-end">
          <span className="text-[11px] font-bold text-slate-500 block mb-1">
            {isAr ? 'طريقة السداد' : 'Payment Information'}
          </span>
          <p>
            <span className="font-bold text-slate-700">{isAr ? 'طريقة الدفع: ' : 'Method: '}</span>
            <span className="font-semibold text-slate-900">
              {t(`orders.payment_methods.${order.paymentMethod}`)}
            </span>
          </p>
          {order.benefitPayRef && (
            <p>
              <span className="font-bold text-slate-700">{isAr ? 'مرجع بنفت: ' : 'Benefit Ref: '}</span>
              <span dir="ltr" className="inline-block font-mono">{order.benefitPayRef}</span>
            </p>
          )}
          <p>
            <span className="font-bold text-slate-700">{isAr ? 'الحالة: ' : 'Status: '}</span>
            <span className="text-emerald-700 font-bold">
              {isAr ? 'مدفوعة بالكامل' : 'Paid in Full'}
            </span>
          </p>
        </div>
      </div>

      {/* Items Table (splits cleanly across pages repeating thead) */}
      <div className="overflow-hidden rounded-xl border border-slate-200">
        <table data-print-table="invoice-items" className="w-full text-xs text-start border-collapse">
          <thead>
            <tr className="bg-[#0A222D] text-white">
              <th className="px-2.5 py-2.5 w-9 text-center">#</th>
              {showProductImage !== false && (
                <th className="px-2.5 py-2.5 w-14 text-center">{isAr ? 'الصورة' : 'Image'}</th>
              )}
              <th className="px-3 py-2.5">{isAr ? 'الصنف / الوصف' : 'Item Description'}</th>
              {showWarranty && (
                <th className="px-2.5 py-2.5 text-center w-24">{isAr ? 'الضمان' : 'Warranty'}</th>
              )}
              <th className="px-2.5 py-2.5 text-center w-16">{isAr ? 'الكمية' : 'Qty'}</th>
              <th className="px-2.5 py-2.5 text-end w-24">{isAr ? 'السعر' : 'Price'}</th>
              <th className="px-3 py-2.5 text-end w-28">{isAr ? 'الإجمالي' : 'Total'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {order.items.map((item, index) => {
              const product = products.find(p => p.id === item.productId);
              const productImgUrl = product?.imageUrl || (item as any).imageUrl;
              return (
                <tr key={index} className="bg-white">
                  <td className="px-2.5 py-2 text-center text-slate-500 font-semibold">
                    {formatNumber(index + 1)}
                  </td>
                  {showProductImage !== false && (
                    <td className="px-2.5 py-1.5 text-center">
                      <StorageImage
                        src={productImgUrl}
                        alt={product?.name || item.name || 'Product'}
                        className="w-10 h-10 rounded-lg object-cover mx-auto border border-slate-200 bg-slate-50"
                        crossOrigin="anonymous"
                      />
                    </td>
                  )}
                  <td className="px-3 py-2 font-semibold text-slate-900">
                    <div>{item.name || product?.name || 'N/A'}</div>
                    <div dir="ltr" className="flex flex-wrap items-center gap-2 text-[10px] text-slate-500 font-mono mt-0.5 justify-end rtl:justify-end">
                      {(product?.sku || (item as any).sku) && <span>SKU: {product?.sku || (item as any).sku}</span>}
                      {item.serialNumber && (
                        <span className="text-slate-700 font-bold bg-slate-100 px-1.5 py-0.5 rounded">
                          S/N: {item.serialNumber}
                        </span>
                      )}
                    </div>
                  </td>
                  {showWarranty && (
                    <td className="px-2.5 py-2 text-center text-slate-600">
                      {product?.warrantyMonths ? (
                        <div className="space-y-0.5">
                          <div className="font-semibold">
                            {`${formatNumber(product.warrantyMonths)} ${t('orders.print_modal.months')}`}
                          </div>
                          {(item.warrantyEndDate || order.date) && (
                            <div dir="ltr" className="text-[10px] font-mono text-slate-500">
                              {item.warrantyEndDate || (() => {
                                return shiftBahrainDateString(order.date.slice(0, 10), product.warrantyMonths || 0, 'month');
                              })()}
                            </div>
                          )}
                        </div>
                      ) : '-'}
                    </td>
                  )}
                  <td className="px-2.5 py-2 text-center font-bold text-slate-800">
                    {formatNumber(item.quantity)}
                  </td>
                  <td className="px-2.5 py-2 text-end font-semibold">
                    {formatCurrency(item.price)}
                  </td>
                  <td className="px-3 py-2 text-end font-bold text-slate-900">
                    {formatCurrency(item.price * item.quantity)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Summary, Verification QR & Totals */}
      <div data-print-block="invoice-totals-qr" className="flex justify-between items-stretch gap-5 pt-1">
        {showQrCode !== false ? (
          <div className="flex items-center gap-3 bg-slate-50 p-3 rounded-xl border border-slate-200 flex-1 max-w-[360px]">
            {qrCodeUrl ? (
              <img
                src={qrCodeUrl}
                alt="Tax Verification QR"
                className="w-24 h-24 rounded-lg border border-slate-200 bg-white p-1 shrink-0 object-contain"
              />
            ) : (
              <div className="w-24 h-24 bg-slate-200 rounded-lg shrink-0" />
            )}
            <div className="text-[11px] text-slate-600 space-y-1 min-w-0">
              <p className="font-bold text-slate-800">
                {qrCodeUrl
                  ? (isAr ? 'امسح الرمز لعرض الفاتورة' : 'Scan to view the invoice')
                  : qrUnavailable
                    ? (isAr ? 'تعذّر إنشاء رابط عرض الفاتورة' : 'Invoice link unavailable')
                    : (isAr ? 'رمز عرض الفاتورة' : 'Invoice QR code')}
              </p>
              <p className="text-slate-500">
                {qrCodeUrl ? (isAr ? 'يُفتح من كاميرا الهاتف بدون تسجيل دخول.' : 'Open with your phone camera, without signing in.') : null}
              </p>
            </div>
          </div>
        ) : (
          <div />
        )}

        <div className="w-64 min-w-[230px] text-xs space-y-1.5 bg-slate-50 p-3.5 rounded-xl border border-slate-200 flex flex-col justify-center">
          <div className="flex justify-between py-0.5">
            <span className="text-slate-600">{t('orders.print_modal.subtotal')}:</span>
            <span className="font-semibold">{formatCurrency(order.subtotal)}</span>
          </div>
          {showDiscount && order.discount > 0 && (
            <div className="flex justify-between py-0.5 text-rose-600">
              <span>
                {t('orders.print_modal.discount')} ({formatNumber(order.discount)}%):
              </span>
              <span>- {formatCurrency(order.subtotal * (order.discount / 100))}</span>
            </div>
          )}
          {vatAmount > 0 && (
            <div className="flex justify-between py-0.5">
              <span className="text-slate-600">
                {t('orders.print_modal.vat') || 'VAT'} ({formatNumber(vatPercent)}%):
              </span>
              <span className="font-semibold">{formatCurrency(vatAmount)}</span>
            </div>
          )}
          {order.deliveryFee !== undefined && order.deliveryFee > 0 && (
            <div className="flex justify-between py-0.5">
              <span className="text-slate-600">{t('orders.print_modal.delivery_fee')}:</span>
              <span className="font-semibold">{formatCurrency(order.deliveryFee)}</span>
            </div>
          )}
          <div className="flex justify-between pt-2 border-t-2 border-[#0A222D] font-black text-sm text-slate-900">
            <span>{t('orders.print_modal.grand_total')}:</span>
            <span className="text-[#0A222D]">{formatCurrency(order.total)}</span>
          </div>
        </div>
      </div>

      {/* Signatures Reserve Space (official transparent Stamp & Signature overlays float cleanly above on the right when toggled on) */}
      {showStampSignature !== false && (
        <div
          data-print-block="invoice-signatures"
          className="grid grid-cols-2 gap-6 pt-3 border-t border-slate-200 text-xs text-center items-end"
        >
          <div className="pt-2">
            <p className="font-semibold text-slate-700 mb-14">
              {isAr ? 'اعتماد الشركة (الختم والتوقيع)' : 'Authorized Stamp & Signature'}
            </p>
            <div className="w-44 mx-auto border-b border-dashed border-slate-300" />
          </div>
          <div className="pt-2">
            <p className="font-semibold text-slate-700 mb-14">
              {isAr ? 'توقيع المستلم / العميل' : 'Customer Acceptance Signature'}
            </p>
            <div className="w-44 mx-auto border-b border-dashed border-slate-300" />
          </div>
        </div>
      )}

      {/* Editable Warranty / Footer Note */}
      <div data-print-block="invoice-note" className="text-center text-[10.5px] text-slate-500 pt-1">
        <span>
          {footerNote || footerText || (isAr ? 'البضاعة المباعة تخضع لشروط الضمان المعتمدة. يُرجى الاحتفاظ بالفاتورة الأصلية.' : 'Goods sold are subject to authorized warranty terms. Please keep the original invoice.')}
        </span>
      </div>
    </div>
  );

  if (bodyOnly) {
    return bodyBlocks;
  }

  // Standalone A4 letterhead preview (e.g. inside Settings Live Preview panel) using unmodified MH PNGs
  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="relative bg-white text-slate-900 mx-auto border border-slate-200 overflow-hidden"
      style={{
        width: `${MH_A4_METRICS.pageWidthPx}px`,
        height: `${MH_A4_METRICS.pageHeightPx}px`,
        backgroundColor: '#ffffff',
        direction: isAr ? 'rtl' : 'ltr',
        letterSpacing: '0px',
      }}
    >
      <img
        src={BRAND.header}
        alt="Your Company Official Header"
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: '100%',
          height: 'auto',
          display: 'block',
        }}
      />
      <div
        style={{
          position: 'absolute',
          top: `${MH_BODY_BOUNDS.topPx}px`,
          left: `${MH_A4_METRICS.safeMarginXPx}px`,
          right: `${MH_A4_METRICS.safeMarginXPx}px`,
          bottom: `${MH_BODY_BOUNDS.bottomPx}px`,
          overflow: 'hidden',
        }}
      >
        {bodyBlocks}
      </div>
      <img
        src={BRAND.footer}
        alt="Your Company Official Footer"
        style={{
          position: 'absolute',
          bottom: 0,
          left: 0,
          width: '100%',
          height: 'auto',
          display: 'block',
        }}
      />
    </div>
  );
};

export default InvoiceTemplate;
