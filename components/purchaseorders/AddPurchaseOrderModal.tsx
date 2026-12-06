
import React, { useState, useMemo, useEffect } from 'react';
import { useAppContext } from '../../contexts/AppContext';
import { useTranslation } from '../../contexts/LanguageContext';
import { formatBahrainDate } from '../../lib/utils';
import { PurchaseOrder, PurchaseOrderItem } from '../../types';

interface AddPurchaseOrderModalProps {
  onClose: () => void;
  onSave: (poData: Omit<PurchaseOrder, 'id' | 'poNumber'>) => void;
  initialSupplierId?: string;
  initialItems?: Partial<PurchaseOrderItem>[];
}

const AddPurchaseOrderModal: React.FC<AddPurchaseOrderModalProps> = ({
  onClose,
  onSave,
  initialSupplierId = '',
  initialItems,
}) => {
  const { t, formatCurrency, language } = useTranslation();
  const isAr = language === 'ar';
  const { products, suppliers } = useAppContext();
  
  const [supplierId, setSupplierId] = useState(initialSupplierId);
  const [formError, setFormError] = useState<string | null>(null);
  const [items, setItems] = useState<Partial<PurchaseOrderItem>[]>(
    initialItems && initialItems.length > 0 ? initialItems : [{ productId: '', quantity: 1 }]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);
  
  const activeProducts = useMemo(() => products.filter(p => p.status === 'Active'), [products]);

  const handleAddItem = () => {
    setItems([...items, { productId: '', quantity: 1 }]);
  };

  const handleRemoveItem = (index: number) => {
    const newItems = items.filter((_, i) => i !== index);
    setItems(newItems);
  };

  const handleItemChange = (index: number, field: keyof PurchaseOrderItem, value: string | number) => {
    const newItems = [...items];
    const item = { ...newItems[index] };
    
    if (field === 'productId') {
        item.productId = String(value);
        const product = products.find(p => p.id === String(value));
        item.purchasePrice = product ? product.purchasePrice : 0;
        item.quantity = 1; 
    } else if (field === 'quantity') {
        item.quantity = Number(value) > 0 ? Number(value) : 1;
    } else if (field === 'purchasePrice') {
        item.purchasePrice = Number(value) >= 0 ? Number(value) : 0;
    }
    newItems[index] = item;
    setItems(newItems);
  };

  const totalAmount = useMemo(() => {
    return items.reduce((acc, item) => {
        return acc + ((item.purchasePrice || 0) * (item.quantity || 0));
    }, 0);
  }, [items]);

  const handleSubmit = () => {
    setFormError(null);
    if (!supplierId) {
        setFormError(isAr ? 'يرجى اختيار المورد قبل حفظ أمر الشراء.' : 'Please select a supplier before saving.');
        return;
    }
    if (items.some(i => !i.productId)) {
        setFormError(isAr ? 'يرجى اختيار منتج صحيح في جميع الأسطر.' : 'Please select a valid product on all rows.');
        return;
    }

    const finalItems: PurchaseOrderItem[] = items
      .filter(item => item.productId && item.quantity && item.purchasePrice !== undefined && item.quantity > 0)
      .map(item => {
          const prod = products.find(p => p.id === item.productId);
          return {
              productId: item.productId!,
              ...(prod?.name ? { productName: prod.name, name: prod.name } : {}),
              quantity: item.quantity!,
              purchasePrice: item.purchasePrice!
          } as PurchaseOrderItem;
      });

    if(finalItems.length === 0) {
        setFormError(isAr ? 'يرجى إضافة منتج واحد على الأقل بكمية أكبر من صفر.' : 'Please add at least one product with quantity > 0.');
        return;
    }

    const poData: Omit<PurchaseOrder, 'id' | 'poNumber'> = {
        date: new Date().toISOString(),
        supplierId,
        items: finalItems,
        totalAmount,
        status: 'Pending',
    };
    onSave(poData);
  };

  return (
    <div dir={isAr ? 'rtl' : 'ltr'} className="fixed inset-0 bg-slate-950/65 backdrop-blur-xs z-[80] flex justify-center items-start pt-6 sm:pt-10 p-2 sm:p-4 overflow-y-auto" onClick={onClose} aria-modal="true" role="dialog">
      <div className="bg-card rounded-2xl shadow-2xl w-full max-w-4xl border border-border dark:border-dark-border dark:bg-dark-card overflow-y-auto max-h-[90vh]" onClick={e => e.stopPropagation()}>
        <div className="flex justify-between items-center p-5 border-b rounded-t dark:border-dark-border">
          <h3 className="text-xl font-semibold text-text-primary dark:text-dark-text-primary">{t('purchaseOrders.modal.title')}</h3>
          <button type="button" className="text-gray-400 bg-transparent hover:bg-gray-200 hover:text-gray-900 rounded-lg text-sm p-1.5 ms-auto inline-flex items-center dark:hover:bg-gray-600 dark:hover:text-white cursor-pointer" onClick={onClose}>
            <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd"></path></svg>
          </button>
        </div>
        
        <div className="p-6 space-y-6">
            {formError && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-bold">
                {formError}
              </div>
            )}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                    <label className="block mb-2 text-sm font-bold text-text-secondary dark:text-dark-text-secondary">
                      {isAr ? 'المورد' : 'Supplier'} <span className="text-rose-500">*</span>
                    </label>
                    <select
                      value={supplierId}
                      onChange={e => { setSupplierId(e.target.value); setFormError(null); }}
                      required
                      className="bg-background border border-border text-text-primary text-sm rounded-lg focus:ring-primary focus:border-primary block w-full p-2.5 dark:bg-dark-background dark:border-dark-border dark:text-white"
                    >
                      <option value="">{isAr ? '— اختر المورد —' : '— Select Supplier —'}</option>
                      {suppliers.map(s => (
                        <option key={s.id} value={s.id}>{s.name}{s.phone ? ` (${s.phone})` : ''}</option>
                      ))}
                    </select>
                </div>
                <div>
                    <label className="block mb-2 text-sm font-bold text-text-secondary dark:text-dark-text-secondary">{t('purchaseOrders.modal.date')}</label>
                    <input type="text" disabled value={formatBahrainDate(new Date(), language === 'ar' ? 'ar-BH' : 'en-GB')} className="bg-gray-100 border border-border text-gray-500 text-sm rounded-lg block w-full p-2.5 cursor-not-allowed dark:bg-gray-700 dark:border-dark-border dark:text-gray-400" />
                </div>
            </div>
            
            <div className="border-t border-border dark:border-dark-border pt-4">
                <h4 className="text-lg font-semibold mb-2 text-text-primary dark:text-dark-text-primary">{t('purchaseOrders.modal.items')}</h4>
                <div className="space-y-2">
                {items.map((item, index) => (
                    <div key={index} className="grid grid-cols-12 gap-2 items-center">
                        <select
                            className="col-span-5 bg-background border border-border text-text-primary text-sm rounded-lg focus:ring-primary focus:border-primary block w-full p-2.5 dark:bg-dark-background dark:border-dark-border dark:text-white"
                            value={item.productId}
                            onChange={(e) => handleItemChange(index, 'productId', e.target.value)}
                        >
                             <option value="">{t('purchaseOrders.modal.select_product')}</option>
                            {activeProducts.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                        </select>
                        <div className="col-span-2">
                            <input
                                type="number"
                                placeholder={t('purchaseOrders.modal.quantity')}
                                className="bg-background border border-border text-text-primary text-sm rounded-lg focus:ring-primary focus:border-primary block w-full p-2.5 dark:bg-dark-background dark:border-dark-border dark:text-white"
                                value={item.quantity ?? ''}
                                onChange={(e) => handleItemChange(index, 'quantity', e.target.value)}
                                min="1"
                            />
                        </div>
                        <div className="col-span-2">
                             <input
                                type="number"
                                placeholder={t('purchaseOrders.modal.purchase_price')}
                                className="bg-background border border-border text-text-primary text-sm rounded-lg focus:ring-primary focus:border-primary block w-full p-2.5 dark:bg-dark-background dark:border-dark-border dark:text-white"
                                value={item.purchasePrice ?? ''}
                                onChange={(e) => handleItemChange(index, 'purchasePrice', e.target.value)}
                                min="0"
                                step="0.001"
                            />
                        </div>
                        <div className="col-span-2 p-2.5 text-sm text-right font-semibold text-text-primary dark:text-dark-text-primary">{formatCurrency((item.purchasePrice || 0) * (item.quantity || 0))}</div>
                        <button onClick={() => handleRemoveItem(index)} className="col-span-1 text-red-500 hover:text-red-700">&times;</button>
                    </div>
                ))}
                </div>
                 <button onClick={handleAddItem} className="mt-2 text-sm text-primary font-medium hover:underline">{t('purchaseOrders.modal.add_item_button')}</button>
            </div>

            <div className="flex justify-end border-t border-border dark:border-dark-border pt-4 mt-4">
                 <div className="w-full max-w-xs space-y-2 text-right">
                    <div className="flex justify-between items-center text-xl">
                        <span className="font-bold text-text-primary dark:text-dark-text-primary">{t('purchaseOrders.modal.grand_total')}:</span>
                        <span className="font-bold text-green-600">{formatCurrency(totalAmount)}</span>
                    </div>
                </div>
            </div>
        </div>

        <div className="flex items-center justify-end p-5 border-t border-border rounded-b dark:border-dark-border space-x-2 rtl:space-x-reverse">
             <button onClick={onClose} type="button" className="text-gray-500 bg-white hover:bg-gray-100 focus:ring-4 focus:outline-none focus:ring-primary-focus rounded-lg border border-gray-200 text-sm font-medium px-5 py-2.5 hover:text-gray-900 focus:z-10 dark:bg-gray-700 dark:text-gray-300 dark:border-gray-500 dark:hover:text-white dark:hover:bg-gray-600">{t('purchaseOrders.modal.cancel_button')}</button>
             <button onClick={handleSubmit} type="button" className="text-white bg-primary hover:bg-primary-hover focus:ring-4 focus:outline-none focus:ring-primary-focus font-medium rounded-lg text-sm px-5 py-2.5 text-center">{t('purchaseOrders.modal.save_button')}</button>
        </div>
      </div>
      <style>{`
        @keyframes fadeInScale {
          from { transform: scale(0.95); opacity: 0; }
          to { transform: scale(1); opacity: 1; }
        }
        .animate-fade-in-scale { animation: fadeInScale 0.2s ease-out forwards; }
      `}</style>
    </div>
  );
};

export default AddPurchaseOrderModal;
