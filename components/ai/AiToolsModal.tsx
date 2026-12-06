import React, { useMemo, useState } from 'react';
import { X, MessageCircle, Package, BarChart3, FileText, ShoppingCart, Copy, Check, RefreshCw, ShieldAlert } from 'lucide-react';
import { useAppContext } from '../../contexts/AppContext';
import { getBahrainDateString } from '../../lib/utils';
import {
  draftWhatsAppReply, generateProductText, computeDailyFacts, dailySummary,
  draftQuotationText, reorderCandidates, reorderNote, customerContextFor, ProductTextResult
} from '../../lib/aiFeatures';

type Tab = 'reply' | 'product' | 'daily' | 'quote' | 'reorder';
const TABS: Array<{ id: Tab; label: string; icon: any }> = [
  { id: 'reply', label: 'رد واتساب', icon: MessageCircle },
  { id: 'product', label: 'وصف وأسماء المنتج', icon: Package },
  { id: 'daily', label: 'ملخص اليوم', icon: BarChart3 },
  { id: 'quote', label: 'نص عرض سعر', icon: FileText },
  { id: 'reorder', label: 'اقتراح إعادة الطلب', icon: ShoppingCart },
];

const box = 'w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-3 text-sm text-slate-900 dark:text-slate-100 outline-none focus:border-amber-400';
const btn = 'px-4 py-2 rounded-xl bg-slate-900 dark:bg-amber-500 text-white dark:text-slate-900 text-xs font-black disabled:opacity-50 flex items-center gap-1.5';
const btn2 = 'px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5';

export const AiToolsModal: React.FC<{ isOpen: boolean; onClose: () => void }> = ({ isOpen, onClose }) => {
  const { products, orders, customers, updateProduct } = useAppContext();
  const [tab, setTab] = useState<Tab>('reply');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const [copied, setCopied] = useState(false);
  // reply
  const [msg, setMsg] = useState(''); const [who, setWho] = useState(''); const [tone, setTone] = useState<'formal' | 'friendly'>('friendly'); const [reply, setReply] = useState(''); const [phone, setPhone] = useState('');
  // product
  const [pq, setPq] = useState(''); const [pid, setPid] = useState(''); const [pt, setPt] = useState<ProductTextResult | null>(null);
  // daily
  const [daily, setDaily] = useState(''); const facts = useMemo(() => computeDailyFacts(products, orders, getBahrainDateString()), [products, orders]);
  // quote
  const [need, setNeed] = useState(''); const [qitems, setQitems] = useState(''); const [qtext, setQtext] = useState('');
  // reorder
  const cands = useMemo(() => reorderCandidates(products, orders), [products, orders]); const [rnote, setRnote] = useState('');

  if (!isOpen) return null;
  const run = async (fn: () => Promise<void>) => {
    setLoading(true); setError(''); setNote('');
    try { await fn(); } catch (e: any) { setError(e?.message || 'تعذر التنفيذ'); } finally { setLoading(false); }
  };
  const copy = (t: string) => { navigator.clipboard.writeText(t); setCopied(true); setTimeout(() => setCopied(false), 1500); };
  const mark = (c: boolean) => setNote(c ? 'نتيجة محفوظة (لم تُستهلك حصة الذكاء الاصطناعي).' : '');
  const matches = pq.trim() ? products.filter(p => (p.nameAr || '').includes(pq) || p.name.toLowerCase().includes(pq.toLowerCase()) || p.sku.toLowerCase().includes(pq.toLowerCase())).slice(0, 6) : [];
  const sel = products.find(p => p.id === pid);
  const waLink = (t: string) => 'https://wa.me/' + phone.replace(/\D/g, '') + '?text=' + encodeURIComponent(t);

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-3 bg-slate-950/70 backdrop-blur-sm" dir="rtl">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-2xl max-h-[90vh] shadow-2xl flex flex-col overflow-hidden">
        <div className="p-4 flex items-center justify-between bg-slate-900 text-white">
          <h3 className="font-black text-sm">أدوات الذكاء الاصطناعي</h3>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/10"><X className="w-4 h-4" /></button>
        </div>
        <div className="px-4 py-2 bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 text-[11px] flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 flex-shrink-0" />
          كل النصوص مسودات للمراجعة. لا يُرسل شيء تلقائياً، وقد يخطئ الذكاء الاصطناعي، راجع قبل الإرسال أو الحفظ. الأسعار لا تتغير أبداً.
        </div>
        <div className="flex gap-1.5 p-3 overflow-x-auto border-b border-slate-100 dark:border-slate-800">
          {TABS.map(t => (
            <button key={t.id} onClick={() => { setTab(t.id); setError(''); setNote(''); }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap flex items-center gap-1.5 ${tab === t.id ? 'bg-slate-900 dark:bg-amber-500 text-white dark:text-slate-900' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'}`}>
              <t.icon className="w-3.5 h-3.5" />{t.label}
            </button>
          ))}
        </div>
        <div className="p-4 overflow-y-auto space-y-3 text-sm">
          {tab === 'reply' && (<>
            <textarea className={box} rows={3} placeholder="الصق رسالة العميل هنا" value={msg} onChange={e => setMsg(e.target.value)} />
            <div className="grid grid-cols-2 gap-2">
              <input className={box} placeholder="اسم أو رقم العميل (لسحب حالة طلباته)" value={who} onChange={e => setWho(e.target.value)} />
              <input className={box} dir="ltr" placeholder="رقم واتساب مع المفتاح 973..." value={phone} onChange={e => setPhone(e.target.value)} />
            </div>
            <div className="flex gap-2 items-center">
              <select className={box + ' !w-auto'} value={tone} onChange={e => setTone(e.target.value as any)}><option value="friendly">ودّي</option><option value="formal">رسمي</option></select>
              <button disabled={loading || !msg.trim()} className={btn} onClick={() => run(async () => { const r = await draftWhatsAppReply(msg, customerContextFor(who, orders, customers), tone); setReply(r.text); mark(r.cached); })}>{loading ? '...' : 'اكتب مسودة الرد'}</button>
            </div>
            {reply && (<>
              <textarea className={box} rows={6} value={reply} onChange={e => setReply(e.target.value)} />
              <div className="flex gap-2 flex-wrap">
                <button className={btn2} onClick={() => copy(reply)}>{copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}نسخ</button>
                {phone.replace(/\D/g, '').length >= 8 && <a className={btn2} href={waLink(reply)} target="_blank" rel="noreferrer"><MessageCircle className="w-3.5 h-3.5" />فتح واتساب بالنص (الإرسال يدوي)</a>}
                <button className={btn2} disabled={loading} onClick={() => run(async () => { const r = await draftWhatsAppReply(msg, customerContextFor(who, orders, customers), tone, true); setReply(r.text); })}><RefreshCw className="w-3.5 h-3.5" />صياغة أخرى</button>
              </div>
            </>)}
          </>)}

          {tab === 'product' && (<>
            <input className={box} placeholder="ابحث عن المنتج بالاسم أو الكود" value={pq} onChange={e => { setPq(e.target.value); setPid(''); setPt(null); }} />
            {!sel && matches.map(p => <button key={p.id} onClick={() => { setPid(p.id); setPq(p.nameAr || p.name); }} className="block w-full text-right px-3 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs">{p.nameAr || p.name} <span className="text-slate-400">{p.sku}</span></button>)}
            {sel && <button disabled={loading} className={btn} onClick={() => run(async () => { const r = await generateProductText(sel); setPt(r.result); mark(r.cached); })}>{loading ? '...' : 'اقترح الأسماء والوصف'}</button>}
            {sel && pt && (<div className="space-y-2">
              {(['nameAr', 'nameEn', 'descriptionAr', 'descriptionEn'] as const).map(k => (
                <div key={k}><div className="text-[10px] text-slate-500 mb-1">{({ nameAr: 'الاسم بالعربي', nameEn: 'الاسم بالإنجليزي', descriptionAr: 'الوصف بالعربي', descriptionEn: 'الوصف بالإنجليزي' })[k]}</div>
                  <textarea className={box} rows={k.startsWith('desc') ? 3 : 1} dir={k.endsWith('En') ? 'ltr' : 'rtl'} value={pt[k]} onChange={e => setPt({ ...pt, [k]: e.target.value })} /></div>))}
              <button className={btn} disabled={loading} onClick={() => run(async () => {
                await updateProduct(sel.id, { nameAr: pt.nameAr || sel.nameAr, name: pt.nameEn || sel.name, descriptionAr: pt.descriptionAr, descriptionEn: pt.descriptionEn });
                setNote('تم حفظ الأسماء والوصف على المنتج. السعر لم يتغير.');
              })}>حفظ على المنتج بعد مراجعتي (بدون السعر)</button>
            </div>)}
          </>)}

          {tab === 'daily' && (<>
            <div className="grid grid-cols-3 gap-2 text-center text-xs">
              <div className={box}><div className="text-slate-500">فواتير اليوم</div><b>{facts.invoices}</b></div>
              <div className={box}><div className="text-slate-500">المبيعات (د.ب)</div><b>{facts.totalBHD.toFixed(3)}</b></div>
              <div className={box}><div className="text-slate-500">مخزون منخفض</div><b>{facts.lowCount}</b></div>
            </div>
            <button disabled={loading} className={btn} onClick={() => run(async () => { const r = await dailySummary(facts); setDaily(r.text); mark(r.cached); })}>{loading ? '...' : 'اكتب ملخص اليوم'}</button>
            {daily && <><div className={box + ' whitespace-pre-wrap'}>{daily}</div><button className={btn2} onClick={() => copy(daily)}>{copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}نسخ</button></>}
          </>)}

          {tab === 'quote' && (<>
            <textarea className={box} rows={3} placeholder="ماذا يحتاج العميل؟ (مثال: مطبخ جديد في مدينة حمد)" value={need} onChange={e => setNeed(e.target.value)} />
            <textarea className={box} rows={2} placeholder="الأصناف المتفق عليها (اختياري، بدون أسعار)" value={qitems} onChange={e => setQitems(e.target.value)} />
            <button disabled={loading || !need.trim()} className={btn} onClick={() => run(async () => { const r = await draftQuotationText(need, qitems); setQtext(r.text); mark(r.cached); })}>{loading ? '...' : 'اكتب نص العرض'}</button>
            {qtext && <><textarea className={box} rows={9} value={qtext} onChange={e => setQtext(e.target.value)} /><button className={btn2} onClick={() => copy(qtext)}>{copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}نسخ</button></>}
          </>)}

          {tab === 'reorder' && (<>
            {cands.length === 0 ? <div className="text-slate-500 text-xs">لا توجد أصناف قريبة من النفاد بحسب مبيعات آخر 60 يوماً.</div> : (
              <div className="rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
                {cands.map(c => (
                  <div key={c.product.id} className="flex items-center justify-between px-3 py-2 text-xs border-b last:border-0 border-slate-100 dark:border-slate-800">
                    <span className="font-bold">{c.product.nameAr || c.product.name}</span>
                    <span className="text-slate-500">المخزون {c.product.stock} · يكفي {Math.max(0, Math.round(c.daysUntilStockout))} يوم · اقتراح الطلب {c.recommendedReorderQty}</span>
                  </div>))}
              </div>)}
            {cands.length > 0 && <button disabled={loading} className={btn} onClick={() => run(async () => { const r = await reorderNote(cands); setRnote(r.text); mark(r.cached); })}>{loading ? '...' : 'اكتب ملاحظة الأولويات'}</button>}
            {rnote && <div className={box + ' whitespace-pre-wrap'}>{rnote}</div>}
            <div className="text-[11px] text-slate-500">الكميات محسوبة من مبيعات آخر 60 يوماً، والذكاء الاصطناعي يكتب الملاحظة فقط. لا يُنشأ أمر شراء تلقائياً.</div>
          </>)}

          {error && <div className="text-xs text-red-600 bg-red-50 dark:bg-red-950/30 rounded-lg p-2">{error}</div>}
          {note && <div className="text-xs text-emerald-700 bg-emerald-50 dark:bg-emerald-950/30 rounded-lg p-2">{note}</div>}
        </div>
      </div>
    </div>
  );
};
