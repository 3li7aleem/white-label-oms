import React, { useMemo, useState } from 'react';
import { Order } from '../../types';
import { useTranslation } from '../../contexts/LanguageContext';
import { useAppContext } from '../../contexts/AppContext';
import InvoiceTemplate from '../settings/InvoiceTemplate';
import { useSettings } from '../../contexts/SettingsContext';
import { Share2 } from 'lucide-react';
import { shareInvoice } from '../../lib/publicInvoiceShare';
import { cleanPhoneForWhatsApp } from '../../lib/whatsappService';
import { getBahrainDateString } from '../../lib/utils';
import LetterheadPreviewShell from '../print/LetterheadPreviewShell';

interface PrintOrderModalProps {
  order: Order;
  onClose: () => void;
}

const PrintOrderModal: React.FC<PrintOrderModalProps> = ({ order, onClose }) => {
  const { t, language, formatCurrency, formatDate } = useTranslation();
  const { customers, products } = useAppContext();
  const { settings } = useSettings();
  const [isQrPending, setIsQrPending] = useState(settings.invoiceSettings?.showQrCode !== false);
  const isAr = language === 'ar';
  const customer = customers.find(c => c.id === order.customerId);

  // Editable preview copy (Requirement #6: tables, totals, dates stay editable without mutating DB)
  const [editCustomerName, setEditCustomerName] = useState(
    order.customerName || customer?.name || ''
  );
  const [editCustomerPhone, setEditCustomerPhone] = useState(
    order.customerPhone || customer?.phone || ''
  );
  const [editDate, setEditDate] = useState(() => {
    const d = new Date(order.date);
    return Number.isNaN(d.getTime()) ? getBahrainDateString() : getBahrainDateString(d);
  });
  const [editDiscountPct, setEditDiscountPct] = useState(String(order.discount || 0));
  const [editFooterNote, setEditFooterNote] = useState(
    settings.invoiceSettings?.footerNote || settings.footerText || ''
  );

  const effectiveOrder = useMemo<Order>(() => {
    const discPct = Math.max(0, Math.min(100, Number(editDiscountPct) || 0));
    const vatSum = order.items.reduce((s, it) => s + (it.vatAmount || 0), 0);
    const fee = order.deliveryFee || 0;
    const subtotal = order.subtotal;
    const newTotal = Math.max(0, subtotal * (1 - discPct / 100) + vatSum + fee);

    return {
      ...order,
      customerName: editCustomerName || order.customerName,
      customerPhone: editCustomerPhone || order.customerPhone,
      date: editDate ? new Date(`${editDate}T12:00:00`).toISOString() : order.date,
      discount: discPct,
      total: Number(newTotal.toFixed(3)),
    };
  }, [order, editCustomerName, editCustomerPhone, editDate, editDiscountPct]);

  const effectiveSettings = useMemo(() => ({
    ...settings,
    footerText: editFooterNote,
    invoiceSettings: {
      ...settings.invoiceSettings,
      footerNote: editFooterNote,
    },
  }), [settings, editFooterNote]);

  const handleWhatsAppShare = async () => {
    const phone = cleanPhoneForWhatsApp(editCustomerPhone || customer?.phone || '');
    const itemsList = effectiveOrder.items
      .map((item, idx) => {
        const prod = products.find(p => p.id === item.productId);
        const name = item.name || prod?.name || `صنف #${idx + 1}`;
        return `• ${name} (x${item.quantity}) - ${formatCurrency(item.price * item.quantity)}`;
      })
      .join('\n');

    const invoiceUrl = await shareInvoice(effectiveOrder, products).catch(() => null);
    if (!invoiceUrl) {
      alert(isAr ? 'تعذّر نشر رابط الفاتورة. تحقق من الاتصال وتسجيل الدخول.' : 'Could not publish the invoice link. Check your connection and sign-in.');
      return;
    }

    const message = isAr
      ? `مرحباً ${editCustomerName || 'عزيزنا العميل'}،\nشكراً لتسوقك وثقتك بـ متجرنا!\n\n🧾 *تفاصيل فاتورة المبيعات رقم:* *${effectiveOrder.orderNumber}*\n${itemsList}\n\n💰 *المبلغ الإجمالي:* *${formatCurrency(effectiveOrder.total)}*\n💳 *طريقة الدفع:* ${effectiveOrder.paymentMethod}\n📅 *تاريخ الفاتورة:* ${formatDate(effectiveOrder.date)}\n🔗 *رابط الفاتورة السحابية:* ${invoiceUrl}\n\nنتمنى لك يوماً سعيداً ويسعدنا دائماً خدمتك! 🤍✨`
      : `Hello ${editCustomerName || 'Valued Customer'},\nThank you for shopping with Your Company!\n\n🧾 *Sales Invoice Details #:* *${effectiveOrder.orderNumber}*\n${itemsList}\n\n💰 *Grand Total:* *${formatCurrency(effectiveOrder.total)}*\n💳 *Payment Method:* ${effectiveOrder.paymentMethod}\n📅 *Date:* ${formatDate(effectiveOrder.date)}\n🔗 *Digital Invoice Link:* ${invoiceUrl}\n\nHave a wonderful day and always happy to serve you! 🤍✨`;

    const url = phone ? `https://wa.me/${phone}?text=${encodeURIComponent(message)}` : `https://wa.me/?text=${encodeURIComponent(message)}`;
    window.open(url, '_blank');
  };

  const editablePanel = (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 text-xs">
      <div>
        <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
          {isAr ? 'اسم العميل' : 'Customer Name'}
        </label>
        <input
          type="text"
          value={editCustomerName}
          onChange={e => setEditCustomerName(e.target.value)}
          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
        />
      </div>
      <div>
        <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
          {isAr ? 'رقم الهاتف' : 'Phone'}
        </label>
        <input
          type="text"
          dir="ltr"
          value={editCustomerPhone}
          onChange={e => setEditCustomerPhone(e.target.value)}
          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
        />
      </div>
      <div>
        <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
          {isAr ? 'التاريخ' : 'Date'}
        </label>
        <input
          type="date"
          value={editDate}
          onChange={e => setEditDate(e.target.value)}
          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
        />
      </div>
      <div>
        <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
          {isAr ? 'الخصم (%)' : 'Discount (%)'}
        </label>
        <input
          type="number"
          min="0"
          max="100"
          step="0.5"
          value={editDiscountPct}
          onChange={e => setEditDiscountPct(e.target.value)}
          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
        />
      </div>
      <div>
        <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
          {isAr ? 'ملاحظات الضمان والفاتورة' : 'Invoice Note'}
        </label>
        <input
          type="text"
          value={editFooterNote}
          onChange={e => setEditFooterNote(e.target.value)}
          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
        />
      </div>
    </div>
  );

  return (
    <LetterheadPreviewShell
      isOpen
      onClose={onClose}
      title={t('orders.print_modal.title') || (isAr ? 'طباعة الفاتورة' : 'Print Invoice')}
      subtitle={`${effectiveOrder.orderNumber}`}
      fileName={`invoice-${effectiveOrder.orderNumber}.pdf`}
      documentTitle={`Invoice-${effectiveOrder.orderNumber}`}
      direction={isAr ? 'rtl' : 'ltr'}
      editableFieldsPanel={editablePanel}
      isPreparingDocument={isQrPending}
      contentKey={`${effectiveOrder.customerName}-${effectiveOrder.customerPhone}-${effectiveOrder.date}-${effectiveOrder.discount}-${editFooterNote}`}
      headerActions={
        <button
          onClick={handleWhatsAppShare}
          type="button"
          className="inline-flex items-center gap-1.5 text-white bg-emerald-600 hover:bg-emerald-700 font-semibold rounded-xl text-xs px-3 py-1.5 shadow-xs transition"
          title={isAr ? 'مشاركة عبر واتساب' : 'Share via WhatsApp'}
        >
          <Share2 className="w-3.5 h-3.5" />
          <span>{isAr ? 'واتساب' : 'WhatsApp'}</span>
        </button>
      }
    >
      <InvoiceTemplate order={effectiveOrder} settings={effectiveSettings} bodyOnly onQrPending={setIsQrPending} />
    </LetterheadPreviewShell>
  );
};

export default PrintOrderModal;
