import React, { useState, useRef, useEffect } from 'react';
import { 
  Sparkles, 
  X, 
  Send, 
  Bot, 
  User, 
  RefreshCw,
  Copy,
  Check,
  Zap,
  KeyRound,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  ShieldCheck,
  AlertCircle,
  FileText,
  Plus,
  Minus,
  Trash2,
  CheckCircle2
} from 'lucide-react';
import { useAppContext } from '../../contexts/AppContext';
import { useSettings } from '../../contexts/SettingsContext';
import {
  CopilotInvoiceDraft,
  askBusinessCopilot,
  getEffectiveApiKey,
  getActiveModelLabel,
  getStoredAiConfig,
  processCopilotInvoiceTurn,
  recomputeCopilotDraftTotals
} from '../../lib/aiService';
import { AiToolsModal } from './AiToolsModal';
import { useVoiceInput } from '../../lib/voiceInput';
import { formatBahrainTime } from '../../lib/utils';
import { speakAssistantReply, stopVoiceSound } from '../../lib/voiceGreeting';

interface Message {
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

interface AiCopilotModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AiCopilotModal: React.FC<AiCopilotModalProps> = ({ isOpen, onClose }) => {
  const { products, orders, customers, deliveries, expenses, employees, currentUser, addOrder, setActiveScreen } = useAppContext();
  const { voiceConfig } = useSettings();
  const [toolsOpen, setToolsOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'assistant',
      content: `مرحباً بك! أنا **مساعد متجرنا التنفيذي الذكي** ✨\nأنا مرتبط بقاعدة بيانات المعرض الحية لمساعدتك في:\n- تحليل المبيعات والإيرادات اليومية والشهرية.\n- فحص نواقص المخزون والتنبؤ بمواعيد النفاد.\n- تجهيز ومراجعة مسودات الفواتير بأمان (دون أي حفظ قبل قولك أو ضغطك على "اعتمد الفاتورة").\n\nكيف يمكنني خدمتك اليوم؟`,
      timestamp: formatBahrainTime(new Date(), 'ar-BH', { hour: '2-digit', minute: '2-digit' })
    }
  ]);
  const [inputQuery, setInputQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);
  const [pendingDraft, setPendingDraft] = useState<CopilotInvoiceDraft | null>(null);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const [voiceReplyEnabled, setVoiceReplyEnabled] = useState(true);
  const [replyVoiceError, setReplyVoiceError] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const hasApiKey = Boolean(getEffectiveApiKey());
  const activeModelBadge = getActiveModelLabel();

  const speakReply = (rawText: string) => {
    if (!voiceReplyEnabled) return;
    setReplyVoiceError(null);
    speakAssistantReply(rawText, {
      userId: currentUser?.id,
      language: 'ar',
      configOverride: voiceConfig,
      onError: setReplyVoiceError
    });
  };

  const { isRecording, isTranscribing, voiceError, clearVoiceError, toggleRecording } = useVoiceInput({
    lang: 'ar-SA',
    onTranscript: (spokenText) => {
      if (spokenText.trim()) {
        void handleSend(spokenText.trim());
      }
    }
  });

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (isOpen) {
      setTimeout(scrollToBottom, 100);
    } else {
      stopVoiceSound();
    }
  }, [isOpen, messages, pendingDraft]);

  if (!isOpen) return null;

  const pushAssistantMessage = (content: string) => {
    const msg: Message = {
      role: 'assistant',
      content,
      timestamp: formatBahrainTime(new Date(), 'ar-BH', { hour: '2-digit', minute: '2-digit' })
    };
    setMessages(prev => [...prev, msg]);
    speakReply(content);
  };

  const handleApproveDraft = async (draftToCommit?: CopilotInvoiceDraft) => {
    const targetDraft = draftToCommit || pendingDraft;
    if (!targetDraft || targetDraft.items.length === 0 || savingDraft) return;
    setSavingDraft(true);
    try {
      const normalized = recomputeCopilotDraftTotals(targetDraft);
      const employeeId = currentUser?.id || employees[0]?.id || 'emp-1';
      const orderPayload: any = {
        customerId: normalized.customerId || 'Walk-in',
        customerName: normalized.customerName || 'عميل نقدي',
        employeeId,
        date: new Date().toISOString(),
        items: normalized.items.map(it => ({
          productId: it.productId,
          name: it.name,
          quantity: it.quantity,
          price: it.price,
          vatPercent: normalized.isVatEnabled ? normalized.vatPercent : 0,
          vatAmount: 0
        })),
        subtotal: normalized.subtotal,
        discount: normalized.discount,
        deliveryFee: normalized.deliveryOption === 'charge' ? normalized.deliveryFee : 0,
        total: normalized.total,
        paymentMethod: normalized.paymentMethod
      };

      const savedId = await addOrder(orderPayload, normalized.deliveryOption);
      setPendingDraft(null);
      pushAssistantMessage(
        `✅ تم اعتماد وحفظ الفاتورة للعميل **"${normalized.customerName}"** بنجاح بمبلغ **${normalized.total.toFixed(3)} د.ب** عبر الآلية المعتمدة${savedId ? ` (المعرف: ${savedId})` : ''}.`
      );
    } catch (err: any) {
      pushAssistantMessage(`⚠️ تعذر حفظ الفاتورة المعتمدة: ${err?.message || 'خطأ غير متوقع'}`);
    } finally {
      setSavingDraft(false);
    }
  };

  const handleCancelDraft = () => {
    const cancelledName = pendingDraft?.customerName || '';
    setPendingDraft(null);
    pushAssistantMessage(
      `❌ تم إلغاء مسودة الفاتورة${cancelledName ? ` الخاصة بالعميل **"${cancelledName}"**` : ''} ولم يتم حفظ أي سجل في قاعدة البيانات.`
    );
  };

  const handleDraftQtyChange = (idx: number, delta: number) => {
    setPendingDraft(prev => {
      if (!prev) return null;
      const updatedItems = prev.items
        .map((it, i) => (i === idx ? { ...it, quantity: Math.max(0, it.quantity + delta) } : it))
        .filter(it => it.quantity > 0);
      return recomputeCopilotDraftTotals({ ...prev, items: updatedItems });
    });
  };

  const handleSend = async (textToSend?: string) => {
    const q = (textToSend || inputQuery).trim();
    if (!q || loading || savingDraft) return;

    const userMsg: Message = {
      role: 'user',
      content: q,
      timestamp: formatBahrainTime(new Date(), 'ar-BH', { hour: '2-digit', minute: '2-digit' })
    };

    setMessages(prev => [...prev, userMsg]);
    setInputQuery('');

    // Handle sanctioned Invoice Creation / Review / Approve / Cancel flow BEFORE falling back to general Q&A
    const draftTurn = processCopilotInvoiceTurn(q, products, customers, pendingDraft);
    if (draftTurn.kind === 'cancel') {
      handleCancelDraft();
      return;
    }
    if (draftTurn.kind === 'approve') {
      await handleApproveDraft(draftTurn.draft);
      return;
    }
    if (draftTurn.kind === 'clarify' || draftTurn.kind === 'preview') {
      setPendingDraft(draftTurn.draft);
      pushAssistantMessage(draftTurn.replyText);
      return;
    }

    setLoading(true);

    try {
      const response = await askBusinessCopilot(q, {
        products,
        orders,
        customers,
        deliveries,
        expenses
      });

      pushAssistantMessage(response);
    } catch (err: any) {
      pushAssistantMessage(`⚠️ تعذر إكمال الطلب: ${err.message || 'فشل الاتصال بالذكاء الاصطناعي'}`);
    } finally {
      setLoading(false);
    }
  };

  const quickPrompts = [
    { label: '📊 تحليل مبيعات اليوم', query: 'أعطني ملخصاً تفصيلياً لمبيعات وأرباح اليوم وعدد الطلبات المكتملة مقارنة بالمعدل العام' },
    { label: '⚠️ أصناف المخزون الحرجة', query: 'ما هي الأصناف التي أوشكت على النفاد حالياً وكم الكميات المتبقية وتكلفة إعادة طلبها؟' },
    { label: '🏆 أفضل 5 منتجات مبيعاً', query: 'من هي أكثر 5 منتجات مبيعاً وأكثرها جلباً للإيرادات في المعرض؟' },
    { label: '🚚 موقف التوصيل اليوم', query: 'ما هو موقف طلبات التوصيل المعلقة اليوم وكيف توزعها على مناطق البحرين؟' }
  ];

  const handleCopy = (text: string, index: number) => {
    navigator.clipboard.writeText(text);
    setCopiedIndex(index);
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-200" dir="rtl">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-3xl h-[88vh] max-h-[750px] shadow-2xl flex flex-col overflow-hidden">
        
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-gradient-to-r from-slate-900 via-primary to-slate-900 text-white flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center shadow-inner">
              <Sparkles className="w-5 h-5 text-amber-400 animate-pulse" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-black text-sm sm:text-base text-white">مساعد متجرنا التنفيذي (AI Copilot)</h3>
                <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-amber-400/20 text-amber-300 border border-amber-400/30">
                  {activeModelBadge}
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  <ShieldCheck className="w-2.5 h-2.5" />
                  <span>خاص بالنظام فقط</span>
                </span>
              </div>
              <p className="text-[11px] text-slate-300">مربوط لحظياً ببيانات المبيعات والمخزون والتوصيل • يدعم الصوت المجاني</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button type="button" onClick={() => setToolsOpen(true)} className="px-2.5 py-1.5 rounded-xl bg-amber-500/20 border border-amber-400/40 text-amber-200 text-[11px] font-bold">أدوات AI</button>
            <button
              type="button"
              onClick={() => {
                setVoiceReplyEnabled(v => {
                  const next = !v;
                  if (!next) stopVoiceSound();
                  return next;
                });
              }}
              className={`px-2.5 py-1.5 rounded-xl text-[10px] font-bold flex items-center gap-1 transition cursor-pointer ${
                voiceReplyEnabled
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                  : 'bg-white/10 text-slate-300'
              }`}
              title="تشغيل / كتم الرد الصوتي التلقائي"
            >
              {voiceReplyEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{voiceReplyEnabled ? 'رد صوتي مفعّل' : 'رد صوتي صامت'}</span>
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Missing API Key Warning Banner */}
        {!hasApiKey && (
          <div className="p-3 bg-amber-500/10 border-b border-amber-500/20 text-amber-800 dark:text-amber-300 flex items-center justify-between text-xs px-5">
            <div className="flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-amber-500 flex-shrink-0" />
              <span>مفتاح Gemini API غير مضاف بعد. يمكنك إضافته من صفحة الإعدادات لتفعيل الذكاء الاصطناعي بشكل كامل.</span>
            </div>
            <button
              onClick={() => {
                onClose();
                setActiveScreen('settings');
              }}
              className="px-2.5 py-1 bg-amber-500 text-slate-950 font-bold rounded-lg text-[10px] hover:bg-amber-400 transition"
            >
              ضبط الإعدادات
            </button>
          </div>
        )}

        {/* Chat Messages */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 bg-slate-50/50 dark:bg-slate-950/50">
          {messages.map((msg, idx) => (
            <div
              key={idx}
              className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              {msg.role === 'assistant' && (
                <div className="w-8 h-8 rounded-xl bg-primary text-white flex items-center justify-center flex-shrink-0 mt-1 shadow-sm">
                  <Bot className="w-4 h-4 text-amber-400" />
                </div>
              )}

              <div className={`max-w-[85%] sm:max-w-[78%] rounded-2xl p-3.5 sm:p-4 text-xs sm:text-sm leading-relaxed ${
                msg.role === 'user'
                  ? 'bg-primary text-white rounded-br-none shadow-md font-medium'
                  : 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 rounded-bl-none border border-slate-200/80 dark:border-slate-800 shadow-sm'
              }`}>
                <div className="whitespace-pre-wrap">{msg.content}</div>
                
                <div className={`flex items-center justify-between gap-3 mt-2 pt-1.5 border-t ${
                  msg.role === 'user' ? 'border-white/10 text-slate-300' : 'border-slate-100 dark:border-slate-800 text-slate-400'
                } text-[10px]`}>
                  <span>{msg.timestamp}</span>
                  {msg.role === 'assistant' && (
                    <button
                      onClick={() => handleCopy(msg.content, idx)}
                      className="hover:text-primary dark:hover:text-amber-400 flex items-center gap-1 cursor-pointer transition-colors"
                      title="نسخ الإجابة"
                    >
                      {copiedIndex === idx ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-500" />
                          <span className="text-emerald-500 font-bold">تم النسخ</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>نسخ</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>

              {msg.role === 'user' && (
                <div className="w-8 h-8 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center flex-shrink-0 mt-1 shadow-sm font-bold text-xs">
                  <User className="w-4 h-4" />
                </div>
              )}
            </div>
          ))}

          {pendingDraft && (
            <div
              data-testid="copilot-invoice-preview"
              className="bg-white dark:bg-slate-900 border-2 border-amber-500/70 rounded-2xl p-4 shadow-md space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-amber-500" />
                  <span className="font-black text-xs sm:text-sm text-slate-900 dark:text-white">
                    معاينة مسودة الفاتورة للمراجعة
                  </span>
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 text-[10px] font-black">
                  لم يتم الحفظ في قاعدة البيانات بعد
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 mb-1">اسم العميل</label>
                  <input
                    type="text"
                    value={pendingDraft.customerName}
                    onChange={e =>
                      setPendingDraft(prev => prev ? { ...prev, customerName: e.target.value } : null)
                    }
                    className="w-full px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-bold text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 mb-1">طريقة الدفع</label>
                  <select
                    value={pendingDraft.paymentMethod}
                    onChange={e =>
                      setPendingDraft(prev => prev ? { ...prev, paymentMethod: e.target.value as any } : null)
                    }
                    className="w-full px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-bold text-slate-900 dark:text-white"
                  >
                    <option value="Cash">نقداً (Cash)</option>
                    <option value="BenefitPay">بنفت بي (BenefitPay)</option>
                    <option value="Card">بطاقة بنكية (Card)</option>
                  </select>
                </div>
              </div>

              {pendingDraft.items.length > 0 ? (
                <div className="space-y-1.5">
                  {pendingDraft.items.map((item, idx) => (
                    <div
                      key={`${item.productId}-${idx}`}
                      className="flex items-center justify-between gap-2 p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700 text-xs"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="font-bold text-slate-900 dark:text-white truncate">{item.name}</div>
                        <div className="text-[10px] text-slate-500 font-mono">
                          {item.price.toFixed(3)} د.ب × {item.quantity} = {(item.price * item.quantity).toFixed(3)} د.ب
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleDraftQtyChange(idx, -1)}
                          className="p-1 rounded-lg bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 hover:bg-slate-100 cursor-pointer"
                          title="إنقاص الكمية"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="font-mono font-black w-5 text-center">{item.quantity}</span>
                        <button
                          type="button"
                          onClick={() => handleDraftQtyChange(idx, 1)}
                          className="p-1 rounded-lg bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 hover:bg-slate-100 cursor-pointer"
                          title="زيادة الكمية"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDraftQtyChange(idx, -item.quantity)}
                          className="p-1 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                          title="حذف الصنف"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 text-[11px] text-slate-500 space-y-2">
                  <div>أضف أصنافاً للمسودة سريعاً أو اكتب طلبك بالأسفل:</div>
                  <div className="flex flex-wrap gap-1.5">
                    {products.filter(p => p.status !== 'Inactive').slice(0, 4).map(prod => (
                      <button
                        key={prod.id}
                        type="button"
                        onClick={() =>
                          setPendingDraft(prev => {
                            if (!prev) return null;
                            return recomputeCopilotDraftTotals({
                              ...prev,
                              items: [
                                ...prev.items,
                                {
                                  productId: prod.id,
                                  name: prod.name,
                                  sku: prod.sku || prod.id,
                                  price: Number(prod.salePrice || 0),
                                  quantity: 1,
                                  imageUrl: prod.imageUrl,
                                  stock: Number(prod.stock || 0)
                                }
                              ]
                            });
                          })
                        }
                        className="px-2 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[10px] font-bold hover:border-amber-500 cursor-pointer"
                      >
                        + {prod.name.slice(0, 26)} ({Number(prod.salePrice || 0).toFixed(2)} د.ب)
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="text-xs font-black text-slate-900 dark:text-white">
                  الإجمالي النهائي:{' '}
                  <span className="font-mono text-amber-600 dark:text-amber-400">
                    {pendingDraft.total.toFixed(3)} د.ب
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCancelDraft}
                    disabled={savingDraft}
                    className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-rose-50 hover:text-rose-700 text-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer transition"
                  >
                    إلغاء
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApproveDraft()}
                    disabled={savingDraft || pendingDraft.items.length === 0}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-black flex items-center gap-1.5 shadow-sm cursor-pointer transition"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{savingDraft ? 'جاري الحفظ...' : 'اعتمد الفاتورة'}</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {loading && (
            <div className="flex gap-3 justify-start">
              <div className="w-8 h-8 rounded-xl bg-primary text-white flex items-center justify-center flex-shrink-0 mt-1 shadow-sm">
                <Bot className="w-4 h-4 text-amber-400" />
              </div>
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl rounded-bl-none p-3.5 flex items-center gap-2 shadow-sm text-xs text-slate-500">
                <RefreshCw className="w-4 h-4 text-amber-500 animate-spin" />
                <span>جاري استخراج وتحليل بيانات المعرض بواسطة الذكاء الاصطناعي...</span>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Quick Suggestion Chips */}
        <div className="px-4 py-2 bg-white dark:bg-slate-900 border-t border-slate-100 dark:border-slate-800/80 flex items-center gap-2 overflow-x-auto scrollbar-none flex-shrink-0">
          <span className="text-[10px] font-bold text-slate-400 flex items-center gap-1 shrink-0">
            <Zap className="w-3 h-3 text-amber-500" />
            استفسار سريع:
          </span>
          {quickPrompts.map((qp, i) => (
            <button
              key={i}
              type="button"
              onClick={() => handleSend(qp.query)}
              className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-amber-50 dark:hover:bg-slate-700/80 hover:text-amber-600 dark:hover:text-amber-400 text-slate-700 dark:text-slate-300 text-[11px] font-bold whitespace-nowrap transition cursor-pointer border border-slate-200/60 dark:border-slate-700/60 shadow-2xs"
            >
              {qp.label}
            </button>
          ))}
        </div>

        {/* Input Bar */}
        <div className="p-3 sm:p-4 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex-shrink-0 space-y-2">
          {replyVoiceError && (
            <div className="p-2 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 text-[11px] text-amber-800 dark:text-amber-300 flex items-center gap-2">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span className="flex-1">{replyVoiceError}</span>
              <button type="button" onClick={() => setReplyVoiceError(null)} aria-label="إغلاق"><X className="w-3.5 h-3.5" /></button>
            </div>
          )}
          {voiceError && (
            <div className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 text-[11px] text-rose-700 dark:text-rose-300 flex items-center gap-2">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{voiceError}</span>
            </div>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="flex items-center gap-2"
          >
            <button
              type="button"
              onClick={() => {
                clearVoiceError();
                toggleRecording();
              }}
              disabled={loading || isTranscribing}
              title={isRecording ? 'إيقاف والإرسال صوتياً' : 'اسأل بالصوت (مباشر ومجاني)'}
              className={`p-2.5 px-3 rounded-xl font-bold text-xs flex items-center gap-1.5 transition cursor-pointer shrink-0 ${
                isRecording
                  ? 'bg-rose-500 text-white animate-pulse shadow-md shadow-rose-500/30'
                  : isTranscribing
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200'
              }`}
            >
              {isRecording ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4 text-amber-500" />}
              <span className="hidden sm:inline">
                {isRecording ? 'إيقاف...' : isTranscribing ? 'تفريغ...' : 'صوت'}
              </span>
            </button>
            <input
              type="text"
              value={inputQuery}
              onChange={(e) => setInputQuery(e.target.value)}
              placeholder="اسأل صوتياً أو كتابياً حول مبيعات النظام، المنتجات، النواقص، أو العملاء..."
              className="flex-1 py-2.5 px-4 bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500/30"
              disabled={loading}
            />
            <button
              type="submit"
              disabled={!inputQuery.trim() || loading}
              className="p-2.5 px-4 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-slate-950 font-bold transition-all shadow-md shadow-amber-500/20 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center cursor-pointer"
            >
              <Send className="w-4 h-4 rtl:-scale-x-100" />
            </button>
          </form>
        </div>

      </div>
      <AiToolsModal isOpen={toolsOpen} onClose={() => setToolsOpen(false)} />
    </div>
  );
};
