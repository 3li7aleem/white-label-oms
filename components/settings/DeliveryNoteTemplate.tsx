import React from 'react';
import { Delivery, Order, Customer } from '../../types';
import { useTranslation } from '../../contexts/LanguageContext';
import { useAppContext } from '../../contexts/AppContext';
import { useSettings } from '../../contexts/SettingsContext';
import { StorageImage } from '../StorageImage';
import { getBrandAssets } from '../../lib/brandAssets';
import { MH_A4_METRICS, MH_BODY_BOUNDS } from '../../lib/letterheadLayout';

interface DeliveryNoteTemplateProps {
  delivery: Delivery;
  settings: ReturnType<typeof useSettings>['settings'];
  sampleOrder?: Order;
  sampleCustomer?: Customer;
  bodyOnly?: boolean;
}

const DeliveryNoteTemplate: React.FC<DeliveryNoteTemplateProps> = ({
  delivery,
  settings,
  sampleOrder,
  sampleCustomer,
  bodyOnly = false,
}) => {
  const BRAND = getBrandAssets();
  const { t, language, formatDate } = useTranslation();
  const { orders, customers, products, drivers } = useAppContext();
  const isAr = language === 'ar';

  const order = sampleOrder || orders.find(s => s.id === delivery.orderId);
  const customer = sampleCustomer || customers.find(c => c.id === delivery.customerId);
  const driver = drivers.find(d => d.id === delivery.driverId);

  if (!order || !customer) {
    return (
      <div className="p-6 text-slate-900 bg-white">
        <p>Error: Could not find order or customer details for this delivery.</p>
      </div>
    );
  }

  const bodyBlocks = (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="space-y-4 text-slate-900 font-sans text-xs"
      style={{ direction: isAr ? 'rtl' : 'ltr', letterSpacing: '0px' }}
    >
      {/* Title Banner */}
      <div
        data-print-block="delivery-title"
        className="flex flex-wrap justify-between items-center pb-2.5 border-b-2 border-[#0A222D] gap-2"
      >
        <div className="px-4 py-1.5 rounded-lg bg-[#0A222D] text-white font-bold text-sm">
          {t('delivery.print_modal.delivery_note_title')} #{order.orderNumber}
        </div>
        <div className="text-xs font-semibold text-slate-600">
          {isAr ? 'التاريخ: ' : 'Date: '} {formatDate(order.date)}
        </div>
      </div>

      {/* Deliver To */}
      <div
        data-print-block="delivery-recipient"
        className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-1"
      >
        <p className="font-bold text-slate-700">{t('delivery.print_modal.deliver_to')}:</p>
        <p className="font-bold text-sm text-slate-900">{customer.name}</p>
        {(delivery.address || customer.address) && (
          <p className="text-slate-600">{delivery.address || customer.address}</p>
        )}
        {customer.phone && (
          <p dir="ltr" className="text-start font-mono font-semibold text-slate-700">
            {customer.phone}
          </p>
        )}
      </div>

      {/* Items Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200">
        <table data-print-table="delivery-items" className="w-full text-xs text-start border-collapse">
          <thead>
            <tr className="bg-[#0A222D] text-white">
              <th className="p-2.5 w-14 text-center">{t('delivery.print_modal.sl_no')}</th>
              <th className="p-2.5 w-20 text-center">{isAr ? 'الصورة' : 'Image'}</th>
              <th className="p-2.5">{t('delivery.print_modal.description')}</th>
              <th className="p-2.5 w-20 text-center">{t('orders.print_modal.qty')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {order.items.map((item, index) => {
              const product = products.find(p => p.id === item.productId);
              return (
                <tr key={`${item.productId}-${index}`} className="bg-white">
                  <td className="p-2.5 text-center font-semibold text-slate-600">{index + 1}</td>
                  <td className="p-2 text-center">
                    {product?.imageUrl ? (
                      <StorageImage
                        src={product.imageUrl}
                        alt={product?.name}
                        className="w-11 h-11 object-cover mx-auto rounded border border-slate-200"
                        crossOrigin="anonymous"
                      />
                    ) : '-'}
                  </td>
                  <td className="p-2.5 font-semibold text-slate-900">{item.name || product?.name || 'N/A'}</td>
                  <td className="p-2.5 text-center font-bold">{item.quantity}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Delivery Terms */}
      <div data-print-block="delivery-notice" className="text-xs space-y-1 bg-slate-50 p-3 rounded-xl border border-slate-200 whitespace-pre-wrap text-slate-600">
        {settings.deliveryNoteNotice}
      </div>

      {/* Signatures */}
      <div data-print-block="delivery-signatures" className="grid grid-cols-2 gap-8 pt-4 border-t border-slate-200 text-xs text-center">
        <div>
          <p className="font-bold text-slate-700 mb-12">{t('delivery.print_modal.delivered_by')}</p>
          <p className="text-slate-600 mb-2">{driver?.name || t('general.not_applicable')}</p>
          <div className="w-44 mx-auto border-b border-dashed border-slate-300" />
        </div>
        <div>
          <p className="font-bold text-slate-700 mb-14">{t('delivery.print_modal.received_by')}</p>
          <div className="w-44 mx-auto border-b border-dashed border-slate-300" />
        </div>
      </div>

      {/* Delivery Note Contact */}
      <div data-print-block="delivery-footer-note" className="text-center text-xs font-semibold text-slate-500 pt-1">
        <p>{settings.deliveryNoteContact}</p>
        <p>{settings.deliveryNoteThankYou}</p>
      </div>
    </div>
  );

  if (bodyOnly) {
    return bodyBlocks;
  }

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
        style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: 'auto', display: 'block' }}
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
        style={{ position: 'absolute', bottom: 0, left: 0, width: '100%', height: 'auto', display: 'block' }}
      />
    </div>
  );
};

export default DeliveryNoteTemplate;
