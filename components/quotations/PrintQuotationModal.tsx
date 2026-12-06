import React, { useState } from 'react';
import { Quotation } from '../../types';
import { useTranslation } from '../../contexts/LanguageContext';
import { useAppContext } from '../../contexts/AppContext';
import { CheckCircle, Phone, Mail, MapPin, Share2 } from 'lucide-react';
import LetterheadPreviewShell from '../print/LetterheadPreviewShell';

interface PrintQuotationModalProps {
  quotation: Quotation;
  onClose: () => void;
}

export const PrintQuotationModal: React.FC<PrintQuotationModalProps> = ({ quotation, onClose }) => {
  const { language, formatCurrency, formatDate } = useTranslation();
  const { customers } = useAppContext();
  const isAr = language === 'ar';

  const customer = customers.find(c => c.id === quotation.customerId);

  // Editable quotation metadata/terms/notes in print preview
  const [editDate, setEditDate] = useState(quotation.date.slice(0, 10));
  const [editValidUntil, setEditValidUntil] = useState(quotation.validUntil.slice(0, 10));
  const [editTerms, setEditTerms] = useState(
    quotation.terms ||
      (isAr
        ? '1. الأسعار سارية حتى التاريخ الموضح أعلاه.\n2. يتم الدفع وفقاً للاتفاق المعتمد.\n3. التسليم والتركيب وفق جدول المواعيد المعتمد.'
        : '1. Prices valid until the date shown above.\n2. Payment terms as agreed upon.\n3. Delivery and installation per confirmed schedule.')
  );
  const [editNotes, setEditNotes] = useState(quotation.notes || '');

  const handleWhatsAppShare = () => {
    const rawPhone = quotation.customerPhone || customer?.phone || '';
    const phone = rawPhone.replace(/[^0-9]/g, '');
    const itemsList = quotation.items
      .map(item => `• ${item.name} (x${item.quantity}) - ${formatCurrency(item.total)}`)
      .join('\n');

    const message = isAr
      ? `مرحباً ${quotation.customerName || customer?.name || 'عزيزنا العميل'}،\nيسعدنا إرسال تفاصيل عرض السعر رقم: *${quotation.quotationNumber}* من شركة متجرنا.\n\n📋 *تفاصيل الأصناف:*\n${itemsList}\n\n💰 *المبلغ الإجمالي:* *${formatCurrency(quotation.total)}*\n⏳ *صالح لغاية:* ${formatDate(editValidUntil)}\n\nيسعدنا دائماً استقبال استفساراتك واعتماد طلبك للبدء في التجهيز! 🌟✨`
      : `Hello ${quotation.customerName || customer?.name || 'Valued Customer'},\nWe are pleased to share official Quotation *#${quotation.quotationNumber}* from Your Company.\n\n📋 *Quotation Summary:*\n${itemsList}\n\n💰 *Grand Total:* *${formatCurrency(quotation.total)}*\n⏳ *Valid Until:* ${formatDate(editValidUntil)}\n\nLooking forward to assisting you and confirming your order! 🌟✨`;

    const url = phone ? `https://wa.me/${phone}?text=${encodeURIComponent(message)}` : `https://wa.me/?text=${encodeURIComponent(message)}`;
    window.open(url, '_blank');
  };

  const editablePanel = (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
      <div>
        <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
          {isAr ? 'تاريخ الإصدار' : 'Issue Date'}
        </label>
        <input
          type="date"
          value={editDate}
          onChange={e => setEditDate(e.target.value)}
          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
        />
      </div>
      <div>
        <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
          {isAr ? 'صالح لغاية' : 'Valid Until'}
        </label>
        <input
          type="date"
          value={editValidUntil}
          onChange={e => setEditValidUntil(e.target.value)}
          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
        />
      </div>
      <div>
        <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
          {isAr ? 'الشروط والأحكام' : 'Terms'}
        </label>
        <input
          type="text"
          value={editTerms}
          onChange={e => setEditTerms(e.target.value)}
          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
        />
      </div>
      <div>
        <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
          {isAr ? 'ملاحظات إضافية' : 'Notes'}
        </label>
        <input
          type="text"
          value={editNotes}
          onChange={e => setEditNotes(e.target.value)}
          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
        />
      </div>
    </div>
  );

  return (
    <LetterheadPreviewShell
      isOpen
      onClose={onClose}
      title={isAr ? `عرض سعر: ${quotation.quotationNumber}` : `Price Quotation: ${quotation.quotationNumber}`}
      subtitle={isAr ? 'معاينة العرض الرسمي للطباعة والتصدير' : 'Official commercial quotation preview'}
      fileName={`Quotation-${quotation.quotationNumber}.pdf`}
      documentTitle={`Quotation-${quotation.quotationNumber}`}
      direction={isAr ? 'rtl' : 'ltr'}
      editableFieldsPanel={editablePanel}
      contentKey={`${editDate}-${editValidUntil}-${editTerms}-${editNotes}`}
      headerActions={
        <button
          onClick={handleWhatsAppShare}
          type="button"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl transition shadow-xs"
          title={isAr ? 'مشاركة عبر واتساب' : 'Share via WhatsApp'}
        >
          <Share2 className="w-3.5 h-3.5" />
          <span>{isAr ? 'واتساب' : 'WhatsApp'}</span>
        </button>
      }
    >
      <div dir={isAr ? 'rtl' : 'ltr'} className="space-y-4 text-slate-900 text-sm font-sans" style={{ letterSpacing: '0px' }}>
        {/* Quotation Heading */}
        <div
          data-print-block="quote-header"
          className="flex flex-wrap justify-between items-center gap-3 pb-3 border-b-2 border-[#0A222D]"
        >
          <div className="px-4 py-1.5 rounded-lg bg-[#0A222D] text-white font-bold text-sm">
            {isAr ? 'عرض سعر رسمي' : 'PRICE QUOTATION'}
          </div>
          <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs">
            <p>
              <span className="font-bold text-slate-600">{isAr ? 'رقم العرض: ' : 'Quote No: '}</span>
              <span dir="ltr" className="inline-block font-mono font-bold text-[#0A222D]">{quotation.quotationNumber}</span>
            </p>
            <p>
              <span className="font-bold text-slate-600">{isAr ? 'تاريخ الإصدار: ' : 'Date: '}</span>
              {formatDate(editDate)}
            </p>
            <p>
              <span className="font-bold text-rose-600">{isAr ? 'صالح لغاية: ' : 'Valid Until: '}</span>
              <span className="font-semibold text-rose-600">{formatDate(editValidUntil)}</span>
            </p>
            {quotation.preparedBy && (
              <p>
                <span className="font-bold text-slate-600">{isAr ? 'المسؤول: ' : 'Prepared By: '}</span>
                {quotation.preparedBy}
              </p>
            )}
          </div>
        </div>

        {/* Bill To Customer Card */}
        <div data-print-block="quote-customer" className="grid grid-cols-2 gap-5 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
          <div>
            <span className="text-[11px] font-bold text-slate-500 block mb-1">
              {isAr ? 'موجّه إلى (العميل)' : 'Quotation Prepared For'}
            </span>
            <p className="font-bold text-sm text-slate-900">{quotation.customerName || customer?.name}</p>
            <div className="mt-1 space-y-0.5 text-xs text-slate-600">
              {(quotation.customerPhone || customer?.phone) && (
                <p className="flex items-center gap-1.5">
                  <Phone className="w-3 h-3 text-slate-400" />
                  <span dir="ltr">{quotation.customerPhone || customer?.phone}</span>
                </p>
              )}
              {(quotation.customerEmail || customer?.email) && (
                <p className="flex items-center gap-1.5">
                  <Mail className="w-3 h-3 text-slate-400" />
                  <span dir="ltr">{quotation.customerEmail || customer?.email}</span>
                </p>
              )}
              {(quotation.customerAddress || customer?.address) && (
                <p className="flex items-center gap-1.5">
                  <MapPin className="w-3 h-3 text-slate-400" />
                  <span>{quotation.customerAddress || customer?.address}</span>
                </p>
              )}
            </div>
          </div>

          <div className="text-end space-y-1 text-xs">
            <span className="text-[11px] font-bold text-slate-500 block mb-1">
              {isAr ? 'تفاصيل العرض' : 'Quotation Summary'}
            </span>
            <p>
              <span className="font-bold text-slate-600">{isAr ? 'الرقم الضريبي/السجل: ' : 'Tax / CR No: '}</span>
              {quotation.taxNumber || '-'}
            </p>
            <p>
              <span className="font-bold text-slate-600">{isAr ? 'حالة العرض: ' : 'Status: '}</span>
              {quotation.status}
            </p>
            <p>
              <span className="font-bold text-slate-600">{isAr ? 'العملة: ' : 'Currency: '}</span>
              {isAr ? 'دينار بحريني (BHD)' : 'Bahraini Dinar (BHD)'}
            </p>
          </div>
        </div>

        {/* Items Table */}
        <div className="overflow-hidden rounded-xl border border-slate-200">
          <table data-print-table="quotation-items" className="w-full text-start border-collapse text-xs">
            <thead>
              <tr className="bg-[#0A222D] text-white font-bold">
                <th className="p-2.5 w-10 text-center">#</th>
                <th className="p-2.5">{isAr ? 'الوصف / الصنف' : 'Description / Item'}</th>
                <th className="p-2.5 text-center w-16">{isAr ? 'الكمية' : 'Qty'}</th>
                <th className="p-2.5 text-end w-24">{isAr ? 'سعر الوحدة' : 'Unit Price'}</th>
                {quotation.items.some(i => (i.discount || 0) > 0) && (
                  <th className="p-2.5 text-center w-20">{isAr ? 'الخصم' : 'Disc.'}</th>
                )}
                <th className="p-2.5 text-end w-28">{isAr ? 'الإجمالي' : 'Total'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {quotation.items.map((item, index) => (
                <tr key={index} className="bg-white">
                  <td className="p-2.5 text-center text-slate-500 font-semibold">{index + 1}</td>
                  <td className="p-2.5">
                    <div className="font-bold text-slate-900">{item.name}</div>
                    {item.description && (
                      <div className="text-[11px] text-slate-500 mt-0.5">{item.description}</div>
                    )}
                    {item.sku && (
                      <div dir="ltr" className="text-[10px] text-slate-400 font-mono text-end rtl:text-end">
                        SKU: {item.sku}
                      </div>
                    )}
                  </td>
                  <td className="p-2.5 text-center font-bold text-slate-800">{item.quantity}</td>
                  <td className="p-2.5 text-end font-mono">{formatCurrency(item.unitPrice)}</td>
                  {quotation.items.some(i => (i.discount || 0) > 0) && (
                    <td className="p-2.5 text-center text-rose-500 font-mono">
                      {item.discount ? `${formatCurrency(item.discount)}` : '-'}
                    </td>
                  )}
                  <td className="p-2.5 text-end font-bold font-mono text-slate-900">
                    {formatCurrency(item.total)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Terms & Totals */}
        <div data-print-block="quote-totals" className="grid grid-cols-12 gap-5">
          <div className="col-span-7 space-y-2.5">
            <div className="border border-slate-200 p-3 rounded-xl bg-slate-50 text-xs">
              <h4 className="font-bold text-slate-800 mb-1 flex items-center gap-1.5">
                <CheckCircle className="w-3.5 h-3.5 text-[#0A222D]" />
                <span>{isAr ? 'شروط وأحكام العرض' : 'Terms & Conditions'}</span>
              </h4>
              <p className="text-slate-600 whitespace-pre-line leading-relaxed">{editTerms}</p>
            </div>
            {editNotes && (
              <div className="border border-amber-200 bg-amber-50/50 p-3 rounded-xl text-xs text-amber-900">
                <span className="font-bold block mb-0.5">{isAr ? 'ملاحظات إضافية:' : 'Additional Notes:'}</span>
                <p className="whitespace-pre-line leading-relaxed">{editNotes}</p>
              </div>
            )}
          </div>

          <div className="col-span-5">
            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-2 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>{isAr ? 'المجموع الفرعي:' : 'Subtotal:'}</span>
                <span className="font-mono font-semibold">{formatCurrency(quotation.subtotal)}</span>
              </div>
              {(quotation.discount || 0) > 0 && (
                <div className="flex justify-between text-rose-600">
                  <span>{isAr ? 'الخصم الإجمالي:' : 'Total Discount:'}</span>
                  <span className="font-mono font-semibold">-{formatCurrency(quotation.discount)}</span>
                </div>
              )}
              <div className="pt-2 border-t-2 border-[#0A222D] flex justify-between items-baseline">
                <span className="font-bold text-sm text-slate-900">{isAr ? 'المبلغ الإجمالي:' : 'Grand Total:'}</span>
                <span className="font-black text-base font-mono text-[#0A222D]">{formatCurrency(quotation.total)}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Signatures Block */}
        <div
          data-print-block="quote-signatures"
          className="grid grid-cols-2 gap-8 pt-4 border-t border-slate-200 text-xs text-center"
        >
          <div>
            <p className="font-bold text-slate-700 mb-14">
              {isAr ? 'اعتماد الشركة (الختم والتوقيع)' : 'Company Authorized Approval'}
            </p>
            <div className="w-44 mx-auto border-t border-dashed border-slate-300" />
          </div>
          <div>
            <p className="font-bold text-slate-700 mb-14">
              {isAr ? 'توقيع وقبول العميل' : 'Customer Acceptance Signature'}
            </p>
            <div className="w-44 mx-auto border-t border-dashed border-slate-300" />
          </div>
        </div>
      </div>
    </LetterheadPreviewShell>
  );
};
