import React, { useEffect, useState } from 'react';
import { useTranslation } from '../../contexts/LanguageContext';
import { useAppContext } from '../../contexts/AppContext';
import { FileText } from 'lucide-react';
import LetterheadPreviewShell from '../print/LetterheadPreviewShell';
import { formatBahrainDate } from '../../lib/utils';

export type ReportType = 'sales' | 'inventory' | 'stock_movement' | 'finance' | 'staff';

interface PrintReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  reportType: ReportType;
  timeframe: string;
  data: {
    title: string;
    periodLabel: string;
    summaryCards: { label: string; value: string; hint?: string }[];
    tableHeaders: string[];
    tableRows: (string | number)[][];
    totalsRow?: (string | number)[];
    notes?: string;
  };
}

export const PrintReportModal: React.FC<PrintReportModalProps> = ({
  isOpen,
  onClose,
  data,
}) => {
  const { language, formatNumber } = useTranslation();
  const { currentUser } = useAppContext();
  const isAr = language === 'ar';

  const now = new Date();
  const defaultDateStr = formatBahrainDate(now, isAr ? 'ar-BH' : 'en-GB', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  // Editable report metadata & notes in print preview (Requirement #6)
  const [editTitle, setEditTitle] = useState(data.title);
  const [editPeriod, setEditPeriod] = useState(data.periodLabel);
  const [editDateStr, setEditDateStr] = useState(defaultDateStr);
  const [editNotes, setEditNotes] = useState(data.notes || '');

  useEffect(() => {
    setEditTitle(data.title);
    setEditPeriod(data.periodLabel);
    setEditNotes(data.notes || '');
  }, [data.title, data.periodLabel, data.notes]);

  if (!isOpen) return null;

  const handleExportCsv = () => {
    const csvRows: string[] = [];
    csvRows.push(data.tableHeaders.map(h => `"${h}"`).join(','));
    data.tableRows.forEach(row => {
      csvRows.push(row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(','));
    });
    if (data.totalsRow) {
      csvRows.push(data.totalsRow.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(','));
    }

    const csvContent = '\uFEFF' + csvRows.join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Report-${editTitle.replace(/\s+/g, '_')}-${now.toISOString().split('T')[0]}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const editablePanel = (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
      <div>
        <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
          {isAr ? 'عنوان التقرير' : 'Report Title'}
        </label>
        <input
          type="text"
          value={editTitle}
          onChange={e => setEditTitle(e.target.value)}
          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
        />
      </div>
      <div>
        <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
          {isAr ? 'الفترة' : 'Period'}
        </label>
        <input
          type="text"
          value={editPeriod}
          onChange={e => setEditPeriod(e.target.value)}
          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
        />
      </div>
      <div>
        <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
          {isAr ? 'تاريخ الاستخراج' : 'Generated Date'}
        </label>
        <input
          type="text"
          value={editDateStr}
          onChange={e => setEditDateStr(e.target.value)}
          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
        />
      </div>
      <div>
        <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
          {isAr ? 'ملاحظات التقرير' : 'Report Notes'}
        </label>
        <input
          type="text"
          value={editNotes}
          onChange={e => setEditNotes(e.target.value)}
          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
        />
      </div>
    </div>
  );

  return (
    <LetterheadPreviewShell
      isOpen={isOpen}
      onClose={onClose}
      title={editTitle}
      subtitle={`${isAr ? 'الفترة:' : 'Period:'} ${editPeriod}`}
      fileName={`Report-${editTitle.replace(/\s+/g, '_')}-${now.toISOString().split('T')[0]}.pdf`}
      documentTitle={`Report-${editTitle}`}
      direction={isAr ? 'rtl' : 'ltr'}
      editableFieldsPanel={editablePanel}
      contentKey={`${editTitle}-${editPeriod}-${editDateStr}-${editNotes}-${data.tableRows.length}`}
      headerActions={
        <button
          onClick={handleExportCsv}
          type="button"
          className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 border border-slate-200 dark:border-slate-700 font-semibold rounded-xl text-xs px-3 py-1.5 transition"
        >
          <FileText className="w-3.5 h-3.5" />
          <span>{isAr ? 'تصدير Excel CSV' : 'CSV'}</span>
        </button>
      }
    >
      <div dir={isAr ? 'rtl' : 'ltr'} className="space-y-4 text-slate-900 font-sans" style={{ letterSpacing: '0px' }}>
        {/* Report Heading Strip */}
        <div
          data-print-block="report-header"
          className="flex flex-wrap justify-between items-center pb-3 border-b-2 border-[#0A222D] gap-3"
        >
          <div>
            <span className="inline-block px-3 py-1 rounded-md bg-[#0A222D] text-white text-[11px] font-bold mb-1.5">
              {isAr ? 'تقرير إداري رسمي' : 'Official Management Report'}
            </span>
            <h2 className="text-lg font-black text-slate-900">{editTitle}</h2>
          </div>

          <div className="bg-slate-50 px-3.5 py-2 rounded-xl border border-slate-200 text-xs space-y-0.5 text-end">
            <div>
              <span className="font-bold text-slate-700">{isAr ? 'الفترة: ' : 'Period: '}</span>
              <span>{editPeriod}</span>
            </div>
            <div className="text-[11px] text-slate-500">
              <span className="font-bold text-slate-600">{isAr ? 'تاريخ الاستخراج: ' : 'Generated: '}</span>
              <span>{editDateStr}</span>
            </div>
          </div>
        </div>

        {/* Executive Summary Cards */}
        {data.summaryCards && data.summaryCards.length > 0 && (
          <div data-print-block="report-kpis" className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {data.summaryCards.map((card, idx) => (
              <div key={idx} className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-start">
                <span className="text-[11px] font-bold text-slate-500 block">{card.label}</span>
                <span className="text-base font-black text-slate-900 block mt-1">{card.value}</span>
                {card.hint && <span className="text-[10px] text-slate-500 block mt-0.5">{card.hint}</span>}
              </div>
            ))}
          </div>
        )}

        {/* Detailed Data Table (paginated automatically per row, repeating thead on every page) */}
        <div className="overflow-hidden rounded-xl border border-slate-200">
          <table data-print-table="report-table" className="w-full text-xs text-start border-collapse">
            <thead>
              <tr className="bg-[#0A222D] text-white">
                {data.tableHeaders.map((head, hIdx) => (
                  <th key={hIdx} className={`p-2.5 font-bold ${hIdx === 0 ? 'text-start' : 'text-center'}`}>
                    {head}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {data.tableRows.map((row, rIdx) => (
                <tr key={rIdx} className={rIdx % 2 === 0 ? 'bg-white' : 'bg-slate-50/70'}>
                  {row.map((cell, cIdx) => (
                    <td
                      key={cIdx}
                      className={`p-2.5 text-slate-800 ${cIdx === 0 ? 'text-start font-medium' : 'text-center'}`}
                    >
                      {typeof cell === 'number' ? formatNumber(cell) : cell}
                    </td>
                  ))}
                </tr>
              ))}

              {data.tableRows.length === 0 && (
                <tr>
                  <td colSpan={data.tableHeaders.length} className="p-8 text-center text-slate-400">
                    {isAr ? 'لا توجد بيانات مسجلة لهذه الفترة' : 'No records found for this period'}
                  </td>
                </tr>
              )}

              {data.totalsRow && (
                <tr className="bg-amber-500/10 font-bold border-t-2 border-slate-300">
                  {data.totalsRow.map((tot, tIdx) => (
                    <td
                      key={tIdx}
                      className={`p-2.5 text-slate-900 font-black ${tIdx === 0 ? 'text-start' : 'text-center'}`}
                    >
                      {typeof tot === 'number' ? formatNumber(tot) : tot}
                    </td>
                  ))}
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Report Metadata & Notes Footer Block */}
        <div
          data-print-block="report-footer-meta"
          className="pt-3 border-t border-slate-200 flex flex-wrap justify-between items-end gap-4 text-xs text-slate-500"
        >
          <div>
            <p className="font-semibold text-slate-700">
              {isAr ? 'تم استخراج التقرير بواسطة:' : 'Report extracted by:'}{' '}
              {currentUser?.name || (isAr ? 'مدير النظام' : 'Admin')}
            </p>
            {editNotes && <p className="text-[11px] text-slate-600 mt-1">{editNotes}</p>}
          </div>
          <div className="text-center w-44 pt-1">
            <p className="text-[11px] font-bold text-slate-600 mb-12">
              {isAr ? 'اعتماد الإدارة (الختم والتوقيع)' : 'Management Authorization'}
            </p>
            <div className="border-b border-dashed border-slate-300" />
          </div>
        </div>
      </div>
    </LetterheadPreviewShell>
  );
};

export default PrintReportModal;
