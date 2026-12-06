import React, { useState, useEffect } from 'react';
import { useTranslation } from '../../contexts/LanguageContext';
import { Supplier } from '../../types';
import { X, Building2, User, Phone, Mail, Tag, CreditCard, MapPin, FileText, AlertCircle } from 'lucide-react';

interface AddEditSupplierModalProps {
  onClose: () => void;
  onSave: (supplierData: Omit<Supplier, 'id'>, supplierId?: string) => Promise<void> | void;
  supplierToEdit: Supplier | null;
}

const normalizeDigits = (raw: string): string =>
  raw
    .replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));

const CATEGORY_PRESETS_AR = [
  'أجهزة مدمجة (Built-in)',
  'أحواض ومغاسل ستانلس ستيل',
  'إكسسوارات المطابخ',
  'أخشاب ورخام وتفصيل',
  'قطع غيار وصيانة',
  'مورد عام',
];

const PAYMENT_TERMS_PRESETS_AR = [
  'نقدي عند التسليم',
  'تحويل بنكي',
  'آجل 15 يوم',
  'آجل 30 يوم',
  'آجل 60 يوم',
];

const AddEditSupplierModal: React.FC<AddEditSupplierModalProps> = ({ onClose, onSave, supplierToEdit }) => {
  const { t, language } = useTranslation();
  const isAr = language === 'ar';

  const [supplierData, setSupplierData] = useState({
    name: '',
    contactPerson: '',
    phone: '',
    email: '',
    category: '',
    paymentTerms: '',
    address: '',
    notes: '',
  });
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (supplierToEdit) {
      setSupplierData({
        name: supplierToEdit.name || '',
        contactPerson: supplierToEdit.contactPerson || '',
        phone: supplierToEdit.phone || '',
        email: supplierToEdit.email || '',
        category: supplierToEdit.category || '',
        paymentTerms: supplierToEdit.paymentTerms || '',
        address: supplierToEdit.address || '',
        notes: supplierToEdit.notes || '',
      });
    } else {
      setSupplierData({
        name: '',
        contactPerson: '',
        phone: '',
        email: '',
        category: '',
        paymentTerms: '',
        address: '',
        notes: '',
      });
    }
    setErrorMsg(null);
  }, [supplierToEdit]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSaving) {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, isSaving]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setErrorMsg(null);
    setSupplierData(prev => ({
      ...prev,
      [name]: name === 'phone' ? normalizeDigits(value) : value,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = supplierData.name.trim();
    const cleanPhone = normalizeDigits(supplierData.phone).trim();
    const cleanEmail = supplierData.email.trim();

    if (!cleanName) {
      setErrorMsg(isAr ? 'يرجى إدخال اسم المورد أو الشركة.' : 'Supplier / company name is required.');
      return;
    }
    if (!cleanPhone) {
      setErrorMsg(isAr ? 'يرجى إدخال رقم الهاتف أو الواتساب للتواصل.' : 'Phone number is required.');
      return;
    }
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg(isAr ? 'يرجى إدخال بريد إلكتروني صحيح أو تركه فارغاً.' : 'Please enter a valid email address.');
      return;
    }

    const payload: Omit<Supplier, 'id'> = {
      name: cleanName,
      contactPerson: supplierData.contactPerson.trim(),
      phone: cleanPhone,
      ...(cleanEmail ? { email: cleanEmail } : {}),
      ...(supplierData.category.trim() ? { category: supplierData.category.trim() } : {}),
      ...(supplierData.paymentTerms.trim() ? { paymentTerms: supplierData.paymentTerms.trim() } : {}),
      ...(supplierData.address.trim() ? { address: supplierData.address.trim() } : {}),
      ...(supplierData.notes.trim() ? { notes: supplierData.notes.trim() } : {}),
    };

    try {
      setIsSaving(true);
      await onSave(payload, supplierToEdit?.id);
    } catch (err: any) {
      setErrorMsg(err?.message || (isAr ? 'تعذر حفظ بيانات المورد.' : 'Failed to save supplier.'));
    } finally {
      setIsSaving(false);
    }
  };

  const isEditing = !!supplierToEdit;
  const modalTitle = isEditing
    ? (isAr ? 'تعديل بيانات المورد' : (t('suppliers.edit_modal.title') || 'Edit Supplier'))
    : (isAr ? 'إضافة مورد جديد' : (t('suppliers.add_modal.title') || 'Add New Supplier'));

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="fixed inset-0 bg-slate-950/65 backdrop-blur-xs z-[80] flex justify-center items-center p-2 sm:p-4 overflow-y-auto"
      onClick={() => !isSaving && onClose()}
      aria-modal="true"
      role="dialog"
    >
      <form
        onSubmit={handleSubmit}
        className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-xl border border-slate-200 dark:border-slate-800 flex flex-col max-h-[92vh] overflow-hidden animate-in fade-in zoom-in-95 duration-200"
        onClick={e => e.stopPropagation()}
      >
        {/* Sticky Header */}
        <div className="flex justify-between items-center px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/40 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2 bg-amber-500/15 text-amber-600 dark:text-amber-400 rounded-xl shrink-0">
              <Building2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white truncate">
                {modalTitle}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {isAr ? 'أدخل بيانات المورد لتنظيم المشتريات والمخزون' : 'Manage supplier contact, terms & procurement info'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 transition cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-5 space-y-4 overflow-y-auto flex-1">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-bold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Supplier Name */}
            <div className="sm:col-span-2">
              <label className="block mb-1.5 text-xs font-bold text-slate-700 dark:text-slate-300">
                {isAr ? 'اسم المورد / الشركة' : 'Supplier / Company Name'} <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <Building2 className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 left-3 rtl:left-auto rtl:right-3" />
                <input
                  type="text"
                  name="name"
                  value={supplierData.name}
                  onChange={handleChange}
                  placeholder={isAr ? 'مثال: شركة الخليج للأجهزة المنزلية' : 'e.g. Gulf Home Appliances Co.'}
                  className="w-full pl-9 pr-3 rtl:pl-3 rtl:pr-9 py-2.5 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 outline-none transition"
                  required
                />
              </div>
            </div>

            {/* Contact Person */}
            <div>
              <label className="block mb-1.5 text-xs font-bold text-slate-700 dark:text-slate-300">
                {isAr ? 'الشخص المسؤول / المندوب' : 'Contact Person'}
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 left-3 rtl:left-auto rtl:right-3" />
                <input
                  type="text"
                  name="contactPerson"
                  value={supplierData.contactPerson}
                  onChange={handleChange}
                  placeholder={isAr ? 'اسم المندوب' : 'Rep name'}
                  className="w-full pl-9 pr-3 rtl:pl-3 rtl:pr-9 py-2.5 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 outline-none transition"
                />
              </div>
            </div>

            {/* Phone */}
            <div>
              <label className="block mb-1.5 text-xs font-bold text-slate-700 dark:text-slate-300">
                {isAr ? 'رقم الهاتف / واتساب' : 'Phone / WhatsApp'} <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 left-3 rtl:left-auto rtl:right-3" />
                <input
                  type="tel"
                  inputMode="tel"
                  dir="ltr"
                  name="phone"
                  value={supplierData.phone}
                  onChange={handleChange}
                  placeholder="+973 3XXXXXXX"
                  className="w-full pl-9 pr-3 rtl:pl-3 rtl:pr-9 py-2.5 text-sm font-mono rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 outline-none transition"
                  required
                />
              </div>
            </div>

            {/* Email */}
            <div>
              <label className="block mb-1.5 text-xs font-bold text-slate-700 dark:text-slate-300">
                {isAr ? 'البريد الإلكتروني' : 'Email Address'}
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 left-3 rtl:left-auto rtl:right-3" />
                <input
                  type="email"
                  dir="ltr"
                  name="email"
                  value={supplierData.email}
                  onChange={handleChange}
                  placeholder="sales@supplier.com"
                  className="w-full pl-9 pr-3 rtl:pl-3 rtl:pr-9 py-2.5 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 outline-none transition"
                />
              </div>
            </div>

            {/* Category */}
            <div>
              <label className="block mb-1.5 text-xs font-bold text-slate-700 dark:text-slate-300">
                {isAr ? 'التصنيف / التخصص' : 'Category / Specialty'}
              </label>
              <div className="relative">
                <Tag className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 left-3 rtl:left-auto rtl:right-3" />
                <input
                  type="text"
                  list="supplier-category-presets"
                  name="category"
                  value={supplierData.category}
                  onChange={handleChange}
                  placeholder={isAr ? 'أجهزة مدمجة، أحواض، إكسسوارات...' : 'Built-in, Sinks, Accessories...'}
                  className="w-full pl-9 pr-3 rtl:pl-3 rtl:pr-9 py-2.5 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 outline-none transition"
                />
                <datalist id="supplier-category-presets">
                  {CATEGORY_PRESETS_AR.map(c => <option key={c} value={c} />)}
                </datalist>
              </div>
            </div>

            {/* Payment Terms */}
            <div>
              <label className="block mb-1.5 text-xs font-bold text-slate-700 dark:text-slate-300">
                {isAr ? 'شروط الدفع' : 'Payment Terms'}
              </label>
              <div className="relative">
                <CreditCard className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 left-3 rtl:left-auto rtl:right-3" />
                <input
                  type="text"
                  list="supplier-payment-presets"
                  name="paymentTerms"
                  value={supplierData.paymentTerms}
                  onChange={handleChange}
                  placeholder={isAr ? 'نقدي / تحويل بنكي / آجل 30 يوم' : 'Cash / Bank / Net 30'}
                  className="w-full pl-9 pr-3 rtl:pl-3 rtl:pr-9 py-2.5 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 outline-none transition"
                />
                <datalist id="supplier-payment-presets">
                  {PAYMENT_TERMS_PRESETS_AR.map(p => <option key={p} value={p} />)}
                </datalist>
              </div>
            </div>

            {/* Address */}
            <div>
              <label className="block mb-1.5 text-xs font-bold text-slate-700 dark:text-slate-300">
                {isAr ? 'العنوان / المنطقة' : 'Address / Location'}
              </label>
              <div className="relative">
                <MapPin className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 left-3 rtl:left-auto rtl:right-3" />
                <input
                  type="text"
                  name="address"
                  value={supplierData.address}
                  onChange={handleChange}
                  placeholder={isAr ? 'المنامة / سلماباد / المنطقة الصناعية' : 'Manama / Salmabad / Industrial Area'}
                  className="w-full pl-9 pr-3 rtl:pl-3 rtl:pr-9 py-2.5 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 outline-none transition"
                />
              </div>
            </div>

            {/* Notes */}
            <div className="sm:col-span-2">
              <label className="block mb-1.5 text-xs font-bold text-slate-700 dark:text-slate-300">
                {isAr ? 'ملاحظات إضافية' : 'Notes'}
              </label>
              <div className="relative">
                <FileText className="w-4 h-4 text-slate-400 absolute top-3 left-3 rtl:left-auto rtl:right-3" />
                <textarea
                  name="notes"
                  rows={2}
                  value={supplierData.notes}
                  onChange={handleChange}
                  placeholder={isAr ? 'مواعيد التوريد، رقم الحساب البنكي، أو تفاصيل الضمان...' : 'Delivery schedule, IBAN, warranty notes...'}
                  className="w-full pl-9 pr-3 rtl:pl-3 rtl:pr-9 py-2.5 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 outline-none transition resize-none"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Sticky Footer */}
        <div className="flex items-center justify-end gap-2.5 px-5 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/40 shrink-0">
          <button
            onClick={onClose}
            type="button"
            disabled={isSaving}
            className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
          >
            {isAr ? 'إلغاء' : (t('suppliers.add_modal.cancel_button') || 'Cancel')}
          </button>
          <button
            type="submit"
            disabled={isSaving}
            className="px-6 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-amber-500 dark:hover:bg-amber-400 text-white dark:text-slate-950 font-black text-xs sm:text-sm shadow-md transition active:scale-98 disabled:opacity-50 cursor-pointer"
          >
            {isSaving
              ? (isAr ? 'جاري الحفظ...' : 'Saving...')
              : isEditing
                ? (isAr ? 'حفظ التغييرات' : 'Save Changes')
                : (isAr ? 'إضافة المورد' : (t('suppliers.add_modal.save_button') || 'Save Supplier'))}
          </button>
        </div>
      </form>
    </div>
  );
};

export default AddEditSupplierModal;
