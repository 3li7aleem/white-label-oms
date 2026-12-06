import React from 'react';
import { Product } from '../../types';
import { useTranslation } from '../../contexts/LanguageContext';
import { formatBahrainDate } from '../../lib/utils';
import { StorageImage } from '../StorageImage';
import ProductQrCode from './ProductQrCode';
import LetterheadPreviewShell from '../print/LetterheadPreviewShell';

interface PrintInventoryModalProps {
  products: Product[];
  onClose: () => void;
}

const PrintInventoryModal: React.FC<PrintInventoryModalProps> = ({ products, onClose }) => {
  const { language } = useTranslation();
  const isAr = language === 'ar';

  const currentDate = formatBahrainDate(new Date(), isAr ? 'ar-BH' : 'en-GB', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  return (
    <LetterheadPreviewShell
      isOpen
      onClose={onClose}
      title={isAr ? 'طباعة تقرير المخزون' : 'Print Inventory Report'}
      fileName={`inventory-report-${new Date().toISOString().split('T')[0]}.pdf`}
      documentTitle="Inventory-Report"
      direction={isAr ? 'rtl' : 'ltr'}
      contentKey={`${products.length}-${language}`}
    >
      <div dir={isAr ? 'rtl' : 'ltr'} className="space-y-4 text-slate-900 font-sans" style={{ letterSpacing: '0px' }}>
        <div
          data-print-block="inventory-report-header"
          className="flex flex-wrap justify-between items-center border-b-2 border-[#0A222D] pb-3 gap-3"
        >
          <div>
            <span className="inline-block px-3.5 py-1.5 rounded-lg bg-[#0A222D] text-white font-bold text-sm mb-1">
              {isAr ? 'تقرير جرد المخزون الحالي' : 'Current Stock Inventory Report'}
            </span>
          </div>
          <div className="text-end text-xs">
            <p className="font-semibold text-slate-800">{currentDate}</p>
            <p className="text-slate-500 mt-0.5">
              {isAr ? `إجمالي الأصناف: ${products.length} منتج` : `Total items: ${products.length} products`}
            </p>
          </div>
        </div>

        <div className="overflow-hidden rounded-xl border border-slate-200">
          <table data-print-table="inventory-items" className="w-full text-xs border-collapse text-start">
            <thead>
              <tr className="bg-[#0A222D] text-white font-bold">
                <th className="py-2.5 px-3 w-16 text-center">{isAr ? 'الصورة' : 'Image'}</th>
                <th className="py-2.5 px-3 w-16 text-center">{isAr ? 'رمز QR' : 'QR'}</th>
                <th className="py-2.5 px-3">{isAr ? 'اسم المنتج' : 'Product Name'}</th>
                <th className="py-2.5 px-3 text-center w-24">{isAr ? 'الكمية المتوفرة' : 'Qty in Stock'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {products.map(product => (
                <tr key={product.id} className="align-middle bg-white">
                  <td className="py-2 px-3 text-center">
                    {product.imageUrl ? (
                      <StorageImage
                        src={product.imageUrl}
                        alt={product.name}
                        className="h-11 w-11 object-cover rounded border border-slate-200 mx-auto"
                        crossOrigin="anonymous"
                      />
                    ) : (
                      <div className="h-11 w-11 bg-slate-100 rounded flex items-center justify-center border border-slate-200 text-[10px] text-slate-400 mx-auto">
                        N/A
                      </div>
                    )}
                  </td>
                  <td className="py-2 px-3 text-center">
                    <div className="inline-flex flex-col items-center justify-center">
                      <ProductQrCode value={product.barcode || product.sku || product.id} size={42} />
                    </div>
                  </td>
                  <td className="py-2 px-3">
                    <div className="font-semibold text-slate-900">{product.name}</div>
                    <div dir="ltr" className="text-[10px] text-slate-500 font-mono mt-0.5 text-end rtl:text-end">
                      SKU: {product.sku}
                    </div>
                  </td>
                  <td className="py-2 px-3 text-center">
                    <span
                      className={`inline-block font-bold px-2.5 py-0.5 text-xs rounded ${
                        product.stock <= product.lowStockThreshold
                          ? 'text-red-700 bg-red-100 font-extrabold'
                          : 'text-slate-900'
                      }`}
                    >
                      {product.stock}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </LetterheadPreviewShell>
  );
};

export default PrintInventoryModal;
