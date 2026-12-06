import React, { useState } from 'react';
import { KitchenContract } from '../../types';
import { useTranslation } from '../../contexts/LanguageContext';
import { formatBahrainDate } from '../../lib/utils';
import { MessageCircle, ShieldCheck } from 'lucide-react';
import LetterheadPreviewShell from '../print/LetterheadPreviewShell';

interface ContractPrintModalProps {
  isOpen: boolean;
  onClose: () => void;
  contract: KitchenContract;
}

export const ContractPrintModal: React.FC<ContractPrintModalProps> = ({
  isOpen,
  onClose,
  contract,
}) => {
  const { language, formatCurrency } = useTranslation();
  const isAr = language === 'ar';

  const [editNotes, setEditNotes] = useState(contract.notes || '');

  if (!isOpen) return null;

  const handleSendWhatsApp = () => {
    const phone = contract.customerPhone.replace(/[^0-9]/g, '');
    const milestonesSummary = contract.milestones
      .map((m, i) => `${i + 1}. ${m.title}: ${formatCurrency(m.amount)} (${m.percentage}%) - [${m.status === 'Paid' ? 'مدفوعة ✅' : 'مستحقة ⏳'}]`)
      .join('\n');

    const text = isAr
      ? `عقد تفصيل وتركيب مطبخ - مطابخنا ✨\n\nعزيزي العميل: ${contract.customerName}\nرقم العقد: ${contract.contractNumber}\nطراز المطبخ: ${contract.kitchenDesign}\nالمقاسات: ${contract.dimensions || 'حسب المخطط'}\nالخشب/الهيكل: ${contract.woodType || 'HPL عالي الجودة'}\nالرخام: ${contract.countertopType || 'كوارتز نانو'}\nالأجهزة المتضمنة: ${contract.appliancesIncluded || 'حسب الاتفاق'}\n\nإجمالي العقد: ${formatCurrency(contract.totalAmount)}\nالمدفوع: ${formatCurrency(contract.paidAmount)}\nالمتبقي: ${formatCurrency(contract.remainingAmount)}\nمدة الضمان: ${contract.warrantyYears || 10} سنوات\nتاريخ التسليم المتوقع: ${contract.expectedDeliveryDate || '35 يوم من التوقيع'}\n\nجدولة الدفعات المرحلية:\n${milestonesSummary}\n\nمتجرنا تتمنى لكم تجربة مميزة.`
      : `Kitchen Installation Contract - Your Company ✨\n\nDear ${contract.customerName},\nContract #: ${contract.contractNumber}\nDesign: ${contract.kitchenDesign}\nTotal: ${formatCurrency(contract.totalAmount)}\nPaid: ${formatCurrency(contract.paidAmount)}\nRemaining: ${formatCurrency(contract.remainingAmount)}\nWarranty: ${contract.warrantyYears || 10} Years\nDelivery Date: ${contract.expectedDeliveryDate}\n\nMilestones:\n${milestonesSummary}`;

    window.open(`https://wa.me/${phone}?text=${encodeURIComponent(text)}`, '_blank');
  };

  return (
    <LetterheadPreviewShell
      isOpen={isOpen}
      onClose={onClose}
      title={isAr ? `معاينة وطباعة عقد المطبخ (${contract.contractNumber})` : `Contract Preview (${contract.contractNumber})`}
      fileName={`Contract-${contract.contractNumber}.pdf`}
      documentTitle={`Contract-${contract.contractNumber}`}
      direction={isAr ? 'rtl' : 'ltr'}
      contentKey={`${contract.id}-${editNotes}`}
      editableFieldsPanel={
        <div className="text-xs">
          <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
            {isAr ? 'ملاحظات خاصة بالعقد' : 'Contract Notes'}
          </label>
          <input
            type="text"
            value={editNotes}
            onChange={e => setEditNotes(e.target.value)}
            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
          />
        </div>
      }
      headerActions={
        <button
          type="button"
          onClick={handleSendWhatsApp}
          className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition flex items-center gap-1.5 shadow-xs"
        >
          <MessageCircle className="w-3.5 h-3.5" />
          <span>{isAr ? 'إرسال العقد واتساب' : 'WhatsApp'}</span>
        </button>
      }
    >
      <div dir={isAr ? 'rtl' : 'ltr'} className="space-y-4 text-slate-900 font-sans text-xs" style={{ letterSpacing: '0px' }}>
        <div
          data-print-block="contract-header"
          className="flex flex-wrap items-center justify-between border-b-2 border-[#0A222D] pb-3 gap-3"
        >
          <div className="px-3.5 py-1.5 bg-[#0A222D] text-white text-sm font-bold rounded-lg">
            {isAr ? 'عقد تفصيل وتوريد مطبخ معتمد' : 'Kitchen Supply & Installation Contract'}
          </div>
          <div className="text-end text-xs space-y-0.5">
            <p className="font-mono font-bold text-slate-900">
              {isAr ? 'رقم العقد:' : 'Contract No:'} <span className="text-[#0A222D]">{contract.contractNumber}</span>
            </p>
            <p className="text-slate-600">
              {isAr ? 'تاريخ العقد:' : 'Date:'} {formatBahrainDate(contract.contractDate, 'ar-BH')}
            </p>
            <p className="text-slate-600">
              {isAr ? 'تاريخ التسليم المتوقع:' : 'Expected Delivery:'}{' '}
              {contract.expectedDeliveryDate ? formatBahrainDate(contract.expectedDeliveryDate, 'ar-BH') : '35 يوم'}
            </p>
          </div>
        </div>

        <div data-print-block="contract-customer" className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-3 gap-3">
          <div>
            <span className="text-slate-500 block font-semibold">{isAr ? 'اسم العميل (الطرف الثاني):' : 'Customer:'}</span>
            <span className="font-bold text-slate-900 text-sm">{contract.customerName}</span>
          </div>
          <div>
            <span className="text-slate-500 block font-semibold">{isAr ? 'رقم الهاتف / واتساب:' : 'Phone:'}</span>
            <span dir="ltr" className="font-mono font-bold text-slate-900">{contract.customerPhone}</span>
          </div>
          <div>
            <span className="text-slate-500 block font-semibold">{isAr ? 'موقع التركيب:' : 'Location:'}</span>
            <span className="font-medium text-slate-800">{contract.customerAddress || 'مملكة البحرين'}</span>
          </div>
        </div>

        <div data-print-block="contract-specs">
          <h3 className="text-xs font-bold text-white bg-[#0A222D] px-3 py-2 rounded-t-xl">
            {isAr ? 'أولاً: المواصفات الفنية المعتمدة للمطبخ' : '1. Technical Specifications'}
          </h3>
          <table className="w-full text-xs border border-slate-200">
            <tbody>
              <tr className="border-b border-slate-200">
                <td className="w-1/3 p-2 font-bold bg-slate-50 text-slate-700">طراز وتصميم المطبخ:</td>
                <td className="p-2 font-semibold text-slate-900">{contract.kitchenDesign}</td>
              </tr>
              <tr className="border-b border-slate-200">
                <td className="p-2 font-bold bg-slate-50 text-slate-700">المقاسات والأبعاد:</td>
                <td className="p-2 text-slate-900">{contract.dimensions || 'حسب المخطط الفني المرفق'}</td>
              </tr>
              <tr className="border-b border-slate-200">
                <td className="p-2 font-bold bg-slate-50 text-slate-700">خامات الهيكل والخزائن:</td>
                <td className="p-2 text-slate-900">{contract.woodType || 'صاج حراري / HPL ألماني عالي المقاومة'}</td>
              </tr>
              <tr className="border-b border-slate-200">
                <td className="p-2 font-bold bg-slate-50 text-slate-700">الكاونتر وسطح الرخام:</td>
                <td className="p-2 text-slate-900">{contract.countertopType || 'رخام صناعي كوارتز نانو'}</td>
              </tr>
              <tr className="border-b border-slate-200">
                <td className="p-2 font-bold bg-slate-50 text-slate-700">المفصلات والإكسسوارات:</td>
                <td className="p-2 text-slate-900">{contract.accessories || 'مفصلات بلوم نمساوي هيدروليك + إضاءة LED'}</td>
              </tr>
              <tr>
                <td className="p-2 font-bold bg-slate-50 text-slate-700">الأجهزة المتضمنة:</td>
                <td className="p-2 text-slate-900">{contract.appliancesIncluded || 'حسب قائمة الأجهزة المرفقة بالعقد'}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div>
          <h3 className="text-xs font-bold text-white bg-[#0A222D] px-3 py-2 rounded-t-xl">
            {isAr ? 'ثانياً: جدول الدفعات المالية المرحلية' : '2. Milestone Payment Schedule'}
          </h3>
          <table data-print-table="contract-milestones" className="w-full text-xs border border-slate-200 text-center">
            <thead>
              <tr className="bg-slate-100 border-b border-slate-200 font-bold text-slate-700">
                <th className="p-2 text-start"># المرحلة / استحقاق الدفعة</th>
                <th className="p-2">النسبة</th>
                <th className="p-2">المبلغ (د.ب)</th>
                <th className="p-2">تاريخ الاستحقاق</th>
                <th className="p-2">حالة السداد</th>
              </tr>
            </thead>
            <tbody>
              {contract.milestones.map((ms, idx) => (
                <tr key={ms.id} className="border-b border-slate-100">
                  <td className="p-2 font-semibold text-slate-900 text-start">
                    {idx + 1}. {ms.title}
                  </td>
                  <td className="p-2 font-mono font-bold">{ms.percentage}%</td>
                  <td className="p-2 font-mono font-bold text-slate-900">{formatCurrency(ms.amount)}</td>
                  <td className="p-2 text-slate-600">{ms.dueDate || '-'}</td>
                  <td className="p-2">
                    {ms.status === 'Paid' ? (
                      <span className="inline-block px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold text-[10px]">
                        مدفوعة ({ms.paidMethod || 'مسددة'})
                      </span>
                    ) : (
                      <span className="inline-block px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-bold text-[10px]">
                        مستحقة عند المرحلة
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div data-print-block="contract-summary" className="p-3.5 rounded-xl bg-[#0A222D] text-white grid grid-cols-4 gap-3 text-xs">
          <div>
            <span className="text-slate-300 block">إجمالي قيمة العقد</span>
            <span className="text-base font-black font-mono">{formatCurrency(contract.totalAmount)}</span>
          </div>
          <div>
            <span className="text-slate-300 block">إجمالي المسدد</span>
            <span className="text-base font-black font-mono text-emerald-300">{formatCurrency(contract.paidAmount)}</span>
          </div>
          <div>
            <span className="text-slate-300 block">المبلغ المتبقي</span>
            <span className="text-base font-black font-mono text-amber-300">{formatCurrency(contract.remainingAmount)}</span>
          </div>
          <div>
            <span className="text-slate-300 block">مدة الضمان</span>
            <span className="text-sm font-bold flex items-center gap-1 mt-0.5">
              <ShieldCheck className="w-3.5 h-3.5 text-amber-300" />
              <span>{contract.warrantyYears || 10} سنوات</span>
            </span>
          </div>
        </div>

        <div data-print-block="contract-terms" className="text-[11px] text-slate-600 space-y-1 bg-slate-50 p-3 rounded-xl border border-slate-200">
          <h4 className="font-bold text-slate-800 text-xs mb-1">الشروط والأحكام العامة:</h4>
          <p>1. يلتزم الطرف الأول (متجرنا) بتنفيذ المطبخ وفق المواصفات والمخطط المتفق عليه.</p>
          <p>2. يلتزم الطرف الثاني (العميل) بسداد الدفعات المالية في مواعيد استحقاقها.</p>
          <p>3. يسري الضمان المعتمد من تاريخ التسليم النهائي واستلام شهادة الإنجاز.</p>
          {editNotes && <p className="font-semibold text-slate-800 mt-1">ملاحظات خاصة: {editNotes}</p>}
        </div>

        <div data-print-block="contract-signatures" className="grid grid-cols-2 gap-10 pt-3 border-t border-slate-200 text-xs text-center">
          <div>
            <p className="font-bold text-slate-900 mb-14">توقيع وختم الطرف الأول (متجرنا)</p>
            <div className="border-t border-dashed border-slate-300 w-44 mx-auto" />
          </div>
          <div>
            <p className="font-bold text-slate-900 mb-14">توقيع الطرف الثاني (العميل)</p>
            <div className="border-t border-dashed border-slate-300 w-44 mx-auto pt-1 text-slate-500">
              {contract.customerName}
            </div>
          </div>
        </div>
      </div>
    </LetterheadPreviewShell>
  );
};
