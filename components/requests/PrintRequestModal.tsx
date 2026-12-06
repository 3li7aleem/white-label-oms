import React, { useState } from 'react';
import { Request } from '../../types';
import { useTranslation } from '../../contexts/LanguageContext';
import { useAppContext } from '../../contexts/AppContext';
import LetterheadPreviewShell from '../print/LetterheadPreviewShell';

interface PrintRequestModalProps {
  request: Request;
  onClose: () => void;
}

const PrintRequestModal: React.FC<PrintRequestModalProps> = ({ request, onClose }) => {
  const { t, language, formatCurrency, formatNumber, formatDate } = useTranslation();
  const { products } = useAppContext();
  const isAr = language === 'ar';

  const [editNotes, setEditNotes] = useState(request.notes || '');

  const getProduct = (productId: string) => products.find(p => p.id === productId);

  const getRequestTotal = () => {
    return request.items.reduce((sum, item) => {
      const prod = getProduct(item.productId);
      const unitPrice = item.estimatedPrice ?? prod?.salePrice ?? 0;
      return sum + unitPrice * item.quantity;
    }, 0);
  };

  return (
    <LetterheadPreviewShell
      isOpen
      onClose={onClose}
      title={t('requests.print_modal.title') || (isAr ? 'طباعة طلب العميل' : 'Print Customer Request')}
      fileName={`request-${request.customerName}-${request.id.slice(0, 5)}.pdf`}
      documentTitle={`Request-${request.id.slice(0, 5)}`}
      direction={isAr ? 'rtl' : 'ltr'}
      contentKey={`${request.id}-${editNotes}`}
      editableFieldsPanel={
        <div className="text-xs">
          <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
            {isAr ? 'ملاحظات الطلب' : 'Request Notes'}
          </label>
          <input
            type="text"
            value={editNotes}
            onChange={e => setEditNotes(e.target.value)}
            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
          />
        </div>
      }
    >
      <div dir={isAr ? 'rtl' : 'ltr'} className="space-y-4 text-slate-900 font-sans text-xs" style={{ letterSpacing: '0px' }}>
        <div
          data-print-block="request-header"
          className="flex flex-wrap justify-between items-center gap-3 pb-3 border-b-2 border-[#0A222D]"
        >
          <div>
            <span className="inline-block px-3.5 py-1.5 rounded-lg bg-[#0A222D] text-white font-bold text-sm mb-1">
              {isAr ? 'استمارة طلب عميل' : 'CUSTOMER REQUEST'}
            </span>
            <p className="text-xs font-semibold text-amber-700">
              {request.isOutOfStockRequest
                ? (isAr ? 'طلب صنف غير متوفر بالمخزون' : 'Out-of-Stock / Special Request')
                : (isAr ? 'طلب عميل' : 'Customer Request')}
            </p>
          </div>
          <div className="bg-slate-50 px-3.5 py-2 rounded-xl border border-slate-200 text-xs space-y-0.5 text-end">
            <p>{isAr ? 'الحالة:' : 'Status:'} {t(`requests.status_labels.${request.status}`)}</p>
            <p>{isAr ? 'التاريخ:' : 'Date:'} {formatDate(request.date)}</p>
          </div>
        </div>

        <div data-print-block="request-customer" className="grid grid-cols-2 gap-4 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
          <div>
            <h3 className="text-[10px] font-bold text-slate-500 mb-1">
              {isAr ? 'بيانات العميل' : 'Customer Info'}
            </h3>
            <p className="text-sm font-bold text-slate-900">{request.customerName}</p>
            <p className="text-slate-600 mt-0.5">
              {isAr ? 'الهاتف:' : 'Phone:'} <span dir="ltr" className="font-mono">{request.customerPhone}</span>
            </p>
          </div>
          {request.customerAddress && (
            <div>
              <h3 className="text-[10px] font-bold text-slate-500 mb-1">
                {isAr ? 'عنوان التوصيل' : 'Delivery Address'}
              </h3>
              <p className="text-slate-600 whitespace-pre-wrap">{request.customerAddress}</p>
            </div>
          )}
        </div>

        <div className="overflow-hidden rounded-xl border border-slate-200">
          <table data-print-table="request-items" className="w-full text-xs text-start border-collapse">
            <thead>
              <tr className="bg-[#0A222D] text-white">
                <th className="p-2.5 w-10 text-center">#</th>
                <th className="p-2.5 text-start">{isAr ? 'الصنف / المواصفات' : 'Product / Description'}</th>
                <th className="p-2.5 text-end w-28">{isAr ? 'السعر التقديري' : 'Est. Price'}</th>
                <th className="p-2.5 text-center w-20">{isAr ? 'الكمية' : 'Qty'}</th>
                <th className="p-2.5 text-end w-28">{isAr ? 'الإجمالي' : 'Total'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {request.items.map((item, idx) => {
                const prod = getProduct(item.productId);
                const itemName = item.name || prod?.name || 'N/A';
                const sku = item.sku || prod?.sku;
                const price = item.estimatedPrice ?? prod?.salePrice ?? 0;
                const amt = price * item.quantity;
                return (
                  <tr key={idx} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/70'}>
                    <td className="p-2.5 text-center font-semibold text-slate-500">{formatNumber(idx + 1)}</td>
                    <td className="p-2.5">
                      <div className="font-bold text-slate-900">{itemName}</div>
                      {sku && <div dir="ltr" className="text-[10px] text-slate-400 font-mono mt-0.5 text-end rtl:text-end">SKU: {sku}</div>}
                      {item.notes && <div className="text-[11px] text-slate-500 mt-0.5">{item.notes}</div>}
                    </td>
                    <td className="p-2.5 text-end">{price > 0 ? formatCurrency(price) : '-'}</td>
                    <td className="p-2.5 text-center font-bold">{formatNumber(item.quantity)}</td>
                    <td className="p-2.5 text-end font-bold">{amt > 0 ? formatCurrency(amt) : '-'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {editNotes && (
          <div data-print-block="request-notes" className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 text-xs text-slate-700">
            <span className="font-bold block mb-1">{isAr ? 'ملاحظات إضافية:' : 'Request Notes:'}</span>
            <p className="whitespace-pre-wrap">{editNotes}</p>
          </div>
        )}

        {getRequestTotal() > 0 && (
          <div data-print-block="request-total" className="flex justify-end pt-3 border-t border-slate-200">
            <div className="w-64 bg-slate-50 p-3.5 rounded-xl border border-slate-200 text-xs">
              <div className="flex justify-between py-0.5 font-bold text-sm text-slate-900">
                <span>{isAr ? 'الإجمالي التقديري:' : 'Estimated Total:'}</span>
                <span>{formatCurrency(getRequestTotal())}</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </LetterheadPreviewShell>
  );
};

export default PrintRequestModal;
