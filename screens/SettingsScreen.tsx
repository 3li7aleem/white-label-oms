

import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useTranslation } from '../contexts/LanguageContext';
import { useSettings } from '../contexts/SettingsContext';
import { useAppContext } from '../contexts/AppContext';
import { ProductService } from '../src/dataService';
import InvoiceTemplate from '../components/settings/InvoiceTemplate';
import DeliveryNoteTemplate from '../components/settings/DeliveryNoteTemplate';
import { Product } from '../types';
import BarcodePrintPreviewModal from '../components/settings/BarcodePrintPreviewModal';
import { compressAndResizeImage } from '../src/utils/imageUtils';
import LocalDataPanel from '../components/settings/LocalDataPanel';
import VoiceAudioSettingsTab from '../components/settings/VoiceAudioSettingsTab';
import StoreManagementPanel from '../components/settings/StoreManagementPanel';
import StoreVisitorStatsPanel from '../components/settings/StoreVisitorStatsPanel';
import { APP_VERSION, DEVELOPER_INFO, isNewerVersion } from '../lib/appVersion';
import QRCode from 'qrcode';
import NewAndroidAppCard from '../components/settings/NewAndroidAppCard';
import PushNotificationsCard from '../components/settings/PushNotificationsCard';
import { 
  Smartphone, 
  Download, 
  RefreshCw, 
  Monitor, 
  HardDrive, 
  CheckCircle2, 
  Sparkles, 
  ExternalLink, 
  QrCode, 
  Folder, 
  ShieldCheck,
  Check,
  Copy,
  FileText,
  Store,
  Layers,
  Volume2,
  MessageSquareQuote,
  Send,
  Bot,
  Zap,
  Radio,
  Eye,
  EyeOff,
  AlertCircle,
  MessageCircle,
  Truck,
  Settings as SettingsIcon,
  Plus,
  Minus,
  Trash2,
  Printer
} from 'lucide-react';
import { sendWhatsAppMessage } from '../lib/whatsappService';
import { getStoredAiConfig, saveStoredAiConfig, callGeminiApi, AiConfig } from '../lib/aiService';

type PrintListItem = {
    product: Product;
    quantity: number;
};

const SettingsScreen: React.FC = () => {
  const { t } = useTranslation();
  const { 
      settings, updateLogoUrl, updateHeroImageUrl, updateFooterText, updateAccentColor, updateInvoiceSettings,
      updateDeliveryNoteNotice, updateDeliveryNoteContact, updateDeliveryNoteThankYou,
      voiceGreetingEnabled,
      whatsAppSettings, updateWhatsAppSettings
  } = useSettings();
  const { orders, deliveries, drivers, products, customers, expenses, suppliers, users, purchaseOrders, notifications, requests } = useAppContext();
  const { language } = useTranslation();
  const isAr = language === 'ar';
  const [activeTab, setActiveTab] = useState<'store_management' | 'invoice' | 'delivery' | 'barcode_printing' | 'data_management' | 'app_download' | 'voice_audio' | 'whatsapp_mcp' | 'gemini_ai'>('store_management');
  const [isDeletingData, setIsDeletingData] = useState(false);

  // Gemini AI Engine States
  const [aiConfig, setAiConfig] = useState<AiConfig>(() => getStoredAiConfig());
  const [showAiApiKey, setShowAiApiKey] = useState(false);
  const [isTestingAi, setIsTestingAi] = useState(false);
  const [aiTestResult, setAiTestResult] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [aiSavedSuccess, setAiSavedSuccess] = useState(false);

  const handleSaveAiConfig = (updatedPartial?: Partial<AiConfig>) => {
    const updated = saveStoredAiConfig(updatedPartial ? { ...aiConfig, ...updatedPartial } : aiConfig);
    setAiConfig(updated);
    setAiSavedSuccess(true);
    setTimeout(() => setAiSavedSuccess(false), 3000);
  };

  const handleTestAiConnection = async () => {
    setIsTestingAi(true);
    setAiTestResult(null);
    try {
      if (aiConfig.provider !== 'nvidia' && !aiConfig.apiKey && !localStorage.getItem('settings:gemini_api_key')) {
        throw new Error(isAr ? 'يرجى إدخال مفتاح Gemini API أولاً وحفظه.' : 'Please enter and save a Gemini API key first.');
      }
      const reply = await callGeminiApi(
        'أنت مساعد الذكاء الاصطناعي لمتجرنا في البحرين. رد بجملة ترحيبية واحدة فقط تؤكد اتصالك الناجح بالنظام.',
        { model: aiConfig.model }
      );
      setAiTestResult({
        type: 'success',
        text: reply || (isAr ? 'تم الاتصال بنجاح بـ Google Gemini API!' : 'Successfully connected to Google Gemini API!')
      });
    } catch (err: any) {
      setAiTestResult({
        type: 'error',
        text: err?.message || (isAr ? 'فشل الاتصال بـ Gemini API. تحقق من صلاحية المفتاح والاتصال بالإنترنت.' : 'Failed to connect to Gemini API.')
      });
    } finally {
      setIsTestingAi(false);
    }
  };

  // WhatsApp & MCP States
  const [testPhone, setTestPhone] = useState('[رقم الهاتف]');
  const [testMessage, setTestMessage] = useState('مرحباً بكم من متجرنا! هذه رسالة فحص تجريبية للربط الذكي.');
  const [isSendingTest, setIsSendingTest] = useState(false);
  const [testStatus, setTestStatus] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);
  const [showApiToken, setShowApiToken] = useState(false);
  const [copiedMcpConfig, setCopiedMcpConfig] = useState(false);

  const handleSendTestMessage = async () => {
    if (!testPhone.trim()) {
      setTestStatus({ type: 'error', text: isAr ? 'يرجى إدخال رقم الهاتف أولاً' : 'Please enter a phone number' });
      return;
    }
    setIsSendingTest(true);
    setTestStatus(null);
    try {
      const res = await sendWhatsAppMessage({
        phone: testPhone,
        message: testMessage,
        config: whatsAppSettings,
        fallbackToWaMe: true
      });
      if (res.success) {
        if (res.method === 'api') {
          setTestStatus({ type: 'success', text: isAr ? 'تم إرسال الرسالة بنجاح عبر API المزود السحابي! 🚀' : 'Message sent successfully via Cloud API!' });
        } else {
          setTestStatus({ type: 'info', text: isAr ? 'تم إنشاء وفتح رابط WhatsApp المباشر بنجاح! ✅' : 'WhatsApp direct link generated and opened!' });
        }
      } else {
        setTestStatus({ type: 'error', text: res.error || (isAr ? 'فشل الإرسال عبر API' : 'Failed to send via API') });
      }
    } catch (e: any) {
      setTestStatus({ type: 'error', text: e.message || 'Error occurred' });
    } finally {
      setIsSendingTest(false);
    }
  };

  // Download & Update States
  const isLocalHttpServer =
    typeof window !== 'undefined' &&
    !window.omsDesktop &&
    (window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1' ||
      /^(10\.|172\.(1[6-9]|2\d|3[01])\.|192\.168\.)/.test(window.location.hostname)) &&
    window.location.protocol.startsWith('http');

  const apkDownloadUrl =
    isLocalHttpServer && typeof window !== 'undefined'
      ? `${window.location.origin}/download/business-oms.apk`
      : 'https://github.com/3li7aleem/white-label-oms/releases';

  const [apkQrUrl, setApkQrUrl] = useState('');
  const [isCheckingUpdate, setIsCheckingUpdate] = useState(false);
  const [updateMessage, setUpdateMessage] = useState('');
  const [updateSuccess, setUpdateSuccess] = useState(false);
  const [desktopUpdateStatus, setDesktopUpdateStatus] = useState('idle');
  const [copiedApkLink, setCopiedApkLink] = useState(false);

  useEffect(() => {
    QRCode.toDataURL(apkDownloadUrl, {
      width: 220,
      margin: 1.5,
      color: { dark: '#0f172a', light: '#ffffff' }
    }).then(setApkQrUrl).catch(() => {});
  }, [apkDownloadUrl]);

  useEffect(() => {
    if (!window.omsDesktop?.onUpdateStatus) return;
    return window.omsDesktop.onUpdateStatus(status => {
      setDesktopUpdateStatus(status.state);
      setIsCheckingUpdate(status.state === 'checking' || status.state === 'downloading');
      setUpdateSuccess(status.state !== 'error');
      if (status.state === 'checking') setUpdateMessage(isAr ? 'جارٍ التحقق من تحديث سطح المكتب…' : 'Checking for a desktop update…');
      if (status.state === 'available') setUpdateMessage(isAr ? `يتوفر تحديث سطح المكتب v${status.version}.` : `Desktop update v${status.version} is available.`);
      if (status.state === 'downloading') setUpdateMessage(isAr ? `جارٍ تنزيل التحديث… ${status.percent || 0}%` : `Downloading update… ${status.percent || 0}%`);
      if (status.state === 'downloaded') setUpdateMessage(isAr ? `اكتمل تنزيل الإصدار v${status.version}. ثبّته لإعادة تشغيل البرنامج.` : `Version v${status.version} is ready. Install it to restart the app.`);
      if (status.state === 'not-available') setUpdateMessage(isAr ? `أنت تستخدم أحدث إصدار (${status.version || APP_VERSION}).` : `You are on the latest version (${status.version || APP_VERSION}).`);
      if (status.state === 'error') setUpdateMessage(isAr ? `تعذر التحقق من التحديث: ${status.error || 'خطأ غير معروف'}` : `Could not check for updates: ${status.error || 'Unknown error'}`);
    });
  }, [isAr]);

  const handleDesktopUpdateAction = async () => {
    if (desktopUpdateStatus === 'available') {
      await window.omsDesktop?.downloadUpdate();
      return;
    }
    if (desktopUpdateStatus === 'downloaded') {
      await window.omsDesktop?.installUpdate();
      return;
    }
    await handleCheckUpdate();
  };

  const handleCheckUpdate = async () => {
    setIsCheckingUpdate(true);
    setUpdateMessage('');
    try {
      if (window.omsDesktop) {
        const result = await window.omsDesktop.checkForUpdates();
        if (!result.ok) throw new Error(result.error || (isAr ? 'تعذر بدء فحص التحديث.' : 'Could not start update check.'));
        return;
      }
      const res = await fetch('/version.json', { cache: 'no-store' });
      const data = await res.json();
      const remoteVersion = data.latestVersion || data.version || APP_VERSION;
      const runningVersion = APP_VERSION;
      const hasUpdate = isNewerVersion(remoteVersion, runningVersion);
      setUpdateSuccess(true);
      setUpdateMessage(
        hasUpdate
          ? (isAr
              ? `يتوفر إصدار جديد (v${remoteVersion}) بينما الإصدار المثبت هو (v${runningVersion}).`
              : `A new update (v${remoteVersion}) is available (installed: v${runningVersion}).`)
          : (isAr
              ? `النظام يعمل حالياً بأحدث إصدار رسمي مستقر (v${runningVersion}). كافة ملفات البرنامج وقاعدة البيانات محدثة بالكامل.`
              : `System is running the latest stable release (v${runningVersion}). All app packages and local databases are fully up to date.`)
      );
    } catch (error: any) {
      setUpdateSuccess(false);
      setUpdateMessage(error?.message || (isAr ? 'تعذر الاتصال بخدمة التحديث.' : 'Could not connect to the update service.'));
    } finally {
      setIsCheckingUpdate(false);
    }
  };

  // State for barcode printing
  const [printList, setPrintList] = useState<PrintListItem[]>([]);
  const [selectedProductId, setSelectedProductId] = useState<string>('');
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);

  // Sample data for previews
  const sampleProduct = products[0];
  const sampleOrder = orders[0] || {
    id: 'sample-1',
    orderNumber: 'INV-2024-PREVIEW',
    date: new Date().toISOString(),
    customerId: 'c1',
    items: [{ productId: sampleProduct?.id || 'p-g414', quantity: 2, price: sampleProduct?.salePrice || 53.00 }],
    subtotal: 106,
    discount: 10,
    total: 95.40,
    paymentMethod: 'Card',
    employeeId: 'e1',
    status: 'Completed'
  };
  const sampleDelivery = deliveries[0] || {
      id: 'sample-d-1',
      orderId: sampleOrder.id,
      customerId: sampleOrder.customerId,
      address: '123 Preview St, Manama',
      status: 'Pending',
      driverId: (drivers[0] || {id: 'drv1'}).id
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      try {
        const compressed = await compressAndResizeImage(file, {
          maxWidth: 400,
          maxHeight: 400,
          quality: 0.85,
          maxBytes: 80 * 1024
        });
        updateLogoUrl(compressed);
      } catch (err) {
        console.error("Failed to compress logo:", err);
      }
    }
  };

  const handleHeroImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      try {
        const compressed = await compressAndResizeImage(file, {
          maxWidth: 1200,
          maxHeight: 800,
          quality: 0.8,
          maxBytes: 200 * 1024
        });
        updateHeroImageUrl(compressed);
      } catch (err) {
        console.error("Failed to compress hero image:", err);
      }
    }
  };

  const handleAddProductToPrintList = () => {
    if (!selectedProductId || printList.some(item => item.product.id === selectedProductId)) return;
    const product = products.find(p => p.id === selectedProductId);
    if (product) {
      setPrintList(prev => [...prev, { product, quantity: 1 }]);
      setSelectedProductId('');
    }
  };

  const handleUpdatePrintQuantity = (productId: string, quantity: number) => {
    setPrintList(prev => prev.map(item => 
      item.product.id === productId ? { ...item, quantity: Math.max(0, quantity) } : item
    ));
  };

  const handleRemoveFromPrintList = (productId: string) => {
    setPrintList(prev => prev.filter(item => item.product.id !== productId));
  };

  const availableProductsForDropdown = useMemo(() => {
    const printListIds = new Set(printList.map(item => item.product.id));
    return products.filter(p => !printListIds.has(p.id));
  }, [products, printList]);
  
  const handleBackup = () => {
      const backupData = {
          products, orders, customers, expenses, suppliers, drivers, deliveries, users, purchaseOrders, notifications, requests
      };
      const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(backupData, null, 2));
      const downloadAnchorNode = document.createElement('a');
      downloadAnchorNode.setAttribute("href", dataStr);
      downloadAnchorNode.setAttribute("download", "database_backup_" + new Date().toISOString() + ".json");
      document.body.appendChild(downloadAnchorNode);
      downloadAnchorNode.click();
      downloadAnchorNode.remove();
  };

  const [isImportingData, setIsImportingData] = useState(false);
  const importDatabaseInputRef = useRef<HTMLInputElement>(null);

  const handleImportDatabase = (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = async (event) => {
          try {
              setIsImportingData(true);
              alert('Importing feature is being reconfigured for Firebase. Please manage your objects through the Firebase Console.');
          } catch (error) {
              console.error('Import error:', error);
          } finally {
              setIsImportingData(false);
              if (importDatabaseInputRef.current) {
                  importDatabaseInputRef.current.value = '';
              }
          }
      };
      reader.readAsText(file);
  };

  const handleClearDatabase = async () => {
      if (window.confirm(t('settings.delete_all_data_confirm'))) {
          setIsDeletingData(true);
          try {
              alert('Database clearing is being reconfigured for Firebase. Please manage your collections through the Firebase Console.');
          } catch (e) {
              console.error(e);
          } finally {
              setIsDeletingData(false);
          }
      }
  };

  const totalPrintLabels = useMemo(
    () => printList.reduce((sum, item) => sum + (item.quantity || 0), 0),
    [printList]
  );

  const navigationTabs: Array<{
    id: typeof activeTab;
    title: string;
    subtitle: string;
    icon: React.ReactElement;
    activeAccent: string;
    iconBg: string;
  }> = [
    {
      id: 'store_management',
      title: isAr ? 'إدارة المتجر الإلكتروني' : 'Online Store Management',
      subtitle: isAr ? 'المتجر، التوصيل، SEO والنشر' : 'Storefront, Zones, SEO & Publish',
      icon: <Store className="w-5 h-5" />,
      activeAccent: 'border-amber-500 bg-amber-500/15 ring-2 ring-amber-500/25',
      iconBg: 'bg-amber-500/20 text-amber-600 dark:text-amber-400'
    },
    {
      id: 'invoice',
      title: t('settings.invoice_customization'),
      subtitle: isAr ? 'بيانات المعرض، QR والضمان' : 'Showroom, QR & Warranty',
      icon: <FileText className="w-5 h-5" />,
      activeAccent: 'border-amber-500 bg-amber-500/10 ring-2 ring-amber-500/20',
      iconBg: 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
    },
    {
      id: 'delivery',
      title: t('settings.delivery_note_customization'),
      subtitle: isAr ? 'التنبيهات، التواصل والتذييل' : 'Notices, Contact & Footer',
      icon: <Truck className="w-5 h-5" />,
      activeAccent: 'border-sky-500 bg-sky-500/10 ring-2 ring-sky-500/20',
      iconBg: 'bg-sky-500/15 text-sky-600 dark:text-sky-400'
    },
    {
      id: 'barcode_printing',
      title: t('settings.qr_code_printing'),
      subtitle: isAr ? 'ملصقات المنتجات والأسعار' : 'Product Labels & QR Tags',
      icon: <QrCode className="w-5 h-5" />,
      activeAccent: 'border-teal-500 bg-teal-500/10 ring-2 ring-teal-500/20',
      iconBg: 'bg-teal-500/15 text-teal-600 dark:text-teal-400'
    },
    {
      id: 'whatsapp_mcp',
      title: isAr ? 'الواتساب و MCP' : 'WhatsApp & MCP',
      subtitle: `${isAr ? 'البوابة:' : 'Gateway:'} ${whatsAppSettings.provider.toUpperCase()}`,
      icon: <MessageSquareQuote className="w-5 h-5" />,
      activeAccent: 'border-emerald-500 bg-emerald-500/10 ring-2 ring-emerald-500/20',
      iconBg: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
    },
    {
      id: 'gemini_ai',
      title: isAr ? 'محرك الذكاء الاصطناعي' : 'Gemini AI Engine',
      subtitle: isAr ? 'مساعد المبيعات والـ OCR' : 'Google Gemini Integration',
      icon: <Sparkles className="w-5 h-5" />,
      activeAccent: 'border-purple-500 bg-purple-500/10 ring-2 ring-purple-500/20',
      iconBg: 'bg-purple-500/15 text-purple-600 dark:text-purple-400'
    },
    {
      id: 'voice_audio',
      title: isAr ? 'الصوتيات والترحيب' : 'Voice & Audio',
      subtitle: voiceGreetingEnabled ? (isAr ? 'مفعّل • تخصيص النغمة' : 'Active • Custom Sound') : (isAr ? 'متوقف حالياً' : 'Currently Muted'),
      icon: <Volume2 className="w-5 h-5" />,
      activeAccent: 'border-emerald-500 bg-emerald-500/10 ring-2 ring-emerald-500/20',
      iconBg: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
    },
    {
      id: 'app_download',
      title: isAr ? 'التطبيقات والتحديثات' : 'Apps & Updates',
      subtitle: `EXE · APK · v${APP_VERSION}`,
      icon: <Download className="w-5 h-5" />,
      activeAccent: 'border-indigo-500 bg-indigo-500/10 ring-2 ring-indigo-500/20',
      iconBg: 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400'
    },
    {
      id: 'data_management',
      title: t('settings.data_management'),
      subtitle: typeof window !== 'undefined' && window.omsDesktop ? 'SQLite · Drive · Sync' : (isAr ? 'النسخ الاحتياطي السحابي' : 'JSON Backup & Storage'),
      icon: <HardDrive className="w-5 h-5" />,
      activeAccent: 'border-slate-500 bg-slate-500/10 ring-2 ring-slate-500/20',
      iconBg: 'bg-slate-500/15 text-slate-600 dark:text-slate-300'
    }
  ];

  return (
    <div className="space-y-6 pb-10">
      {/* Coordinated Settings Page Header */}
      <div className="bg-card dark:bg-dark-card rounded-2xl border border-border dark:border-dark-border p-5 sm:p-6 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="p-3 rounded-2xl bg-primary/10 text-primary border border-primary/20 shrink-0">
            <SettingsIcon className="w-7 h-7" />
          </div>
          <div>
            <h3 className="text-2xl font-black text-text-primary dark:text-dark-text-primary tracking-tight">
              {t('settings.title')}
            </h3>
            <p className="text-xs sm:text-sm text-text-secondary dark:text-dark-text-secondary mt-0.5">
              {isAr
                ? 'مركز التحكم الموحد للفواتير، التوصيل، طباعة الباركود، الواتساب، الذكاء الاصطناعي، والصوتيات'
                : 'Unified configuration hub for invoices, delivery notes, QR labels, WhatsApp, Gemini AI, and audio'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-xl bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>{isAr ? 'حفظ تلقائي فوري' : 'Auto-Saved Live'}</span>
          </span>
          {typeof window !== 'undefined' && window.omsDesktop && (
            <button
              type="button"
              onClick={() => setActiveTab('data_management')}
              className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-xl bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950 hover:opacity-90 transition cursor-pointer"
            >
              <HardDrive className="w-3.5 h-3.5" />
              <span>{isAr ? 'قاعدة البيانات والنسخ الاحتياطي' : 'Local SQLite & Sync'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Categorized 4x2 Responsive Navigation Card Grid (Zero Overflow & Full Readability) */}
      <div
        className="grid grid-cols-2 md:grid-cols-4 gap-2.5 sm:gap-3"
        role="tablist"
        aria-label="Settings Sections"
      >
        {navigationTabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id)}
              className={`group text-start p-3 sm:p-3.5 rounded-2xl border-2 transition-all duration-150 flex items-center gap-2.5 cursor-pointer ${
                isActive
                  ? `${tab.activeAccent} shadow-sm`
                  : 'border-border dark:border-dark-border bg-card dark:bg-dark-card hover:border-slate-300 dark:hover:border-slate-700 hover:shadow-xs'
              }`}
            >
              <div className={`p-2 rounded-xl shrink-0 transition-transform group-hover:scale-105 ${tab.iconBg}`}>
                {tab.icon}
              </div>
              <div className="min-w-0 flex-1">
                <div className={`text-xs leading-snug ${isActive ? 'font-black text-text-primary dark:text-white' : 'font-bold text-text-primary dark:text-dark-text-primary'}`}>
                  {tab.title}
                </div>
                <div className="text-[11px] text-text-secondary dark:text-dark-text-secondary truncate mt-0.5">
                  {tab.subtitle}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {activeTab === 'store_management' && (
        <>
          <StoreVisitorStatsPanel />
          <StoreManagementPanel />
        </>
      )}

      {activeTab === 'invoice' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            {/* Options Panel (7 columns on XL) */}
            <div className="xl:col-span-7 space-y-6">
                <div className="flex items-center justify-between">
                  <h4 className="text-xl font-bold text-text-primary dark:text-dark-text-primary flex items-center gap-2">
                    <FileText className="w-5 h-5 text-amber-500" />
                    <span>{isAr ? 'تخصيص الفاتورة الرسمية' : 'Invoice Customization'}</span>
                  </h4>
                  <span className="text-xs font-semibold px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                    {isAr ? 'تحديث تلقائي فوري' : 'Live Auto-Saved'}
                  </span>
                </div>

                {/* Card 1: بيانات المؤسسة والترخيص */}
                <div className="bg-card dark:bg-dark-card shadow-sm hover:shadow-md transition rounded-2xl p-6 border border-border dark:border-dark-border space-y-4">
                  <div className="flex items-center gap-2.5 pb-3 border-b border-border dark:border-dark-border">
                    <Store className="w-4 h-4 text-primary" />
                    <h5 className="font-bold text-sm text-text-primary dark:text-dark-text-primary">
                      {isAr ? 'بيانات المؤسسة والترخيص التجاري' : 'Showroom & Commercial Information'}
                    </h5>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-text-secondary dark:text-dark-text-secondary mb-1.5">
                        {isAr ? 'اسم المؤسسة (بالعربية)' : 'Company Name (Arabic)'}
                      </label>
                      <input 
                        type="text" 
                        value={settings.invoiceSettings?.companyNameAr ?? 'متجرنا'} 
                        onChange={e => updateInvoiceSettings({ companyNameAr: e.target.value })}
                        className="bg-background border border-border text-text-primary text-xs rounded-xl focus:ring-primary focus:border-primary block w-full p-2.5 dark:bg-dark-background dark:border-dark-border dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-text-secondary dark:text-dark-text-secondary mb-1.5">
                        {isAr ? 'اسم المؤسسة (بالإنجليزية)' : 'Company Name (English)'}
                      </label>
                      <input 
                        type="text" 
                        value={settings.invoiceSettings?.companyNameEn ?? 'Your Company'} 
                        onChange={e => updateInvoiceSettings({ companyNameEn: e.target.value })}
                        className="bg-background border border-border text-text-primary text-xs rounded-xl focus:ring-primary focus:border-primary block w-full p-2.5 dark:bg-dark-background dark:border-dark-border dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-text-secondary dark:text-dark-text-secondary mb-1.5">
                        {isAr ? 'رقم السجل التجاري (CR)' : 'Commercial Registration (CR)'}
                      </label>
                      <input 
                        type="text" 
                        value={settings.invoiceSettings?.crNumber ?? ''} 
                        onChange={e => updateInvoiceSettings({ crNumber: e.target.value })}
                        className="bg-background border border-border text-text-primary text-xs rounded-xl focus:ring-primary focus:border-primary block w-full p-2.5 dark:bg-dark-background dark:border-dark-border dark:text-white font-mono"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-text-secondary dark:text-dark-text-secondary mb-1.5">
                        {isAr ? 'أرقام الهاتف والتواصل' : 'Contact Phones'}
                      </label>
                      <input 
                        type="text" 
                        value={settings.invoiceSettings?.phone ?? ''} 
                        onChange={e => updateInvoiceSettings({ phone: e.target.value })}
                        className="bg-background border border-border text-text-primary text-xs rounded-xl focus:ring-primary focus:border-primary block w-full p-2.5 dark:bg-dark-background dark:border-dark-border dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-text-secondary dark:text-dark-text-secondary mb-1.5">
                        {isAr ? 'عنوان المعرض والفرع' : 'Showroom Address'}
                      </label>
                      <input 
                        type="text" 
                        value={settings.invoiceSettings?.address ?? 'سوق واقف - مدينة حمد - مملكة البحرين'} 
                        onChange={e => updateInvoiceSettings({ address: e.target.value })}
                        className="bg-background border border-border text-text-primary text-xs rounded-xl focus:ring-primary focus:border-primary block w-full p-2.5 dark:bg-dark-background dark:border-dark-border dark:text-white"
                      />
                    </div>
                  </div>
                </div>

                {/* Card 2: رمز الاستجابة السريعة والفاتورة الرقمية الموثقة */}
                <div className="bg-card dark:bg-dark-card shadow-sm hover:shadow-md transition rounded-2xl p-6 border border-border dark:border-dark-border space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-border dark:border-dark-border">
                    <div className="flex items-center gap-2.5">
                      <QrCode className="w-4 h-4 text-amber-500" />
                      <h5 className="font-bold text-sm text-text-primary dark:text-dark-text-primary">
                        {isAr ? 'رمز الاستجابة السريعة والفاتورة الرقمية الموثقة (QR Code)' : 'Invoice QR Code & Digital Verification'}
                      </h5>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input 
                        type="checkbox" 
                        checked={settings.invoiceSettings?.showQrCode !== false} 
                        onChange={e => updateInvoiceSettings({ showQrCode: e.target.checked })} 
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-gray-200 peer-focus:outline-hidden rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-primary"></div>
                    </label>
                  </div>

                  <p className="text-xs text-text-secondary dark:text-dark-text-secondary leading-relaxed">
                    {isAr
                      ? 'عند مسح رمز الـ QR بكاميرا الهاتف أو التابلت من الفاتورة المطبوعة أو شاشة الكاشير، يتم فتح رابط الفاتورة الرقمية الرسمية المعتمدة لعرض كامل التفاصيل والأصناف وحالة السداد مباشرة.'
                      : 'When the QR code is scanned via smartphone camera, it opens the official verified digital invoice with full line items, amounts, and VAT verification seal.'}
                  </p>

                  <div>
                    <label className="block text-xs font-bold text-text-secondary dark:text-dark-text-secondary mb-1.5 flex items-center justify-between">
                      <span>{isAr ? 'رابط السيرفر / النطاق السحابي للفواتير (Public Server URL)' : 'Public Server / Cloud Tunnel URL'}</span>
                      <div className="flex items-center gap-2">
                        <button 
                          type="button" 
                          onClick={() => updateInvoiceSettings({ publicServerUrl: window.location.origin })}
                          className="text-[11px] text-amber-500 hover:underline font-bold"
                        >
                          {isAr ? 'السحابة الرسمية' : 'Cloud URL'}
                        </button>
                        <span className="text-slate-300">|</span>
                        <button 
                          type="button" 
                          onClick={() => updateInvoiceSettings({ publicServerUrl: 'http://localhost:3050' })}
                          className="text-[11px] text-sky-500 hover:underline font-bold"
                        >
                          {isAr ? 'الشبكة المحلية (Wi-Fi)' : 'Local LAN'}
                        </button>
                      </div>
                    </label>
                    <input 
                      type="url" 
                      value={settings.invoiceSettings?.publicServerUrl ?? ''} 
                      onChange={e => updateInvoiceSettings({ publicServerUrl: e.target.value })}
                      placeholder="https://your-store-domain.com"
                      className="bg-background border border-border text-text-primary text-xs rounded-xl focus:ring-primary focus:border-primary block w-full p-2.5 dark:bg-dark-background dark:border-dark-border dark:text-white font-mono"
                    />
                    <span className="text-[10px] text-text-secondary dark:text-dark-text-secondary mt-1 block">
                      {isAr 
                        ? 'مسار الفاتورة يولد تلقائياً: ' 
                        : 'Generated path: '} 
                      <code className="text-amber-500 font-mono">{`${(settings.invoiceSettings?.publicServerUrl && !settings.invoiceSettings.publicServerUrl.includes('trycloudflare.com')) ? settings.invoiceSettings.publicServerUrl : 'https://your-store-domain.com'}/?v={code}`}</code>
                    </span>
                  </div>
                </div>

                {/* Card 3: خيارات العرض والأعمدة */}
                <div className="bg-card dark:bg-dark-card shadow-sm hover:shadow-md transition rounded-2xl p-6 border border-border dark:border-dark-border space-y-4">
                  <div className="flex items-center gap-2.5 pb-3 border-b border-border dark:border-dark-border">
                    <Layers className="w-4 h-4 text-primary" />
                    <h5 className="font-bold text-sm text-text-primary dark:text-dark-text-primary">
                      {isAr ? 'أعمدة وخيارات العرض في الفاتورة' : 'Visible Columns & Sections'}
                    </h5>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="flex items-center space-x-3 rtl:space-x-reverse p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800/60 transition">
                      <input 
                        type="checkbox" 
                        checked={settings.invoiceSettings.showProductImage !== false} 
                        onChange={e => updateInvoiceSettings({ showProductImage: e.target.checked })} 
                        className="form-checkbox h-4 w-4 text-primary rounded"
                      />
                      <span className="text-xs font-semibold text-text-primary dark:text-dark-text-primary">
                        {isAr ? 'إظهار صورة المنتج في الفاتورة' : 'Show Product Images'}
                      </span>
                    </label>

                    <label className="flex items-center space-x-3 rtl:space-x-reverse p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800/60 transition">
                      <input 
                        type="checkbox" 
                        checked={settings.invoiceSettings.showWarranty} 
                        onChange={e => updateInvoiceSettings({ showWarranty: e.target.checked })} 
                        className="form-checkbox h-4 w-4 text-primary rounded"
                      />
                      <span className="text-xs font-semibold text-text-primary dark:text-dark-text-primary">
                        {isAr ? 'إظهار عمود الضمان للأجهزة' : 'Show Warranty Column'}
                      </span>
                    </label>

                    <label className="flex items-center space-x-3 rtl:space-x-reverse p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800/60 transition">
                      <input 
                        type="checkbox" 
                        checked={settings.invoiceSettings.showSalesperson} 
                        onChange={e => updateInvoiceSettings({ showSalesperson: e.target.checked })} 
                        className="form-checkbox h-4 w-4 text-primary rounded"
                      />
                      <span className="text-xs font-semibold text-text-primary dark:text-dark-text-primary">
                        {isAr ? 'إظهار اسم موظف المبيعات' : 'Show Salesperson Name'}
                      </span>
                    </label>

                    <label className="flex items-center space-x-3 rtl:space-x-reverse p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800/60 transition">
                      <input 
                        type="checkbox" 
                        checked={settings.invoiceSettings.showDiscount} 
                        onChange={e => updateInvoiceSettings({ showDiscount: e.target.checked })} 
                        className="form-checkbox h-4 w-4 text-primary rounded"
                      />
                      <span className="text-xs font-semibold text-text-primary dark:text-dark-text-primary">
                        {isAr ? 'إظهار تفاصيل الخصم' : 'Show Discount Row'}
                      </span>
                    </label>

                    <label className="flex items-center space-x-3 rtl:space-x-reverse p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800/60 transition">
                      <input 
                        type="checkbox" 
                        checked={settings.invoiceSettings.showStampSignature !== false} 
                        onChange={e => updateInvoiceSettings({ showStampSignature: e.target.checked })} 
                        className="form-checkbox h-4 w-4 text-primary rounded"
                      />
                      <span className="text-xs font-semibold text-text-primary dark:text-dark-text-primary">
                        {isAr ? 'إظهار قسم الختم والتوقيع المعتمد' : 'Show Stamp & Signature Area'}
                      </span>
                    </label>
                  </div>
                </div>

                {/* Card 4: الشعار والمظهر والملاحظات */}
                <div className="bg-card dark:bg-dark-card shadow-sm hover:shadow-md transition rounded-2xl p-6 border border-border dark:border-dark-border space-y-4">
                  <div className="flex items-center gap-2.5 pb-3 border-b border-border dark:border-dark-border">
                    <Sparkles className="w-4 h-4 text-amber-500" />
                    <h5 className="font-bold text-sm text-text-primary dark:text-dark-text-primary">
                      {isAr ? 'الشعار وألوان التمييز والملاحظات' : 'Branding, Color & Footer Notes'}
                    </h5>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-text-secondary dark:text-dark-text-secondary mb-1.5">
                        {t('settings.company_logo')}
                      </label>
                      <input 
                        type="file" 
                        accept="image/*" 
                        onChange={handleLogoUpload} 
                        className="block w-full text-xs text-text-secondary file:mr-3 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-primary/10 file:text-primary hover:file:bg-primary/20 dark:text-dark-text-secondary"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-text-secondary dark:text-dark-text-secondary mb-1.5">
                        {t('settings.accent_color')}
                      </label>
                      <div className="flex items-center gap-3">
                        <input 
                          type="color" 
                          value={settings.accentColor} 
                          onChange={e => updateAccentColor(e.target.value)} 
                          className="w-12 h-9 p-1 bg-background dark:bg-dark-background border border-border dark:border-dark-border rounded-xl cursor-pointer"
                        />
                        <span className="text-xs font-mono text-slate-500">{settings.accentColor}</span>
                      </div>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="footerText" className="block text-xs font-bold text-text-secondary dark:text-dark-text-secondary mb-1.5">
                      {isAr ? 'شروط الضمان والملاحظات أسفل الفاتورة' : 'Invoice Warranty & Footer Notes'}
                    </label>
                    <textarea 
                      id="footerText" 
                      rows={2} 
                      value={settings.invoiceSettings?.footerNote || settings.footerText} 
                      onChange={e => {
                        updateFooterText(e.target.value);
                        updateInvoiceSettings({ footerNote: e.target.value });
                      }} 
                      className="bg-background border border-border text-text-primary text-xs rounded-xl focus:ring-primary focus:border-primary block w-full p-2.5 dark:bg-dark-background dark:border-dark-border dark:text-white" 
                    />
                  </div>
                </div>
            </div>

            {/* Live Preview Panel (5 columns on XL, sticky) */}
            <div className="xl:col-span-5 sticky top-6">
                <div className="flex items-center justify-between mb-4">
                  <h4 className="text-base font-bold text-text-primary dark:text-dark-text-primary flex items-center gap-2">
                    <FileText className="w-4 h-4 text-primary" />
                    <span>{t('settings.live_preview')}</span>
                  </h4>
                  <span className="text-xs text-text-secondary dark:text-dark-text-secondary">
                    {isAr ? 'معاينة بالحجم القياسي A4' : 'A4 Format'}
                  </span>
                </div>
                <div className="bg-white dark:bg-slate-950 shadow-xl rounded-2xl p-3 border border-border dark:border-dark-border max-h-[85vh] overflow-y-auto overflow-x-hidden">
                    <div className="transform scale-[0.62] origin-top-left rtl:origin-top-right" style={{ width: '161.29%'}}>
                        <InvoiceTemplate order={sampleOrder} settings={settings} />
                    </div>
                </div>
            </div>
        </div>
      )}

      {activeTab === 'delivery' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            {/* Options Panel (6 cols on XL) */}
            <div className="xl:col-span-6 space-y-5">
                <div className="flex items-center justify-between">
                  <h4 className="text-xl font-bold text-text-primary dark:text-dark-text-primary flex items-center gap-2">
                    <Truck className="w-5 h-5 text-sky-500" />
                    <span>{t('settings.delivery_note_customization')}</span>
                  </h4>
                  <span className="text-xs font-semibold px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                    {isAr ? 'تحديث تلقائي فوري' : 'Live Auto-Saved'}
                  </span>
                </div>

                <div className="bg-card dark:bg-dark-card shadow-sm rounded-2xl p-5 sm:p-6 border border-border dark:border-dark-border space-y-5">
                    <div className="flex items-center gap-2.5 pb-3 border-b border-border dark:border-dark-border">
                      <FileText className="w-4 h-4 text-sky-500" />
                      <h5 className="font-bold text-sm text-text-primary dark:text-dark-text-primary">
                        {isAr ? 'نصوص وتنبيهات مذكرة التوصيل' : 'Delivery Note Notices & Footer'}
                      </h5>
                    </div>

                    <div>
                        <label htmlFor="deliveryNotice" className="block text-xs font-bold text-text-secondary dark:text-dark-text-secondary mb-1.5">{t('settings.notice_text')}</label>
                        <textarea
                          id="deliveryNotice"
                          rows={5}
                          value={settings.deliveryNoteNotice}
                          onChange={e => updateDeliveryNoteNotice(e.target.value)}
                          className="bg-background border border-border text-text-primary text-xs rounded-xl focus:ring-2 focus:ring-primary/40 focus:border-primary outline-none block w-full p-3 dark:bg-dark-background dark:border-dark-border dark:text-white leading-relaxed"
                        />
                    </div>
                    <div>
                        <label htmlFor="deliveryContact" className="block text-xs font-bold text-text-secondary dark:text-dark-text-secondary mb-1.5">{t('settings.contact_text')}</label>
                        <input
                          id="deliveryContact"
                          type="text"
                          value={settings.deliveryNoteContact}
                          onChange={e => updateDeliveryNoteContact(e.target.value)}
                          className="bg-background border border-border text-text-primary text-xs rounded-xl focus:ring-2 focus:ring-primary/40 focus:border-primary outline-none block w-full p-2.5 dark:bg-dark-background dark:border-dark-border dark:text-white"
                        />
                    </div>
                    <div>
                        <label htmlFor="deliveryThankYou" className="block text-xs font-bold text-text-secondary dark:text-dark-text-secondary mb-1.5">{t('settings.thank_you_message')}</label>
                        <input
                          id="deliveryThankYou"
                          type="text"
                          value={settings.deliveryNoteThankYou}
                          onChange={e => updateDeliveryNoteThankYou(e.target.value)}
                          className="bg-background border border-border text-text-primary text-xs rounded-xl focus:ring-2 focus:ring-primary/40 focus:border-primary outline-none block w-full p-2.5 dark:bg-dark-background dark:border-dark-border dark:text-white"
                        />
                    </div>
                    <p className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5 pt-2 border-t border-border dark:border-dark-border">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{t('settings.changes_saved')}</span>
                    </p>
                </div>
            </div>

            {/* Live Preview (6 cols on XL, sticky) */}
            <div className="xl:col-span-6 sticky top-6">
                <div className="flex items-center justify-between mb-4">
                  <h4 className="text-base font-bold text-text-primary dark:text-dark-text-primary flex items-center gap-2">
                    <Truck className="w-4 h-4 text-sky-500" />
                    <span>{t('settings.live_preview')}</span>
                  </h4>
                  <span className="text-xs text-text-secondary dark:text-dark-text-secondary">
                    {isAr ? 'مستند التسليم المطبوع' : 'Printable Delivery Note'}
                  </span>
                </div>
                <div className="bg-white dark:bg-slate-950 shadow-xl rounded-2xl p-3 border border-border dark:border-dark-border max-h-[82vh] overflow-y-auto overflow-x-hidden">
                    <div className="transform scale-[0.6] origin-top-left rtl:origin-top-right" style={{ width: '166.66%'}}>
                        <DeliveryNoteTemplate 
                            delivery={sampleDelivery} 
                            settings={settings} 
                            sampleOrder={sampleOrder}
                            sampleCustomer={{ id: 'c1', name: 'Preview Customer', phone: '12345678', joinDate: new Date().toISOString() }}
                        />
                    </div>
                </div>
            </div>
        </div>
      )}

      {activeTab === 'barcode_printing' && (
        <div className="space-y-6">
          {/* Unified Banner */}
          <div className="bg-gradient-to-r from-slate-900 via-teal-950 to-slate-900 rounded-2xl p-5 sm:p-6 border border-teal-500/30 shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-teal-500/20 text-teal-400 border border-teal-500/40 rounded-2xl shrink-0">
                <QrCode className="w-7 h-7" />
              </div>
              <div>
                <h4 className="text-lg sm:text-xl font-black text-white">
                  {t('settings.qr_code_printing')}
                </h4>
                <p className="text-xs text-slate-300 mt-1">
                  {isAr
                    ? 'اختر المنتجات وحدد عدد الملصقات المطلوبة لطباعة ملصقات QR والباركود الحرارية مباشرة'
                    : 'Select inventory items and label quantities for instant thermal QR & barcode label printing'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="px-3.5 py-1.5 rounded-xl bg-teal-500/20 text-teal-200 border border-teal-500/30 text-xs font-bold">
                {printList.length} {isAr ? 'أصناف' : 'Items'} • {totalPrintLabels} {isAr ? 'ملصق' : 'Labels'}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Queue Builder (7 cols) */}
            <div className="lg:col-span-7 bg-card dark:bg-dark-card rounded-2xl border border-border dark:border-dark-border p-5 sm:p-6 shadow-sm space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-end gap-3">
                <div className="flex-1">
                  <label className="block text-xs font-bold text-text-secondary dark:text-dark-text-secondary mb-1.5">
                    {t('settings.qr_code_options.select_product')}
                  </label>
                  <select
                    value={selectedProductId}
                    onChange={e => setSelectedProductId(e.target.value)}
                    className="bg-background border border-border text-text-primary text-xs font-medium rounded-xl focus:ring-2 focus:ring-teal-500/40 focus:border-teal-500 outline-none block w-full p-2.5 dark:bg-dark-background dark:border-dark-border dark:text-white"
                  >
                    <option value="">{isAr ? '-- اختر الصنف لإضافته للطباعة --' : '-- Select product to queue --'}</option>
                    {availableProductsForDropdown.map(p => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.sku || p.id})
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  onClick={handleAddProductToPrintList}
                  disabled={!selectedProductId}
                  className="px-5 py-2.5 bg-teal-600 hover:bg-teal-500 disabled:opacity-40 text-white text-xs font-bold rounded-xl transition flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>{t('settings.qr_code_options.add_to_list')}</span>
                </button>
              </div>

              <div className="pt-2 border-t border-border dark:border-dark-border space-y-3">
                <div className="flex items-center justify-between">
                  <h5 className="text-xs font-bold text-text-secondary dark:text-dark-text-secondary">
                    {isAr ? 'قائمة الملصقات المحددة' : 'Queued Print Items'}
                  </h5>
                  {printList.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setPrintList([])}
                      className="text-xs font-bold text-rose-500 hover:text-rose-600 flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{isAr ? 'تفريغ القائمة' : 'Clear List'}</span>
                    </button>
                  )}
                </div>

                {printList.length === 0 ? (
                  <div className="py-10 px-4 text-center rounded-2xl border-2 border-dashed border-border dark:border-dark-border bg-slate-50/50 dark:bg-slate-900/30">
                    <QrCode className="w-10 h-10 mx-auto text-slate-300 dark:text-slate-600 mb-2" />
                    <p className="text-xs font-bold text-text-secondary dark:text-dark-text-secondary">
                      {t('settings.qr_code_options.no_items')}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5 max-h-[380px] overflow-y-auto pe-1">
                    {printList.map(item => (
                      <div
                        key={item.product.id}
                        className="flex flex-wrap items-center justify-between gap-3 p-3.5 bg-slate-50 dark:bg-slate-800/40 border border-border dark:border-dark-border rounded-xl"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="font-bold text-xs text-text-primary dark:text-dark-text-primary truncate">
                            {item.product.name}
                          </div>
                          <div className="text-[11px] font-mono text-text-secondary dark:text-dark-text-secondary mt-0.5">
                            SKU: {item.product.sku || item.product.id}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <div className="flex items-center rounded-xl border border-border dark:border-dark-border bg-card dark:bg-dark-card overflow-hidden">
                            <button
                              type="button"
                              onClick={() => handleUpdatePrintQuantity(item.product.id, Math.max(1, item.quantity - 1))}
                              className="p-2 hover:bg-slate-100 dark:hover:bg-slate-700 text-text-secondary cursor-pointer"
                              aria-label="Decrease"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <input
                              type="number"
                              min="1"
                              value={item.quantity}
                              onChange={e => handleUpdatePrintQuantity(item.product.id, parseInt(e.target.value, 10) || 1)}
                              className="w-14 py-1 text-center text-xs font-bold bg-transparent text-text-primary dark:text-white outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => handleUpdatePrintQuantity(item.product.id, item.quantity + 1)}
                              className="p-2 hover:bg-slate-100 dark:hover:bg-slate-700 text-text-secondary cursor-pointer"
                              aria-label="Increase"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleRemoveFromPrintList(item.product.id)}
                            className="p-2 rounded-xl text-rose-500 hover:bg-rose-500/10 transition cursor-pointer"
                            title={isAr ? 'حذف من القائمة' : 'Remove'}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Print Summary & Action (5 cols) */}
            <div className="lg:col-span-5 bg-card dark:bg-dark-card rounded-2xl border border-border dark:border-dark-border p-5 sm:p-6 shadow-sm space-y-5">
              <div className="flex items-center gap-2.5 pb-3 border-b border-border dark:border-dark-border">
                <Printer className="w-4 h-4 text-teal-500" />
                <h5 className="font-bold text-sm text-text-primary dark:text-dark-text-primary">
                  {isAr ? 'ملخص تجهيز وطباعة الملصقات' : 'Label Print Summary'}
                </h5>
              </div>

              <div className="grid grid-cols-2 gap-3 text-center">
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-border dark:border-dark-border">
                  <span className="block text-[11px] font-semibold text-text-secondary dark:text-dark-text-secondary">
                    {isAr ? 'الأصناف المختارة' : 'Selected Products'}
                  </span>
                  <span className="text-2xl font-black text-text-primary dark:text-white font-mono mt-1 block">
                    {printList.length}
                  </span>
                </div>
                <div className="p-4 rounded-xl bg-teal-500/10 border border-teal-500/30">
                  <span className="block text-[11px] font-semibold text-teal-700 dark:text-teal-300">
                    {isAr ? 'إجمالي الملصقات' : 'Total Labels'}
                  </span>
                  <span className="text-2xl font-black text-teal-700 dark:text-teal-300 font-mono mt-1 block">
                    {totalPrintLabels}
                  </span>
                </div>
              </div>

              <p className="text-xs text-text-secondary dark:text-dark-text-secondary leading-relaxed">
                {isAr
                  ? 'يتضمن كل ملصق رمز الاستجابة السريعة (QR Code)، اسم الصنف، كود الـ SKU، والسعر للطباعة الحرارية أو ورق A4.'
                  : 'Each label renders product QR code, title, SKU, and pricing formatted for thermal or A4 label printers.'}
              </p>

              <button
                type="button"
                disabled={printList.length === 0}
                onClick={() => setIsPreviewOpen(true)}
                className="w-full py-3 px-5 bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-500 hover:to-emerald-500 disabled:opacity-40 text-white font-bold text-xs rounded-xl shadow-md shadow-teal-600/20 transition flex items-center justify-center gap-2 cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>{t('settings.qr_code_options.generate_and_print')}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {isPreviewOpen && (
        <BarcodePrintPreviewModal 
            items={printList}
            onClose={() => setIsPreviewOpen(false)}
        />
      )}

      {activeTab === 'app_download' && (
        <div className="space-y-6" dir={isAr ? 'rtl' : 'ltr'}>
          {/* Top Banner */}
          <div className="p-5 sm:p-6 rounded-2xl bg-gradient-to-r from-slate-900 via-slate-900 to-indigo-950 text-white border border-amber-500/30 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 shadow-lg">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-amber-500/20 text-amber-400 flex items-center justify-center border border-amber-500/30">
                <Sparkles className="w-7 h-7" />
              </div>
              <div>
                <h4 className="text-lg font-black text-white">
                  {isAr ? 'مركز تحميل التطبيقات والتحديثات السحابية' : 'App Download & Cloud Updates Center'}
                </h4>
                <p className="text-xs text-slate-300 mt-0.5">
                  {isAr 
                    ? 'تحميل نسخة الأندرويد (APK)، مثبت الويندوز المكتبي (EXE)، وتحديث النظام مباشرة بنقرة واحدة'
                    : 'Download Android APK, Windows Desktop EXE, and perform in-app live cloud updates'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span>Business OMS v{APP_VERSION}</span>
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* 1. Android Tablet & Mobile APK Card */}
            <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 md:p-8 shadow-sm flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className="p-3 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                      <Smartphone className="w-6 h-6" />
                    </div>
                    <div>
                      <h4 className="text-base font-bold text-slate-900 dark:text-white">
                        {isAr ? 'تطبيق التابلت والجوال (Android APK)' : 'Android Tablet & Mobile App (APK)'}
                      </h4>
                      <span className="text-xs text-slate-400 font-mono">business-oms.apk</span>
                    </div>
                  </div>
                  <span className="text-xs font-bold px-2.5 py-1 rounded-xl bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                    APK جاهز للتحميل
                  </span>
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed mb-6">
                  {isAr 
                    ? 'تطبيق مستقل لأجهزة التابلت والجوال العاملة بنظام أندرويد. يتيح للموظفين في المعرض إتمام فواتير المبيعات، معاينة المخزون، واستعراض الطلبات مع مزامنة فورية مع جهاز الكاشير الرئيسي.' 
                    : 'Native standalone app for Android tablets and smartphones with full real-time cloud sync with the showroom POS and local database.'}
                </p>

                {/* Specs Box */}
                <div className="grid grid-cols-3 gap-2 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800 mb-6 text-center text-xs">
                  <div>
                    <span className="block text-[10px] text-slate-400">{isAr ? 'الملف' : 'Package'}</span>
                    <span className="font-bold text-slate-800 dark:text-white font-mono">APK</span>
                  </div>
                  <div>
                    <span className="block text-[10px] text-slate-400">{isAr ? 'حجم الملف' : 'Size'}</span>
                    <span className="font-bold text-slate-800 dark:text-white font-mono">11.4 MB</span>
                  </div>
                  <div>
                    <span className="block text-[10px] text-slate-400">{isAr ? 'التوافق' : 'Android'}</span>
                    <span className="font-bold text-slate-800 dark:text-white">8.0+</span>
                  </div>
                </div>

                {/* QR Code and Direct Scan */}
                <div className="flex flex-col sm:flex-row items-center gap-4 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800 mb-6">
                  <div className="p-2 bg-white rounded-xl shadow-xs border border-slate-200 shrink-0">
                    {apkQrUrl ? (
                      <img src={apkQrUrl} alt="APK Download QR" className="w-28 h-28 rounded-lg" />
                    ) : (
                      <div className="w-28 h-28 flex items-center justify-center text-slate-400 text-xs">QR Code</div>
                    )}
                  </div>
                  <div className="space-y-1 text-start">
                    <h5 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <QrCode className="w-4 h-4 text-amber-500" />
                      <span>{isAr ? 'مسح الكود بكاميرا التابلت' : 'Scan to Download on Tablet'}</span>
                    </h5>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {isAr 
                        ? 'امسح الكود بكاميرا التابلت أو الهاتف لتحميل وتثبيت ملف الـ APK مباشرة بنقرة واحدة.' 
                        : 'Scan this code from your tablet or mobile camera to download the APK package immediately.'}
                    </p>
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row items-center gap-3">
                <a
                  href={apkDownloadUrl}
                  download="business-oms.apk"
                  className="w-full sm:flex-1 py-3 px-4 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-md shadow-emerald-600/20 transition active:scale-95"
                >
                  <Download className="w-4 h-4" />
                  <span>{isAr ? 'تحميل تطبيق الأندرويد (business-oms.apk)' : 'Download Android APK'}</span>
                </a>

                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(apkDownloadUrl);
                    setCopiedApkLink(true);
                    setTimeout(() => setCopiedApkLink(false), 2000);
                  }}
                  className="w-full sm:w-auto py-3 px-4 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs flex items-center justify-center gap-2 transition shrink-0"
                >
                  {copiedApkLink ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
                  <span>{copiedApkLink ? (isAr ? 'تم نسخ الرابط' : 'Copied!') : (isAr ? 'نسخ الرابط' : 'Copy Link')}</span>
                </button>
              </div>
            </div>

            {/* 2. Windows Desktop EXE Installer & Database Location */}
            <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 md:p-8 shadow-sm flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className="p-3 rounded-2xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                      <Monitor className="w-6 h-6" />
                    </div>
                    <div>
                      <h4 className="text-base font-bold text-slate-900 dark:text-white">
                        {isAr ? 'مثبت الويندوز المكتبي (Windows EXE)' : 'Windows Desktop Installer (EXE)'}
                      </h4>
                      <span className="text-xs text-slate-400 font-mono">Business-OMS-Setup-{APP_VERSION}.exe</span>
                    </div>
                  </div>
                  <span className="text-xs font-bold px-2.5 py-1 rounded-xl bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300">
                    Setup EXE
                  </span>
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed mb-4">
                  {isAr 
                    ? 'البرنامج المكتبي الكامل لجهاز المعرض الرئيسي (كاشير / إدارة). يعمل دون إنترنت مع قاعدة بيانات محلية فائقة الأداء SQLite، ويشغل خادم التابلت ونقاط البيع تلقائياً.' 
                    : 'Full desktop enterprise edition with offline-first SQLite database and automated local tablet server synchronization.'}
                </p>

                {/* Database Path Customization Feature Highlight */}
                <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 space-y-2 mb-6">
                  <div className="flex items-center gap-2 text-amber-700 dark:text-amber-400 font-bold text-xs">
                    <Folder className="w-4 h-4" />
                    <span>{isAr ? 'تحديد مسار قاعدة البيانات أثناء التسطيب' : 'Custom Database Directory Selection'}</span>
                  </div>
                  <p className="text-[11px] text-amber-900/80 dark:text-amber-200/80 leading-relaxed">
                    {isAr 
                      ? 'أثناء التثبيت والتشغيل لأول مرة، يتيح لك البرنامج تحديد مسار مجلد قاعدة البيانات (مسار الداتابيز) في أي قرص من أقراص الجهاز مثل D:\\oms أو مجلد مخصص لضمان حفظ البيانات وأخذ نسخ احتياطية آمنة.' 
                      : 'During setup or first run, choose any custom local drive directory (e.g. D:\\oms) to store your SQLite database and daily automatic backup archives.'}
                  </p>
                </div>

                {/* Specs Box */}
                <div className="grid grid-cols-3 gap-2 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800 mb-6 text-center text-xs">
                  <div>
                    <span className="block text-[10px] text-slate-400">{isAr ? 'الإصدار' : 'Version'}</span>
                    <span className="font-bold text-slate-800 dark:text-white font-mono">v{APP_VERSION}</span>
                  </div>
                  <div>
                    <span className="block text-[10px] text-slate-400">{isAr ? 'مسار الداتابيز' : 'Database'}</span>
                    <span className="font-bold text-slate-800 dark:text-white">{window.omsDesktop ? (isAr ? 'محلي على الجهاز' : 'Local on this PC') : (isAr ? 'على جهاز المعرض' : 'On the showroom PC')}</span>
                  </div>
                  <div>
                    <span className="block text-[10px] text-slate-400">{isAr ? 'نظام التشغيل' : 'OS'}</span>
                    <span className="font-bold text-slate-800 dark:text-white">{typeof navigator !== 'undefined' && /Windows/i.test(navigator.userAgent) ? 'Windows' : (typeof navigator !== 'undefined' ? navigator.platform : '')}</span>
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row items-center gap-3">
                <a
                  href={
                    typeof window !== 'undefined' &&
                    !window.omsDesktop &&
                    window.location.hostname !== 'localhost' &&
                    window.location.hostname !== '127.0.0.1'
                      ? `https://github.com/3li7aleem/white-label-oms/releases/download/v${APP_VERSION}/Business-OMS-Setup-${APP_VERSION}.exe`
                      : '/download/Business-OMS-Setup.exe'
                  }
                  download={`Business-OMS-Setup-${APP_VERSION}.exe`}
                  className="w-full sm:flex-1 py-3 px-4 rounded-2xl bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-md shadow-indigo-600/20 transition active:scale-95"
                >
                  <Download className="w-4 h-4" />
                  <span>{isAr ? 'تحميل مثبت الويندوز (EXE)' : 'Download Windows Setup EXE'}</span>
                </a>

                {window.omsDesktop && (
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        const chosen = await window.omsDesktop.call('selectDirectory');
                        if (chosen) {
                          alert(isAr ? `تم اختيار المسار: ${chosen}. يرجى إعادة تشغيل التطبيق لاعتماد المسار.` : `Selected directory: ${chosen}`);
                        }
                      } catch (err: any) {
                        alert(err.message || 'تعذر اختيار المجلد');
                      }
                    }}
                    className="w-full sm:w-auto py-3 px-4 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs flex items-center justify-center gap-2 transition shrink-0"
                  >
                    <Folder className="w-4 h-4 text-amber-500" />
                    <span>{isAr ? 'تغيير مسار الداتابيز' : 'Change DB Path'}</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          <NewAndroidAppCard isAr={isAr} />
          <PushNotificationsCard isAr={isAr} />

          {/* 3. In-App System Updates (التحديث المباشر من داخل لوحة التحكم) */}
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 md:p-8 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-3.5">
                <div className="p-3 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
                  <RefreshCw className={`w-6 h-6 ${isCheckingUpdate ? 'animate-spin' : ''}`} />
                </div>
                <div>
                  <h4 className="text-base font-bold text-slate-900 dark:text-white">
                    {isAr ? 'تحديث النظام التلقائي من داخل لوحة التحكم' : 'In-App Live System Update'}
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {isAr 
                      ? 'التحقق من التحديثات السحابية وتثبيت أحدث ميزات وتعديلات النظام بنقرة واحدة دون إعادة التثبيت' 
                      : 'Check cloud updates and apply system improvements instantly without manual re-installation'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={isCheckingUpdate || desktopUpdateStatus === 'checking' || desktopUpdateStatus === 'downloading'}
                onClick={window.omsDesktop ? handleDesktopUpdateAction : handleCheckUpdate}
                className="min-h-[44px] px-6 rounded-2xl bg-slate-900 dark:bg-amber-500 hover:bg-slate-800 dark:hover:bg-amber-400 text-white dark:text-slate-950 font-bold text-xs flex items-center justify-center gap-2 transition active:scale-95 disabled:opacity-50 shadow-md"
              >
                {desktopUpdateStatus === 'downloaded' ? <Download className="w-4 h-4" /> : <RefreshCw className={`w-4 h-4 ${isCheckingUpdate ? 'animate-spin' : ''}`} />}
                <span>{desktopUpdateStatus === 'available' ? (isAr ? 'تنزيل التحديث' : 'Download update') : desktopUpdateStatus === 'downloaded' ? (isAr ? 'تثبيت وإعادة تشغيل' : 'Install and restart') : isCheckingUpdate ? (desktopUpdateStatus === 'downloading' ? (isAr ? `جارٍ التنزيل ${desktopUpdateStatus === 'downloading' ? '' : ''}` : 'Downloading…') : (isAr ? 'جاري الفحص...' : 'Checking...')) : (isAr ? 'التحقق من التحديثات الآن' : 'Check for updates')}</span>
              </button>
            </div>

            {updateMessage && (
              <div className={`mt-4 p-4 rounded-2xl border flex items-center gap-3 text-xs font-semibold ${
                updateSuccess 
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300' 
                  : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300'
              }`}>
                <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <div className="flex-1">
                  <span>{updateMessage}</span>
                </div>
                {!window.omsDesktop && <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white font-bold text-[11px] hover:bg-emerald-700 transition shrink-0"
                >
                  {isAr ? 'إعادة تحميل النظام' : 'Reload'}
                </button>}
              </div>
            )}
          </div>

          {/* Developer & Technical Support Card */}
          <div className="bg-gradient-to-r from-slate-900 via-[#14213D] to-slate-900 rounded-3xl p-5 sm:p-6 border border-amber-500/30 shadow-lg text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 text-[10px] font-black uppercase tracking-wider">
                <span>{isAr ? 'بيانات المطور والدعم الفني' : 'Developer & Technical Support'}</span>
              </div>
              <h4 className="text-lg font-black text-white flex flex-wrap items-center gap-2">
                <span>{isAr ? 'المطور:' : 'Developer:'}</span>
                <span className="text-amber-400 font-mono">{DEVELOPER_INFO.name}</span>
              </h4>
              <p className="text-xs text-slate-300">
                {isAr
                  ? `للدعم الفني والتطوير وتخصيص النظام — رقم التواصل: ${DEVELOPER_INFO.phone}`
                  : `For technical support, updates, and customization — Contact: ${DEVELOPER_INFO.phone}`}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <a
                href={DEVELOPER_INFO.telHref}
                dir="ltr"
                className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white font-mono font-black text-xs flex items-center gap-2 transition"
              >
                <span>📞</span>
                <span>{DEVELOPER_INFO.phone}</span>
              </a>
              <a
                href={DEVELOPER_INFO.whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-2 shadow-md transition"
              >
                <span>💬</span>
                <span>{isAr ? 'واتساب المطور' : 'WhatsApp Dev'}</span>
              </a>
            </div>
          </div>
        </div>
      )}

      {/* 5. Voice & Audio Greeting Customization Screen */}
      {activeTab === 'voice_audio' && <VoiceAudioSettingsTab />}

      {activeTab === 'whatsapp_mcp' && (
        <div className="space-y-6 animate-fade-in">
          {/* Header Banner */}
          <div className="bg-gradient-to-r from-slate-900 via-emerald-950 to-slate-900 rounded-2xl p-5 sm:p-6 border border-emerald-500/30 shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="p-3.5 bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 rounded-2xl shadow-inner">
                <MessageSquareQuote className="w-8 h-8" />
              </div>
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <h4 className="text-xl font-black text-white">
                    {isAr ? 'إعدادات واتساب وربط الذكاء الاصطناعي (MCP & API)' : 'WhatsApp Gateway & MCP Settings'}
                  </h4>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/25 text-emerald-300 border border-emerald-500/40">
                    {whatsAppSettings.provider.toUpperCase()}
                  </span>
                </div>
                <p className="text-xs text-slate-300">
                  {isAr 
                    ? 'تحكم ببوابة إرسال الفواتير ورسائل التتبع السحابية وربط خادم الذكاء الاصطناعي MCP لمتجرنا'
                    : 'Manage WhatsApp dispatch gateways, automated order tracking, and AI MCP server integration'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="px-3 py-1.5 rounded-xl bg-slate-950/70 border border-emerald-500/30 text-emerald-400 text-xs font-mono flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span>MCP: whatsapp-marketing</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            
            {/* Left Column (7 cols): Gateway Providers & Credentials */}
            <div className="lg:col-span-7 space-y-6">
              
              {/* Provider Selection Card */}
              <div className="bg-card dark:bg-dark-card rounded-3xl p-6 border border-border dark:border-dark-border shadow-sm space-y-4">
                <h5 className="text-base font-bold text-text-primary dark:text-dark-text-primary flex items-center gap-2">
                  <Radio className="w-4 h-4 text-emerald-500" />
                  <span>{isAr ? 'اختيار بوابة ومزود خدمة واتساب' : 'Select WhatsApp Gateway'}</span>
                </h5>
                <p className="text-xs text-text-secondary dark:text-dark-text-secondary">
                  {isAr 
                    ? 'اختر طريقة الإرسال المناسبة لنشاطك (رابط مباشر مجاني دون تكلفة، أو إرسال آلي صامت عبر API)' 
                    : 'Choose your dispatch method (zero-cost direct links or silent background API sending)'}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                  
                  {/* Option 1: Direct wa.me */}
                  <div 
                    onClick={() => updateWhatsAppSettings({ provider: 'direct' })}
                    className={`p-4 rounded-2xl border-2 cursor-pointer transition-all ${
                      whatsAppSettings.provider === 'direct'
                        ? 'border-emerald-500 bg-emerald-500/10 shadow-md ring-2 ring-emerald-500/20'
                        : 'border-border dark:border-dark-border hover:border-emerald-500/50 bg-slate-50/50 dark:bg-slate-900/50'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-bold text-xs text-text-primary dark:text-dark-text-primary flex items-center gap-1.5">
                        <MessageCircle className="w-4 h-4 text-emerald-500" />
                        <span>{isAr ? 'رابط مباشر (wa.me)' : 'Direct Link (wa.me)'}</span>
                      </span>
                      {whatsAppSettings.provider === 'direct' && <CheckCircle2 className="w-4 h-4 text-emerald-500" />}
                    </div>
                    <p className="text-[11px] text-text-secondary dark:text-dark-text-secondary leading-relaxed">
                      {isAr ? 'مجاني وبدون اشتراك، يفتح تطبيق واتساب أو الويب مباشرة مع نص منسق.' : 'Universal zero-cost option. Opens WhatsApp Web or App with pre-filled text.'}
                    </p>
                  </div>

                  {/* Option 2: UltraMsg API */}
                  <div 
                    onClick={() => updateWhatsAppSettings({ provider: 'ultramsg' })}
                    className={`p-4 rounded-2xl border-2 cursor-pointer transition-all ${
                      whatsAppSettings.provider === 'ultramsg'
                        ? 'border-emerald-500 bg-emerald-500/10 shadow-md ring-2 ring-emerald-500/20'
                        : 'border-border dark:border-dark-border hover:border-emerald-500/50 bg-slate-50/50 dark:bg-slate-900/50'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-bold text-xs text-text-primary dark:text-dark-text-primary flex items-center gap-1.5">
                        <Zap className="w-4 h-4 text-amber-500" />
                        <span>UltraMsg Cloud API</span>
                      </span>
                      {whatsAppSettings.provider === 'ultramsg' && <CheckCircle2 className="w-4 h-4 text-emerald-500" />}
                    </div>
                    <p className="text-[11px] text-text-secondary dark:text-dark-text-secondary leading-relaxed">
                      {isAr ? 'إرسال آلي وصامت في الخلفية للعميل مباشرة دون مغادرة شاشة الكاشير.' : 'Silent background sending via UltraMsg instance. No manual browser action required.'}
                    </p>
                  </div>

                  {/* Option 3: Green API */}
                  <div 
                    onClick={() => updateWhatsAppSettings({ provider: 'greenapi' })}
                    className={`p-4 rounded-2xl border-2 cursor-pointer transition-all ${
                      whatsAppSettings.provider === 'greenapi'
                        ? 'border-emerald-500 bg-emerald-500/10 shadow-md ring-2 ring-emerald-500/20'
                        : 'border-border dark:border-dark-border hover:border-emerald-500/50 bg-slate-50/50 dark:bg-slate-900/50'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-bold text-xs text-text-primary dark:text-dark-text-primary flex items-center gap-1.5">
                        <Bot className="w-4 h-4 text-blue-500" />
                        <span>Green API</span>
                      </span>
                      {whatsAppSettings.provider === 'greenapi' && <CheckCircle2 className="w-4 h-4 text-emerald-500" />}
                    </div>
                    <p className="text-[11px] text-text-secondary dark:text-dark-text-secondary leading-relaxed">
                      {isAr ? 'بوابة سحابية سريعة بحسابات الأعمال وتدعم إرسال الفواتير والوسائط.' : 'Reliable business gateway supporting automated dispatch and invoice media.'}
                    </p>
                  </div>

                  {/* Option 4: WhatsApp Cloud API */}
                  <div 
                    onClick={() => updateWhatsAppSettings({ provider: 'meta_cloud' })}
                    className={`p-4 rounded-2xl border-2 cursor-pointer transition-all ${
                      whatsAppSettings.provider === 'meta_cloud'
                        ? 'border-emerald-500 bg-emerald-500/10 shadow-md ring-2 ring-emerald-500/20'
                        : 'border-border dark:border-dark-border hover:border-emerald-500/50 bg-slate-50/50 dark:bg-slate-900/50'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-bold text-xs text-text-primary dark:text-dark-text-primary flex items-center gap-1.5">
                        <Sparkles className="w-4 h-4 text-purple-500" />
                        <span>Meta Cloud API</span>
                      </span>
                      {whatsAppSettings.provider === 'meta_cloud' && <CheckCircle2 className="w-4 h-4 text-emerald-500" />}
                    </div>
                    <p className="text-[11px] text-text-secondary dark:text-dark-text-secondary leading-relaxed">
                      {isAr ? 'واجهة Meta الرسمية السحابية المعتمدة للمؤسسات الكبرى.' : 'Official Meta Graph Cloud API for verified business numbers.'}
                    </p>
                  </div>

                </div>
              </div>

              {/* Credentials & Parameters Card */}
              <div className="bg-card dark:bg-dark-card rounded-3xl p-6 border border-border dark:border-dark-border shadow-sm space-y-4">
                <h5 className="text-base font-bold text-text-primary dark:text-dark-text-primary flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-500" />
                  <span>{isAr ? 'بيانات الاعتماد والربط' : 'Gateway Credentials & Parameters'}</span>
                </h5>

                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-text-secondary dark:text-dark-text-secondary mb-1">
                      {isAr ? 'رقم هاتف المعرض المعتمد (مع فتح خط البحرين +973)' : 'Official Store Sender Phone (+973)'}
                    </label>
                    <input 
                      type="text"
                      value={whatsAppSettings.senderPhone || '[رقم الهاتف]'}
                      onChange={(e) => updateWhatsAppSettings({ senderPhone: e.target.value })}
                      placeholder="[رقم الهاتف]"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-border dark:border-dark-border bg-background dark:bg-dark-background text-sm font-mono focus:ring-2 focus:ring-emerald-500 outline-none"
                    />
                  </div>

                  {/* UltraMsg Fields */}
                  {whatsAppSettings.provider === 'ultramsg' && (
                    <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-amber-700 dark:text-amber-400">إعدادات حساب UltraMsg</span>
                        <a 
                          href="https://ultramsg.com" 
                          target="_blank" 
                          rel="noreferrer" 
                          className="text-[11px] text-amber-600 dark:text-amber-400 hover:underline flex items-center gap-1 font-bold"
                        >
                          <span>لوحة تحكم UltraMsg</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] font-bold text-text-secondary dark:text-dark-text-secondary mb-1">Instance ID</label>
                          <input 
                            type="text"
                            value={whatsAppSettings.instanceId || ''}
                            onChange={(e) => updateWhatsAppSettings({ instanceId: e.target.value })}
                            placeholder="instance12345"
                            className="w-full px-3 py-2 rounded-xl border border-border dark:border-dark-border bg-background dark:bg-dark-background text-xs font-mono outline-none focus:ring-2 focus:ring-amber-500"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-text-secondary dark:text-dark-text-secondary mb-1">Token</label>
                          <div className="relative">
                            <input 
                              type={showApiToken ? "text" : "password"}
                              value={whatsAppSettings.token || ''}
                              onChange={(e) => updateWhatsAppSettings({ token: e.target.value })}
                              placeholder="xxxxxxxxxx"
                              className="w-full px-3 py-2 pr-9 rtl:pr-3 rtl:pl-9 rounded-xl border border-border dark:border-dark-border bg-background dark:bg-dark-background text-xs font-mono outline-none focus:ring-2 focus:ring-amber-500"
                            />
                            <button
                              type="button"
                              onClick={() => setShowApiToken(!showApiToken)}
                              className="absolute top-1/2 -translate-y-1/2 right-2.5 rtl:right-auto rtl:left-2.5 text-text-secondary hover:text-text-primary"
                            >
                              {showApiToken ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Green API Fields */}
                  {whatsAppSettings.provider === 'greenapi' && (
                    <div className="p-4 rounded-2xl bg-blue-500/10 border border-blue-500/30 space-y-3">
                      <span className="text-xs font-bold text-blue-700 dark:text-blue-400">إعدادات Green API</span>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] font-bold text-text-secondary dark:text-dark-text-secondary mb-1">IdInstance</label>
                          <input 
                            type="text"
                            value={whatsAppSettings.greenIdInstance || ''}
                            onChange={(e) => updateWhatsAppSettings({ greenIdInstance: e.target.value })}
                            placeholder="1101xxxxxx"
                            className="w-full px-3 py-2 rounded-xl border border-border dark:border-dark-border bg-background dark:bg-dark-background text-xs font-mono outline-none focus:ring-2 focus:ring-blue-500"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-text-secondary dark:text-dark-text-secondary mb-1">ApiTokenInstance</label>
                          <input 
                            type="password"
                            value={whatsAppSettings.greenApiToken || ''}
                            onChange={(e) => updateWhatsAppSettings({ greenApiToken: e.target.value })}
                            placeholder="token..."
                            className="w-full px-3 py-2 rounded-xl border border-border dark:border-dark-border bg-background dark:bg-dark-background text-xs font-mono outline-none focus:ring-2 focus:ring-blue-500"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Automation Toggles */}
                  <div className="pt-3 border-t border-border dark:border-dark-border space-y-3">
                    <label className="flex items-center gap-3 cursor-pointer select-none">
                      <input 
                        type="checkbox"
                        checked={whatsAppSettings.autoSendInvoice}
                        onChange={(e) => updateWhatsAppSettings({ autoSendInvoice: e.target.checked })}
                        className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500"
                      />
                      <span className="text-xs font-bold text-text-primary dark:text-dark-text-primary">
                        {isAr ? 'إرسال الفاتورة الرقمية السحابية تلقائياً للعميل عند إتمام الدفع (POS)' : 'Auto-send digital invoice to customer upon checkout'}
                      </span>
                    </label>

                    <label className="flex items-center gap-3 cursor-pointer select-none">
                      <input 
                        type="checkbox"
                        checked={whatsAppSettings.autoSendOrderReady !== false}
                        onChange={(e) => updateWhatsAppSettings({ autoSendOrderReady: e.target.checked })}
                        className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500"
                      />
                      <span className="text-xs font-bold text-text-primary dark:text-dark-text-primary">
                        {isAr ? 'تنبيه العميل عبر واتساب عند جاهزية الطلب للاستلام أو الشحن' : 'Alert customer via WhatsApp when order is ready'}
                      </span>
                    </label>

                    <label className="flex items-center gap-3 cursor-pointer select-none">
                      <input 
                        type="checkbox"
                        checked={whatsAppSettings.autoSendTracking}
                        onChange={(e) => updateWhatsAppSettings({ autoSendTracking: e.target.checked })}
                        className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500"
                      />
                      <span className="text-xs font-bold text-text-primary dark:text-dark-text-primary">
                        {isAr ? 'إرسال تنبيه التوصيل ورابط التتبع للعميل عند جاهزية أو خروج الشحنة مع المندوب' : 'Auto-send delivery readiness & live tracking upon dispatch'}
                      </span>
                    </label>

                    <label className="flex items-center gap-3 cursor-pointer select-none">
                      <input 
                        type="checkbox"
                        checked={whatsAppSettings.autoSendPaymentReminder !== false}
                        onChange={(e) => updateWhatsAppSettings({ autoSendPaymentReminder: e.target.checked })}
                        className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500"
                      />
                      <span className="text-xs font-bold text-text-primary dark:text-dark-text-primary">
                        {isAr ? 'تفعيل أزرار تذكير الدفعات المتأخرة والمستحقة للعملاء (العقود، الصيانة، الذمم)' : 'Enable overdue payment & balance WhatsApp reminders'}
                      </span>
                    </label>
                  </div>

                  {/* Customizable Notification Templates */}
                  <div className="pt-4 border-t border-border dark:border-dark-border space-y-3">
                    <h6 className="text-xs font-black text-text-primary dark:text-dark-text-primary">
                      {isAr ? 'قوالب رسائل تنبيهات العملاء التلقائية:' : 'Automated Customer Alert Message Templates:'}
                    </h6>

                    <div>
                      <label className="block text-[11px] font-bold text-text-secondary dark:text-dark-text-secondary mb-1">
                        {isAr ? 'قالب تنبيه جاهزية الطلب ({{customerName}}, {{orderNumber}}, {{total}}, {{invoiceUrl}})' : 'Order Ready Template'}
                      </label>
                      <textarea
                        rows={3}
                        value={whatsAppSettings.orderReadyTemplate || ''}
                        onChange={(e) => updateWhatsAppSettings({ orderReadyTemplate: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-border dark:border-dark-border bg-background dark:bg-dark-background text-xs outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-text-secondary dark:text-dark-text-secondary mb-1">
                        {isAr ? 'قالب تنبيه التوصيل والتتبع ({{customerName}}, {{orderNumber}}, {{driverName}}, {{trackingUrl}})' : 'Delivery Alert Template'}
                      </label>
                      <textarea
                        rows={3}
                        value={whatsAppSettings.trackingMessageTemplate || ''}
                        onChange={(e) => updateWhatsAppSettings({ trackingMessageTemplate: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-border dark:border-dark-border bg-background dark:bg-dark-background text-xs outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-text-secondary dark:text-dark-text-secondary mb-1">
                        {isAr ? 'قالب تذكير الدفعات المتأخرة ({{customerName}}, {{amountDue}}, {{referenceNumber}}, {{dueDateText}})' : 'Overdue Payment Reminder Template'}
                      </label>
                      <textarea
                        rows={3}
                        value={whatsAppSettings.paymentReminderTemplate || ''}
                        onChange={(e) => updateWhatsAppSettings({ paymentReminderTemplate: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-border dark:border-dark-border bg-background dark:bg-dark-background text-xs outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>
                  </div>
                </div>
              </div>

            </div>

            {/* Right Column (5 cols): Test Tool & MCP Server Diagnostics */}
            <div className="lg:col-span-5 space-y-6">
              
              {/* Live Test Diagnostic Tool */}
              <div className="bg-card dark:bg-dark-card rounded-3xl p-6 border border-border dark:border-dark-border shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <h5 className="text-base font-bold text-text-primary dark:text-dark-text-primary flex items-center gap-2">
                    <Send className="w-4 h-4 text-emerald-500" />
                    <span>{isAr ? 'أداة الفحص والإرسال التجريبي' : 'Live Test Sender'}</span>
                  </h5>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                    Live Diagnostics
                  </span>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="block text-[11px] font-bold text-text-secondary dark:text-dark-text-secondary mb-1">
                      {isAr ? 'رقم الهاتف للاختبار' : 'Recipient Phone Number'}
                    </label>
                    <input 
                      type="text"
                      value={testPhone}
                      onChange={(e) => setTestPhone(e.target.value)}
                      placeholder="[رقم الهاتف]"
                      className="w-full px-3 py-2 rounded-xl border border-border dark:border-dark-border bg-background dark:bg-dark-background text-xs font-mono outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-text-secondary dark:text-dark-text-secondary mb-1">
                      {isAr ? 'نص الرسالة الاختبارية' : 'Test Message Body'}
                    </label>
                    <textarea 
                      rows={3}
                      value={testMessage}
                      onChange={(e) => setTestMessage(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-border dark:border-dark-border bg-background dark:bg-dark-background text-xs outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={handleSendTestMessage}
                    disabled={isSendingTest}
                    className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-md shadow-emerald-600/20 transition active:scale-95 flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {isSendingTest ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                    <span>{isSendingTest ? (isAr ? 'جارٍ الإرسال...' : 'Sending...') : (isAr ? 'إرسال رسالة اختبارية 🚀' : 'Send Test Message 🚀')}</span>
                  </button>

                  {testStatus && (
                    <div className={`p-3 rounded-xl text-xs font-bold flex items-center gap-2 ${
                      testStatus.type === 'success' ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30' :
                      testStatus.type === 'info' ? 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-500/30' :
                      'bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/30'
                    }`}>
                      {testStatus.type === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
                      <span>{testStatus.text}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* MCP Server Diagnostics Card */}
              <div className="bg-gradient-to-br from-slate-900 to-slate-950 text-white rounded-3xl p-6 border border-emerald-500/30 shadow-lg space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Bot className="w-5 h-5 text-emerald-400" />
                    <span className="font-bold text-sm text-emerald-400">خادم MCP للذكاء الاصطناعي</span>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-mono border border-emerald-500/30">
                    JSON-RPC 2.0
                  </span>
                </div>

                <div className="space-y-2 text-xs text-slate-300 font-mono">
                  <div className="flex items-center justify-between py-1 border-b border-slate-800">
                    <span className="text-slate-400">Server:</span>
                    <span className="text-white font-bold">whatsapp-marketing</span>
                  </div>
                  <div className="flex items-center justify-between py-1 border-b border-slate-800">
                    <span className="text-slate-400">Database:</span>
                    <span className="text-amber-400 font-bold">D:/oms/oms.sqlite (SQLite)</span>
                  </div>
                  <div className="flex items-center justify-between py-1 border-b border-slate-800">
                    <span className="text-slate-400">Status:</span>
                    <span className="text-emerald-400 font-bold flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-emerald-400 inline-block" />
                      Active & Connected
                    </span>
                  </div>
                </div>

                <div className="pt-2">
                  <span className="text-[11px] font-bold text-slate-400 block mb-2">الأدوات المسجلة في الخادم (MCP Tools):</span>
                  <div className="space-y-1.5 font-mono text-[11px]">
                    <div className="p-2 rounded-xl bg-slate-800/80 border border-slate-700/60 flex items-center justify-between">
                      <span className="text-emerald-300">whatsapp_send_message</span>
                      <span className="text-[10px] text-slate-400">Direct message</span>
                    </div>
                    <div className="p-2 rounded-xl bg-slate-800/80 border border-slate-700/60 flex items-center justify-between">
                      <span className="text-emerald-300">whatsapp_send_invoice</span>
                      <span className="text-[10px] text-slate-400">Itemized invoice link</span>
                    </div>
                    <div className="p-2 rounded-xl bg-slate-800/80 border border-slate-700/60 flex items-center justify-between">
                      <span className="text-emerald-300">whatsapp_broadcast_campaign</span>
                      <span className="text-[10px] text-slate-400">Built-in & Sinks Promo</span>
                    </div>
                    <div className="p-2 rounded-xl bg-slate-800/80 border border-slate-700/60 flex items-center justify-between">
                      <span className="text-emerald-300">whatsapp_list_templates</span>
                      <span className="text-[10px] text-slate-400">Template catalog</span>
                    </div>
                    <div className="p-2 rounded-xl bg-slate-800/80 border border-slate-700/60 flex items-center justify-between">
                      <span className="text-emerald-300">whatsapp_list_customers</span>
                      <span className="text-[10px] text-slate-400">Customer directory</span>
                    </div>
                  </div>
                </div>

                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      const mcpConfig = {
                        mcpServers: {
                          "whatsapp-marketing": {
                            command: "node",
                            args: ["c:\\path\\to\\business-oms\\src\\mcp\\whatsapp-mcp-server.cjs"],
                            env: {
                              OMS_DATABASE_PATH: "D:/oms/oms.sqlite"
                            }
                          }
                        }
                      };
                      navigator.clipboard.writeText(JSON.stringify(mcpConfig, null, 2));
                      setCopiedMcpConfig(true);
                      setTimeout(() => setCopiedMcpConfig(false), 2500);
                    }}
                    className="w-full py-2 px-3 rounded-xl bg-white/10 hover:bg-white/15 text-white font-bold text-xs border border-white/20 transition flex items-center justify-center gap-2"
                  >
                    {copiedMcpConfig ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedMcpConfig ? (isAr ? 'تم نسخ إعداد MCP JSON بنجاح!' : 'Copied MCP Config!') : (isAr ? 'نسخ إعداد MCP لبرامج الذكاء الاصطناعي' : 'Copy MCP Config JSON')}</span>
                  </button>
                </div>
              </div>

            </div>

          </div>
        </div>
      )}

      {activeTab === 'gemini_ai' && (
        <div className="space-y-6 animate-fadeIn">
          {/* Header Card */}
          <div className="bg-gradient-to-r from-purple-950 via-indigo-900 to-slate-900 text-white rounded-2xl p-5 sm:p-6 shadow-lg border border-indigo-700/40 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-96 h-96 bg-purple-500/10 rounded-full blur-3xl pointer-events-none" />
            <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-amber-400 to-amber-500 text-slate-950 flex items-center justify-center font-black shadow-lg shadow-amber-500/20">
                  <Sparkles className="w-8 h-8" />
                </div>
                <div>
                  <div className="flex items-center gap-2.5">
                    <h3 className="text-2xl font-black tracking-tight">محرك الذكاء الاصطناعي المركزي (Google Gemini)</h3>
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-400/20 text-amber-300 border border-amber-400/30">
                      متجرنا
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-indigo-200/90 mt-1 max-w-2xl leading-relaxed">
                    منظومة متكاملة مدعومة بأحدث نماذج Google Gemini 3.8 Flash لتوليد عروض الأسعار، تشخيص أعطال الصيانة بالكاميرا، مسح فواتير الموردين، وتحسين سلاسل التوصيل لمناطق البحرين.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <a
                  href="https://aistudio.google.com/app/apikey"
                  target="_blank"
                  rel="noreferrer"
                  className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold border border-white/20 flex items-center gap-2 transition backdrop-blur-xs"
                >
                  <ExternalLink className="w-4 h-4 text-amber-400" />
                  <span>الحصول على مفتاح API مجاني</span>
                </a>
              </div>
            </div>
          </div>

          {/* Configuration Form Card */}
          <div className="bg-card dark:bg-dark-card border border-border dark:border-dark-border rounded-3xl p-6 sm:p-8 shadow-sm space-y-6">
            <div className="border-b border-border dark:border-dark-border pb-4">
              <h4 className="text-lg font-black text-text-primary dark:text-dark-text-primary flex items-center gap-2">
                <Bot className="w-5 h-5 text-indigo-500" />
                <span>إعدادات الاتصال بمفتاح Google Gemini API</span>
              </h4>
              <p className="text-xs text-text-secondary dark:text-dark-text-secondary mt-0.5">
                يتم حفظ المفتاح بأمان في المتصفح وجهاز سطح المكتب، واستخدامه مباشرة للاتصال بخوادم Google REST API.
              </p>
            </div>

            <div className="rounded-2xl border border-border dark:border-dark-border p-4 space-y-2">
              <label className="block text-xs font-bold text-text-secondary dark:text-dark-text-secondary">مزوّد الذكاء الاصطناعي</label>
              <select
                value={aiConfig.provider === 'nvidia' ? 'nvidia' : 'gemini'}
                onChange={(e) => handleSaveAiConfig({ provider: e.target.value === 'nvidia' ? 'nvidia' : 'gemini' })}
                className="w-full rounded-xl border border-border dark:border-dark-border bg-transparent px-3 py-2 text-sm font-bold"
              >
                <option value="gemini">Google Gemini (مفتاح على هذا الجهاز)</option>
                <option value="nvidia">NVIDIA (مفتاح سري على الخادم، بدون إدخال مفتاح هنا)</option>
              </select>
              {aiConfig.provider !== 'gemini' && (
                <select
                  value={aiConfig.nvidiaModel || 'auto'}
                  onChange={(e) => handleSaveAiConfig({ nvidiaModel: e.target.value as AiConfig['nvidiaModel'] })}
                  className="w-full rounded-xl border border-border dark:border-dark-border bg-transparent px-3 py-2 text-sm font-bold"
                >
                  <option value="auto">تلقائي: Nemotron أولاً (سريع، يقرأ الصور)، وKimi احتياطي</option>
                  <option value="nvidia/nemotron-3-nano-omni-30b-a3b-reasoning">Nemotron Nano Omni دائماً (أسرع)</option>
                  <option value="moonshotai/kimi-k3.1-pro">Kimi K3.1 Pro دائماً (أقوى وأبطأ)</option>
                </select>
              )}
              <label className="block text-xs font-bold text-text-secondary dark:text-dark-text-secondary pt-2">صوت ردود المساعد (عربي)</label>
              <p className="rounded-xl border border-border dark:border-dark-border px-3 py-2 text-sm font-bold">صوت Gemini العربي (رجالي، Algieba): ثابت لكل ردود المساعد، يحتاج إنترنت.</p>
              <p className="text-[11px] text-text-secondary dark:text-dark-text-secondary">
                مع NVIDIA يبقى المفتاح على الخادم فقط ولا يظهر في المتصفح. تسجيل صوتي يبقى على Gemini.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* API Key */}
              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-text-secondary dark:text-dark-text-secondary mb-2">
                  مفتاح Gemini API Key (سري وخاص بك)
                </label>
                <div className="relative">
                  <input
                    type={showAiApiKey ? 'text' : 'password'}
                    value={aiConfig.apiKey}
                    onChange={(e) => setAiConfig(prev => ({ ...prev, apiKey: e.target.value }))}
                    placeholder="AIzaSy..."
                    dir="ltr"
                    className="w-full px-4 py-3 pe-11 rounded-2xl bg-background dark:bg-dark-background border border-border dark:border-dark-border text-sm font-mono focus:ring-2 focus:ring-indigo-500 outline-none text-text-primary dark:text-dark-text-primary"
                  />
                  <button
                    type="button"
                    onClick={() => setShowAiApiKey(prev => !prev)}
                    className="absolute end-3 top-1/2 -translate-y-1/2 p-1.5 text-text-secondary hover:text-text-primary cursor-pointer"
                  >
                    {showAiApiKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Model Choice */}
              <div>
                <label className="block text-xs font-bold text-text-secondary dark:text-dark-text-secondary mb-2">
                  نموذج الذكاء الاصطناعي (Model)
                </label>
                <select
                  value={aiConfig.model}
                  onChange={(e) => setAiConfig(prev => ({ ...prev, model: e.target.value }))}
                  className="w-full px-4 py-3 rounded-2xl bg-background dark:bg-dark-background border border-border dark:border-dark-border text-sm font-medium focus:ring-2 focus:ring-indigo-500 outline-none text-text-primary dark:text-dark-text-primary"
                >
                  <option value="gemini-3.1-flash-lite">Gemini 3.1 Flash-Lite (فائق السرعة، مجاني ضمن الحصة وموصى به)</option>
                  <option value="gemini-3.5-flash-lite">Gemini 3.5 Flash-Lite (بديل مجاني سريع ومستقر)</option>
                  <option value="gemini-3.5-flash">Gemini 3.5 Flash (متوازن وعالي الذكاء)</option>
                  <option value="gemini-3.8-flash">Gemini 3.8 Flash (النموذج الأعلى قدرة للتحليلات المتقدمة)</option>
                </select>
              </div>

              {/* Toggles */}
              <div className="space-y-3">
                <label className="block text-xs font-bold text-text-secondary dark:text-dark-text-secondary mb-2">
                  خيارات التفعيل التلقائي
                </label>
                <div className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-border dark:border-dark-border">
                  <div>
                    <span className="text-xs font-bold block text-text-primary dark:text-dark-text-primary">
                      تفعيل الذكاء الاصطناعي في المنظومة
                    </span>
                    <span className="text-[11px] text-text-secondary dark:text-dark-text-secondary">
                      إتاحة أدوات الذكاء في نقاط البيع، الصيانة، المخزون، والتوصيل
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={aiConfig.enabled}
                    onChange={(e) => setAiConfig(prev => ({ ...prev, enabled: e.target.checked }))}
                    className="w-5 h-5 rounded text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                  />
                </div>

                <div className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-border dark:border-dark-border">
                  <div>
                    <span className="text-xs font-bold block text-text-primary dark:text-dark-text-primary">
                      اقتراحات زيادة المبيعات التلقائية (POS Upsell)
                    </span>
                    <span className="text-[11px] text-text-secondary dark:text-dark-text-secondary">
                      اقتراح الملحقات ومستلزمات التركيب فور إضافة منتج لسلة نقاط البيع
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={aiConfig.autoSuggestPos}
                    onChange={(e) => setAiConfig(prev => ({ ...prev, autoSuggestPos: e.target.checked }))}
                    className="w-5 h-5 rounded text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                  />
                </div>
              </div>
            </div>

            {/* Actions Bar */}
            <div className="pt-4 border-t border-border dark:border-dark-border flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleSaveAiConfig()}
                  className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-slate-950 font-black text-xs flex items-center gap-2 shadow-md transition active:scale-98 cursor-pointer"
                >
                  {aiSavedSuccess ? <Check className="w-4 h-4 text-emerald-950" /> : <Sparkles className="w-4 h-4" />}
                  <span>{aiSavedSuccess ? 'تم حفظ الإعدادات بنجاح!' : 'حفظ إعدادات الذكاء الاصطناعي'}</span>
                </button>

                <button
                  type="button"
                  disabled={isTestingAi}
                  onClick={handleTestAiConnection}
                  className="px-5 py-2.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:hover:bg-indigo-900/80 text-indigo-700 dark:text-indigo-300 font-bold text-xs border border-indigo-200 dark:border-indigo-800 flex items-center gap-2 transition cursor-pointer disabled:opacity-50"
                >
                  {isTestingAi ? <RefreshCw className="w-4 h-4 animate-spin text-indigo-500" /> : <Zap className="w-4 h-4 text-indigo-500" />}
                  <span>{isTestingAi ? 'جاري الفحص...' : 'اختبار الاتصال بـ Gemini'}</span>
                </button>
              </div>

              {aiSavedSuccess && (
                <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>تم تفعيل التعديلات وتطبيقها فوراً على كل شاشات البرنامج.</span>
                </span>
              )}
            </div>

            {/* Test Connection Output */}
            {aiTestResult && (
              <div className={`p-4 rounded-2xl border text-xs leading-relaxed animate-fadeIn ${
                aiTestResult.type === 'success'
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                  : 'bg-red-50 dark:bg-red-950/40 border-red-300 dark:border-red-800 text-red-800 dark:text-red-200'
              }`}>
                <div className="flex items-center gap-2 font-bold mb-1">
                  {aiTestResult.type === 'success' ? <CheckCircle2 className="w-4 h-4 text-emerald-500" /> : <AlertCircle className="w-4 h-4 text-red-500" />}
                  <span>{aiTestResult.type === 'success' ? 'نتيجة الاختبار: الاتصال ناجح ومستقر' : 'نتيجة الاختبار: خطأ في الاتصال'}</span>
                </div>
                <p className="font-mono">{aiTestResult.text}</p>
              </div>
            )}
          </div>

          {/* Catalog of Active AI Tools in Business OMS */}
          <div className="bg-card dark:bg-dark-card border border-border dark:border-dark-border rounded-3xl p-6 sm:p-8 shadow-sm space-y-4">
            <div>
              <h4 className="text-lg font-black text-text-primary dark:text-dark-text-primary flex items-center gap-2">
                <Layers className="w-5 h-5 text-amber-500" />
                <span>دليل أدوات الذكاء الاصطناعي المدمجة بالبرنامج</span>
              </h4>
              <p className="text-xs text-text-secondary dark:text-dark-text-secondary mt-0.5">
                جميع هذه الأدوات مدمجة حالياً وجاهزة للاستخدام بضغطة زر واحدة داخل مختلف شاشات التطبيق:
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 pt-2">
              <div className="p-4 rounded-2xl bg-background dark:bg-dark-background border border-border dark:border-dark-border space-y-2">
                <div className="flex items-center gap-2 font-black text-sm text-text-primary dark:text-dark-text-primary">
                  <span className="text-lg">🤖</span>
                  <span>المساعد الإداري التنفيذي (Copilot)</span>
                </div>
                <p className="text-xs text-text-secondary dark:text-dark-text-secondary leading-relaxed">
                  متواجد في شريط الرأس العلوي بكل الشاشات، يجيب على استفسارات المبيعات والأرباح ومقارنة الفروع باللغة الطبيعية.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-background dark:bg-dark-background border border-border dark:border-dark-border space-y-2">
                <div className="flex items-center gap-2 font-black text-sm text-text-primary dark:text-dark-text-primary">
                  <span className="text-lg">🛒</span>
                  <span>توليد عروض الأسعار والسلة بالصوت والنص</span>
                </div>
                <p className="text-xs text-text-secondary dark:text-dark-text-secondary leading-relaxed">
                  زر (توليد ذكي ✨) في شاشة الكاشير يتيح كتابة أو نطق طلب العميل ليقوم الذكاء الاصطناعي بتركيب السلة والخصم فوراً.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-background dark:bg-dark-background border border-border dark:border-dark-border space-y-2">
                <div className="flex items-center gap-2 font-black text-sm text-text-primary dark:text-dark-text-primary">
                  <span className="text-lg">💡</span>
                  <span>اقتراحات البيع المتقاطع (POS Cross-Sell)</span>
                </div>
                <p className="text-xs text-text-secondary dark:text-dark-text-secondary leading-relaxed">
                  يحلل الأصناف الموجودة في السلة ويقترح إكسسوارات ومواد مكملة لزيادة متوسط قيمة الفاتورة بمجرد الضغط عليها.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-background dark:bg-dark-background border border-border dark:border-dark-border space-y-2">
                <div className="flex items-center gap-2 font-black text-sm text-text-primary dark:text-dark-text-primary">
                  <span className="text-lg">📷</span>
                  <span>تشخيص أعطال الصيانة بالكاميرا (Vision)</span>
                </div>
                <p className="text-xs text-text-secondary dark:text-dark-text-secondary leading-relaxed">
                  زر (فحص العطل 📷) في قسم الصيانة، يقوم بتحليل صورة الجهاز وتحديد نوع العطل وقطع الغيار والتكلفة التقديرية.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-background dark:bg-dark-background border border-border dark:border-dark-border space-y-2">
                <div className="flex items-center gap-2 font-black text-sm text-text-primary dark:text-dark-text-primary">
                  <span className="text-lg">📄</span>
                  <span>المسح الضوئي لفواتير الموردين (OCR)</span>
                </div>
                <p className="text-xs text-text-secondary dark:text-dark-text-secondary leading-relaxed">
                  زر (مسح الفاتورة 📷) في أوامر الشراء، يقرأ فاتورة المورد الورقية ويستخرج الأصناف والكميات والأسعار تلقائياً.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-background dark:bg-dark-background border border-border dark:border-dark-border space-y-2">
                <div className="flex items-center gap-2 font-black text-sm text-text-primary dark:text-dark-text-primary">
                  <span className="text-lg">📊</span>
                  <span>التنبؤ بنفاد المخزون وإعادة الطلب</span>
                </div>
                <p className="text-xs text-text-secondary dark:text-dark-text-secondary leading-relaxed">
                  تبويب خاص في شاشة المخزون يحسب معدل الاستهلاك لآخر 60 يوماً ويحدد الأصناف المهددة بالنفاد وكميات الشراء الموصى بها.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-background dark:bg-dark-background border border-border dark:border-dark-border space-y-2 md:col-span-2 lg:col-span-3">
                <div className="flex items-center gap-2 font-black text-sm text-text-primary dark:text-dark-text-primary">
                  <span className="text-lg">🗺️</span>
                  <span>الترتيب الذكي لمسار التوصيل والـ ETA لمناطق البحرين</span>
                </div>
                <p className="text-xs text-text-secondary dark:text-dark-text-secondary leading-relaxed">
                  زر (المسار الذكي 🗺️) في مركز التوصيل، يجمع الطلبات حسب المحافظات البحرينية (الشمالية، العاصمة، المحرق، الجنوبية)، ويجدول مواعيد الوصول التقديرية مع إرسال إشعارات الواتساب للسائق والعميل بنقرة واحدة.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'data_management' && (
        <div className="space-y-6">
          {typeof window !== 'undefined' && window.omsDesktop && <LocalDataPanel />}

          {(!window.omsDesktop) && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-card dark:bg-dark-card border border-border dark:border-dark-border shadow-sm rounded-2xl p-6 flex flex-col items-center justify-center text-center">
                    <div className="h-14 w-14 bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 rounded-2xl flex items-center justify-center mb-4">
                        <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
                    </div>
                    <h4 className="text-base font-bold text-text-primary dark:text-dark-text-primary mb-2">{t('settings.backup_database')}</h4>
                    <p className="text-text-secondary dark:text-dark-text-secondary mb-6 text-xs leading-relaxed">
                        {t('settings.backup_database_desc')}
                    </p>
                    <button onClick={handleBackup} className="px-5 py-2.5 border border-blue-500 text-blue-600 bg-transparent hover:bg-blue-50 dark:hover:bg-blue-900/30 font-bold text-xs rounded-xl transition duration-200 w-full max-w-xs cursor-pointer">
                        {t('settings.backup_database')}
                    </button>
                </div>

                <div className="bg-card dark:bg-dark-card border border-border dark:border-dark-border shadow-sm rounded-2xl p-6 flex flex-col items-center justify-center text-center">
                    <div className="h-14 w-14 bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400 rounded-2xl flex items-center justify-center mb-4">
                        <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
                    </div>
                    <h4 className="text-base font-bold text-text-primary dark:text-dark-text-primary mb-2">{t('settings.import_database')}</h4>
                    <p className="text-text-secondary dark:text-dark-text-secondary mb-6 text-xs leading-relaxed">
                        {t('settings.import_database_desc')}
                    </p>
                    <input
                        type="file"
                        accept=".json"
                        className="hidden"
                        ref={importDatabaseInputRef}
                        onChange={handleImportDatabase}
                    />
                    <button onClick={() => importDatabaseInputRef.current?.click()} disabled={isImportingData} className="px-5 py-2.5 border border-green-500 text-green-600 bg-transparent hover:bg-green-50 dark:hover:bg-green-900/30 font-bold text-xs rounded-xl transition duration-200 w-full max-w-xs disabled:opacity-50 cursor-pointer">
                        {isImportingData ? '...' : t('settings.import_database')}
                    </button>
                </div>

                <div className="bg-card dark:bg-dark-card shadow-sm rounded-2xl p-6 flex flex-col items-center justify-center text-center border-2 border-red-500/20">
                    <div className="h-14 w-14 bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400 rounded-2xl flex items-center justify-center mb-4">
                        <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                    </div>
                    <h4 className="text-base font-bold text-text-primary dark:text-dark-text-primary mb-2">{t('settings.delete_all_data')}</h4>
                    <p className="text-text-secondary dark:text-dark-text-secondary mb-6 text-xs leading-relaxed">
                        {t('settings.delete_all_data_desc')}
                    </p>
                    <button onClick={handleClearDatabase} disabled={isDeletingData} className="px-5 py-2.5 bg-red-600 hover:bg-red-700 text-white font-bold text-xs rounded-xl transition duration-200 w-full max-w-xs disabled:opacity-50 cursor-pointer">
                        {isDeletingData ? '...' : t('settings.delete_all_data')}
                    </button>
                </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default SettingsScreen;
