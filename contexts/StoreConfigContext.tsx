import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { StoreConfigData, StoreConfigDocument, StoreConfigRevision, Promotion, Coupon, ProductBundle, StorePage, AuditLogEntry } from '../types';
import {
  subscribeToCollection,
  StoreConfigService,
  PromotionService,
  CouponService,
  BundleService,
  StorePageService,
  AuditLogService
} from '../src/dataService';
import { formatBahrainDateTime } from '../lib/utils';
import { useAppContext } from './AppContext';

const CACHE_KEY = 'wl_store_config_doc_v1';
const PROMOS_CACHE_KEY = 'wl_store_promos_v1';
const COUPONS_CACHE_KEY = 'wl_store_coupons_v1';
const BUNDLES_CACHE_KEY = 'wl_store_bundles_v1';
const PAGES_CACHE_KEY = 'wl_store_pages_v1';

export const DEFAULT_STORE_PAGES: StorePage[] = [
  {
    id: 'page_about',
    slug: 'about',
    titleAr: 'من نحن',
    titleEn: 'About Us',
    contentAr: 'أضف وصف شركتك هنا من إعدادات المتجر.',
    contentEn: 'Add your company description here from the store settings.',
    pageType: 'about',
    published: true,
  },
  {
    id: 'page_faq',
    slug: 'faq',
    titleAr: 'الأسئلة الشائعة',
    titleEn: 'FAQ',
    contentAr: '• هل التوصيل مجاني؟ نعم، التوصيل مجاني لجميع مناطق مملكة البحرين.\n• ما مدة الضمان؟ جميع الأجهزة مشمولة بضمان معتمد لمدة سنة.\n• ما طرق الدفع المتاحة؟ الدفع نقداً عند الاستلام أو عبر BenefitPay.',
    contentEn: '• Is delivery free? Yes, free delivery across all areas of Bahrain.\n• What is the warranty? 1-year certified warranty on appliances.\n• Payment methods? Cash on Delivery or BenefitPay.',
    pageType: 'faq',
    published: true,
  },
  {
    id: 'page_shipping',
    slug: 'shipping',
    titleAr: 'سياسة الشحن والتوصيل',
    titleEn: 'Shipping & Delivery Policy',
    contentAr: 'أضف سياسة الشحن والتوصيل الخاصة بك هنا.',
    contentEn: 'Add your shipping and delivery policy here.',
    pageType: 'shipping',
    published: true,
  },
  {
    id: 'page_returns',
    slug: 'returns',
    titleAr: 'سياسة الاستبدال والاسترجاع',
    titleEn: 'Returns & Exchange Policy',
    contentAr: 'يُرجى فحص الأصناف عند الاستلام. الاستبدال متاح خلال 7 أيام للأصناف غير المستخدمة وبعبوتها الأصلية مع إبراز الفاتورة الأصلية.',
    contentEn: 'Please inspect items upon delivery. Exchanges are accepted within 7 days for unused items in original packaging with the original invoice.',
    pageType: 'returns',
    published: true,
  },
  {
    id: 'page_privacy',
    slug: 'privacy',
    titleAr: 'سياسة الخصوصية',
    titleEn: 'Privacy Policy',
    contentAr: 'نلتزم بحماية بياناتك الشخصية (الاسم، رقم الهاتف، العنوان) واستخدامها حصراً لتجهيز وتوصيل طلباتك والتواصل معك بشأنها.',
    contentEn: 'We protect your personal data (name, phone, address) and use it exclusively to process and deliver your orders.',
    pageType: 'privacy',
    published: true,
  },
  {
    id: 'page_terms',
    slug: 'terms',
    titleAr: 'شروط الاستخدام',
    titleEn: 'Terms of Use',
    contentAr: 'جميع الأسعار المعروضة بالدينار البحريني (BHD) ومطابقة لأسعار المعرض، ويتم تأكيد توفر الكميات وتنسيق التوصيل فور استلام الطلب.',
    contentEn: 'All prices are in Bahraini Dinars (BHD) and match showroom pricing. Availability and delivery timing are confirmed upon order receipt.',
    pageType: 'terms',
    published: true,
  },
];

export const DEFAULT_STORE_CONFIG: StoreConfigData = {
  storeEnabled: true,
  maintenanceMode: false,
  maintenanceMessageAr: 'نقوم حالياً بتحديث المتجر الإلكتروني لنقدم لكم تجربة أفضل. سنعود قريباً، ويمكنكم التواصل معنا عبر واتساب في أي وقت.',
  maintenanceMessageEn: 'We are currently updating our online store to serve you better. We will be back shortly — feel free to reach us on WhatsApp anytime.',
  storeNameAr: 'متجري',
  storeNameEn: 'My Store',
  logoUrl: '',
  phone: '',
  whatsapp: '',
  email: '',
  addressAr: '',
  addressEn: '',
  hoursWeekdayAr: 'السبت – الخميس: 9:00 ص – 9:00 م',
  hoursWeekdayEn: 'Sat – Thu: 9:00 AM – 9:00 PM',
  hoursFridayAr: 'الجمعة: 4:00 م – 9:00 م',
  hoursFridayEn: 'Friday: 4:00 PM – 9:00 PM',
  defaultLanguage: 'ar',
  currency: 'BHD',
  socialLinks: {
    instagram: 'https://instagram.com/',
    facebook: '',
    tiktok: '',
    snapchat: '',
    youtube: '',
  },
  seo: {
    titleAr: 'متجري — المتجر الإلكتروني',
    titleEn: 'My Store — Online Shop',
    descriptionAr: 'تسوّق منتجاتنا أونلاين مع توصيل سريع وخدمة عملاء مميزة.',
    descriptionEn: 'Shop our products online with fast delivery and great customer service.',
    keywords: '',
  },
  design: {
    primaryColor: '#f59e0b',
    accentColor: '#0f172a',
    fontFamily: 'Cairo',
    productCardStyle: 'luxury',
    heroTitleAr: 'كل منتجاتنا في مكان واحد',
    heroTitleHighlightAr: 'تسوّق الآن',
    heroTitleEn: 'All our products in one place &',
    heroTitleHighlightEn: 'Shop now',
    heroSubtitleAr: 'تسوّق مباشرة من تشكيلة منتجاتنا مع خدمة توصيل وضمان معتمد.',
    heroSubtitleEn: 'Shop directly from our product collection with delivery and certified warranty.',
    warrantyTextAr: 'جودة مضمونة',
    warrantyTextEn: 'Quality guaranteed',
    deliveryTextAr: 'توصيل لجميع المناطق',
    deliveryTextEn: 'Delivery to all areas',
    paymentTextAr: 'الدفع عند الاستلام أو عبر BenefitPay',
    paymentTextEn: 'Cash on delivery or BenefitPay',
    floatingAskLabelAr: 'اسأل',
    floatingAskLabelEn: 'Ask',
    footerAboutAr: '',
    footerAboutEn: '',
    banners: [],
    homeSections: [
      { id: 'hero', labelAr: 'البانر الرئيسي', labelEn: 'Hero Banner', enabled: true, order: 1 },
      { id: 'guarantees', labelAr: 'مزايا المتجر والضمان', labelEn: 'Store Guarantees', enabled: true, order: 2 },
      { id: 'promotions', labelAr: 'العروض الترويجية', labelEn: 'Promotions', enabled: true, order: 3 },
      { id: 'bundles', labelAr: 'الباقات المميزة', labelEn: 'Bundles', enabled: true, order: 4 },
      { id: 'featured', labelAr: 'المنتجات المميزة', labelEn: 'Featured Products', enabled: true, order: 5 },
      { id: 'catalog', labelAr: 'كتالوج المنتجات', labelEn: 'Product Catalog', enabled: true, order: 6 },
    ],
    headerLinks: [
      { id: 'home', labelAr: 'الرئيسية', labelEn: 'Home', target: '#top', enabled: true },
      { id: 'catalog', labelAr: 'المتجر والمنتجات', labelEn: 'Shop', target: '#catalog', enabled: true },
      { id: 'guarantees', labelAr: 'لماذا نحن', labelEn: 'Why Us', target: '#guarantees', enabled: true },
      { id: 'contact', labelAr: 'تواصل معنا', labelEn: 'Contact', target: '#contact', enabled: true },
    ],
  },
  payment: {
    cashOnDeliveryEnabled: true,
    benefitPayEnabled: true,
    benefitPayNumber: '[رقم الهاتف]',
    cardOnDeliveryEnabled: false,
  },
  delivery: {
    deliveryEnabled: true,
    showroomPickupEnabled: true,
    freeDeliveryEnabled: true,
    freeDeliveryThreshold: 0,
    defaultDeliveryFee: 0,
    minOrderAmount: 0,
    defaultEstimatedTimeAr: 'خلال 24 – 48 ساعة',
    defaultEstimatedTimeEn: 'Within 24 – 48 hours',
    zones: [
      { id: 'region_1', nameAr: 'المنطقة الأولى', nameEn: 'Region 1', fee: 0, estimatedTimeAr: 'نفس اليوم أو خلال 24 ساعة', estimatedTimeEn: 'Same day or within 24h', enabled: true },
      { id: 'riffa', nameAr: 'الرفاع والمناطق الجنوبية', nameEn: 'Riffa & Southern', fee: 0, estimatedTimeAr: 'خلال 24 ساعة', estimatedTimeEn: 'Within 24h', enabled: true },
      { id: 'manama', nameAr: 'المنامة / السيف / الجفير', nameEn: 'Manama / Seef / Juffair', fee: 0, estimatedTimeAr: 'خلال 24 – 48 ساعة', estimatedTimeEn: '24 – 48h', enabled: true },
      { id: 'muharraq', nameAr: 'المحرق / الحد / أمواج', nameEn: 'Muharraq / Hidd / Amwaj', fee: 0, estimatedTimeAr: 'خلال 24 – 48 ساعة', estimatedTimeEn: '24 – 48h', enabled: true },
      { id: 'northern', nameAr: 'المحافظة الشمالية / البديع / سار', nameEn: 'Northern / Budaiya / Saar', fee: 0, estimatedTimeAr: 'خلال 24 ساعة', estimatedTimeEn: 'Within 24h', enabled: true },
    ],
  },
  financial: {
    minProfitMarginPercent: 10,
    warnBelowCost: true,
    blockBelowCost: false,
    vatPercent: 0,
  },
  notifications: {
    adminOrderAlertEnabled: true,
    lowStockAlertEnabled: true,
    expiringPromoAlertEnabled: true,
    customerConfirmTemplateAr: 'مرحباً {customerName}، تم استلام طلبك رقم {orderNumber} من متجرنا بقيمة {total} د.ب بنجاح.',
    statusUpdateTemplateAr: 'مرحباً {customerName}، تم تحديث حالة طلبك رقم {orderNumber} إلى: {status}.',
  },
};

function deepMergeConfig(partial?: Partial<StoreConfigData> | null): StoreConfigData {
  if (!partial || typeof partial !== 'object') return DEFAULT_STORE_CONFIG;
  return {
    ...DEFAULT_STORE_CONFIG,
    ...partial,
    socialLinks: { ...DEFAULT_STORE_CONFIG.socialLinks, ...(partial.socialLinks || {}) },
    seo: { ...DEFAULT_STORE_CONFIG.seo, ...(partial.seo || {}) },
    design: {
      ...DEFAULT_STORE_CONFIG.design,
      ...(partial.design || {}),
      banners: Array.isArray(partial.design?.banners) ? partial.design!.banners : DEFAULT_STORE_CONFIG.design.banners,
      homeSections: Array.isArray(partial.design?.homeSections) && partial.design!.homeSections.length > 0
        ? partial.design!.homeSections
        : DEFAULT_STORE_CONFIG.design.homeSections,
      headerLinks: Array.isArray(partial.design?.headerLinks) && partial.design!.headerLinks.length > 0
        ? partial.design!.headerLinks
        : DEFAULT_STORE_CONFIG.design.headerLinks,
    },
    payment: { ...DEFAULT_STORE_CONFIG.payment, ...(partial.payment || {}) },
    delivery: {
      ...DEFAULT_STORE_CONFIG.delivery,
      ...(partial.delivery || {}),
      zones: Array.isArray(partial.delivery?.zones) && partial.delivery!.zones.length > 0
        ? partial.delivery!.zones
        : DEFAULT_STORE_CONFIG.delivery.zones,
    },
    financial: { ...DEFAULT_STORE_CONFIG.financial, ...(partial.financial || {}) },
    notifications: { ...DEFAULT_STORE_CONFIG.notifications, ...(partial.notifications || {}) },
  };
}

function createDefaultDoc(): StoreConfigDocument {
  const now = new Date().toISOString();
  return {
    id: 'main',
    published: DEFAULT_STORE_CONFIG,
    draft: DEFAULT_STORE_CONFIG,
    hasUnpublishedChanges: false,
    scheduledPublishAt: null,
    lastUpdatedAt: now,
    lastUpdatedBy: 'System',
    lastPublishedAt: now,
    lastPublishedBy: 'System',
    revisions: [],
  };
}

function normalizeDoc(raw: any): StoreConfigDocument {
  if (!raw || typeof raw !== 'object') return createDefaultDoc();
  const published = deepMergeConfig(raw.published);
  const draft = raw.draft ? deepMergeConfig(raw.draft) : published;
  return {
    id: raw.id || 'main',
    published,
    draft,
    hasUnpublishedChanges: Boolean(raw.hasUnpublishedChanges),
    scheduledPublishAt: raw.scheduledPublishAt || null,
    lastUpdatedAt: raw.lastUpdatedAt || new Date().toISOString(),
    lastUpdatedBy: raw.lastUpdatedBy || 'System',
    lastPublishedAt: raw.lastPublishedAt || raw.lastUpdatedAt || new Date().toISOString(),
    lastPublishedBy: raw.lastPublishedBy || 'System',
    revisions: Array.isArray(raw.revisions) ? raw.revisions.slice(0, 15) : [],
  };
}

export interface StoreConfigContextType {
  storeDoc: StoreConfigDocument;
  /** Published config for live storefront, or draft when ?preview=draft is present */
  activeStoreConfig: StoreConfigData;
  isPreviewingDraft: boolean;
  isSaving: boolean;
  syncStatus: 'synced' | 'saving' | 'offline_cache';
  promotions: Promotion[];
  coupons: Coupon[];
  bundles: ProductBundle[];
  storePages: StorePage[];
  auditLogs: AuditLogEntry[];
  saveDraft: (nextData: StoreConfigData, actorName: string, userId?: string) => Promise<void>;
  publishDraft: (actorName: string, note?: string, userId?: string, overrideDraft?: StoreConfigData) => Promise<void>;
  schedulePublish: (isoDateTime: string | null, actorName: string, userId?: string, overrideDraft?: StoreConfigData) => Promise<void>;
  discardDraft: (actorName: string, userId?: string) => Promise<void>;
  restoreRevision: (revisionId: string, actorName: string, userId?: string) => Promise<void>;
  addPromotion: (promo: Omit<Promotion, 'id'>, actorName?: string) => Promise<void>;
  updatePromotion: (id: string, partial: Partial<Promotion>, actorName?: string) => Promise<void>;
  deletePromotion: (id: string, actorName?: string) => Promise<void>;
  addCoupon: (coupon: Omit<Coupon, 'id'>, actorName?: string) => Promise<void>;
  updateCoupon: (id: string, partial: Partial<Coupon>, actorName?: string) => Promise<void>;
  deleteCoupon: (id: string, actorName?: string) => Promise<void>;
  incrementCouponUsage: (id: string) => Promise<void>;
  addBundle: (bundle: Omit<ProductBundle, 'id'>, actorName?: string) => Promise<void>;
  updateBundle: (id: string, partial: Partial<ProductBundle>, actorName?: string) => Promise<void>;
  deleteBundle: (id: string, actorName?: string) => Promise<void>;
  addStorePage: (page: Omit<StorePage, 'id'>, actorName?: string) => Promise<void>;
  updateStorePage: (id: string, partial: Partial<StorePage>, actorName?: string) => Promise<void>;
  deleteStorePage: (id: string, actorName?: string) => Promise<void>;
}

const StoreConfigContext = createContext<StoreConfigContextType | undefined>(undefined);

export const StoreConfigProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { activeScreen, currentUser, view } = useAppContext();
  const [storeDoc, setStoreDoc] = useState<StoreConfigDocument>(() => {
    try {
      const cached = localStorage.getItem(CACHE_KEY);
      if (cached) return normalizeDoc(JSON.parse(cached));
    } catch {}
    return createDefaultDoc();
  });
  const storeDocRef = useRef<StoreConfigDocument>(storeDoc);
  useEffect(() => { storeDocRef.current = storeDoc; }, [storeDoc]);
  const [isSaving, setIsSaving] = useState(false);
  const [syncStatus, setSyncStatus] = useState<'synced' | 'saving' | 'offline_cache'>('synced');
  const [promotions, setPromotions] = useState<Promotion[]>(() => {
    try { const c = localStorage.getItem(PROMOS_CACHE_KEY); return c ? JSON.parse(c) : []; } catch { return []; }
  });
  const [coupons, setCoupons] = useState<Coupon[]>(() => {
    try { const c = localStorage.getItem(COUPONS_CACHE_KEY); return c ? JSON.parse(c) : []; } catch { return []; }
  });
  const [bundles, setBundles] = useState<ProductBundle[]>(() => {
    try { const c = localStorage.getItem(BUNDLES_CACHE_KEY); return c ? JSON.parse(c) : []; } catch { return []; }
  });
  const [storePages, setStorePages] = useState<StorePage[]>(() => {
    try { const c = localStorage.getItem(PAGES_CACHE_KEY); const parsed = c ? JSON.parse(c) : null; return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_STORE_PAGES; } catch { return DEFAULT_STORE_PAGES; }
  });
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);

  const isPreviewingDraft = useMemo(() => {
    if (typeof window === 'undefined') return false;
    try {
      return new URLSearchParams(window.location.search).get('preview') === 'draft';
    } catch {
      return false;
    }
  }, []);

  // Subscribe to central store_config, promotions, coupons, bundles (Firestore on web, SQLite+Sync on desktop)
  useEffect(() => {
    const unsubs: Array<() => void> = [];
    try {
      unsubs.push(subscribeToCollection<StoreConfigDocument>('store_config', (docs) => {
        const main = docs.find(d => d.id === 'main') || docs[0];
        if (main) {
          const normalized = normalizeDoc(main);
          setStoreDoc(normalized);
          setSyncStatus('synced');
          try { localStorage.setItem(CACHE_KEY, JSON.stringify(normalized)); } catch {}
        }
      }));
      unsubs.push(subscribeToCollection<Promotion>('promotions', (docs) => {
        setPromotions(docs);
        try { localStorage.setItem(PROMOS_CACHE_KEY, JSON.stringify(docs)); } catch {}
      }));
      unsubs.push(subscribeToCollection<Coupon>('coupons', (docs) => {
        setCoupons(docs);
        try { localStorage.setItem(COUPONS_CACHE_KEY, JSON.stringify(docs)); } catch {}
      }));
      unsubs.push(subscribeToCollection<ProductBundle>('bundles', (docs) => {
        setBundles(docs);
        try { localStorage.setItem(BUNDLES_CACHE_KEY, JSON.stringify(docs)); } catch {}
      }));
      unsubs.push(subscribeToCollection<StorePage>('store_pages', (docs) => {
        if (docs.length > 0) {
          setStorePages(docs);
          try { localStorage.setItem(PAGES_CACHE_KEY, JSON.stringify(docs)); } catch {}
        }
      }));
    } catch {
      setSyncStatus('offline_cache');
    }
    return () => { unsubs.forEach(u => { try { u(); } catch {} }); };
  }, []);

  useEffect(() => {
    if (!currentUser || view !== 'oms' || activeScreen !== 'settings') {
      setAuditLogs([]);
      return;
    }
    return subscribeToCollection<AuditLogEntry>('audit_logs', docs => {
      setAuditLogs([...docs].sort((a, b) => String(b.timestamp || '').localeCompare(String(a.timestamp || ''))).slice(0, 100));
    }, 'timestamp', 100);
  }, [activeScreen, currentUser?.id, view]);

  const persistDoc = useCallback(async (nextDoc: StoreConfigDocument, audit?: { userId: string; userName: string; action: string; summary: string }) => {
    const previousDoc = storeDocRef.current;
    setIsSaving(true);
    setSyncStatus('saving');
    storeDocRef.current = nextDoc;
    setStoreDoc(nextDoc);
    try { localStorage.setItem(CACHE_KEY, JSON.stringify(nextDoc)); } catch {}

    try {
      await StoreConfigService.upsert('main', nextDoc);
      setSyncStatus('synced');
      if (audit) {
        try {
          await AuditLogService.add({
            timestamp: new Date().toISOString(),
            userId: audit.userId,
            userName: audit.userName,
            module: 'store_config',
            action: audit.action,
            entityId: 'main',
            summary: audit.summary,
          });
        } catch {}
      }
    } catch (err) {
      console.warn('StoreConfig cloud save fell back to local cache:', err);
      storeDocRef.current = previousDoc;
      setStoreDoc(previousDoc);
      try { localStorage.setItem(CACHE_KEY, JSON.stringify(previousDoc)); } catch {}
      setSyncStatus('offline_cache');
      throw err;
    } finally {
      setIsSaving(false);
    }
  }, []);

  // Auto-publish if scheduledPublishAt has passed
  useEffect(() => {
    if (!storeDoc.scheduledPublishAt || !storeDoc.hasUnpublishedChanges) return;
    const due = new Date(storeDoc.scheduledPublishAt).getTime();
    if (!Number.isFinite(due)) return;
    const now = Date.now();
    if (due <= now) {
      const revision: StoreConfigRevision = {
        id: `rev_${Date.now()}`,
        savedAt: storeDoc.lastPublishedAt || new Date().toISOString(),
        savedBy: storeDoc.lastPublishedBy || 'System',
        note: 'Auto-backup before scheduled publish',
        data: storeDoc.published,
      };
      const nextDoc: StoreConfigDocument = {
        ...storeDoc,
        published: storeDoc.draft,
        hasUnpublishedChanges: false,
        scheduledPublishAt: null,
        lastPublishedAt: new Date().toISOString(),
        lastPublishedBy: storeDoc.lastUpdatedBy || 'Scheduled',
        revisions: [revision, ...storeDoc.revisions].slice(0, 15),
      };
      void persistDoc(nextDoc);
    }
  }, [storeDoc, persistDoc]);

  const saveDraft = useCallback(async (nextData: StoreConfigData, actorName: string, userId: string = 'system_admin') => {
    const current = storeDocRef.current;
    const now = new Date().toISOString();
    const nextDoc: StoreConfigDocument = {
      ...current,
      draft: deepMergeConfig(nextData),
      hasUnpublishedChanges: true,
      lastUpdatedAt: now,
      lastUpdatedBy: actorName || 'Admin',
    };
    await persistDoc(nextDoc, {
      userId,
      userName: actorName || 'Admin',
      action: 'save_draft',
      summary: 'حفظ مسودة إعدادات المتجر الإلكتروني',
    });
  }, [persistDoc]);

  const publishDraft = useCallback(async (actorName: string, note?: string, userId: string = 'system_admin', overrideDraft?: StoreConfigData) => {
    const current = storeDocRef.current;
    const now = new Date().toISOString();
    const finalData = deepMergeConfig(overrideDraft || current.draft);
    const revision: StoreConfigRevision = {
      id: `rev_${Date.now()}`,
      savedAt: current.lastPublishedAt || now,
      savedBy: current.lastPublishedBy || actorName || 'Admin',
      note: note || 'إصدار سابق قبل النشر',
      data: current.published,
    };
    const nextDoc: StoreConfigDocument = {
      ...current,
      draft: finalData,
      published: finalData,
      hasUnpublishedChanges: false,
      scheduledPublishAt: null,
      lastUpdatedAt: now,
      lastUpdatedBy: actorName || 'Admin',
      lastPublishedAt: now,
      lastPublishedBy: actorName || 'Admin',
      revisions: [revision, ...current.revisions].slice(0, 15),
    };
    await persistDoc(nextDoc, {
      userId,
      userName: actorName || 'Admin',
      action: 'publish',
      summary: note ? `نشر تحديثات المتجر: ${note}` : 'نشر تحديثات المتجر الإلكتروني مباشرة',
    });
  }, [persistDoc]);

  const schedulePublish = useCallback(async (isoDateTime: string | null, actorName: string, userId: string = 'system_admin', overrideDraft?: StoreConfigData) => {
    const current = storeDocRef.current;
    const now = new Date().toISOString();
    const nextDoc: StoreConfigDocument = {
      ...current,
      draft: overrideDraft ? deepMergeConfig(overrideDraft) : current.draft,
      hasUnpublishedChanges: overrideDraft ? true : current.hasUnpublishedChanges,
      scheduledPublishAt: isoDateTime,
      lastUpdatedAt: now,
      lastUpdatedBy: actorName || 'Admin',
    };
    await persistDoc(nextDoc, {
      userId,
      userName: actorName || 'Admin',
      action: isoDateTime ? 'schedule_publish' : 'cancel_schedule',
      summary: isoDateTime ? `جدولة نشر المتجر في ${isoDateTime}` : 'إلغاء جدولة نشر المتجر',
    });
  }, [persistDoc]);

  const discardDraft = useCallback(async (actorName: string, userId: string = 'system_admin') => {
    const now = new Date().toISOString();
    const nextDoc: StoreConfigDocument = {
      ...storeDoc,
      draft: storeDoc.published,
      hasUnpublishedChanges: false,
      scheduledPublishAt: null,
      lastUpdatedAt: now,
      lastUpdatedBy: actorName || 'Admin',
    };
    await persistDoc(nextDoc, {
      userId,
      userName: actorName || 'Admin',
      action: 'discard_draft',
      summary: 'التراجع عن تعديلات المسودة واستعادة النسخة المنشورة',
    });
  }, [storeDoc, persistDoc]);

  const restoreRevision = useCallback(async (revisionId: string, actorName: string, userId: string = 'system_admin') => {
    const target = storeDoc.revisions.find(r => r.id === revisionId);
    if (!target) return;
    const now = new Date().toISOString();
    const nextDoc: StoreConfigDocument = {
      ...storeDoc,
      draft: deepMergeConfig(target.data),
      hasUnpublishedChanges: true,
      lastUpdatedAt: now,
      lastUpdatedBy: actorName || 'Admin',
    };
    await persistDoc(nextDoc, {
      userId,
      userName: actorName || 'Admin',
      action: 'restore_revision',
      summary: `استعادة إصدار سابق للمتجر (${formatBahrainDateTime(target.savedAt, 'ar-BH')}) إلى المسودة`,
    });
  }, [storeDoc, persistDoc]);

  const recordAudit = useCallback(async (module: 'promotions' | 'coupons' | 'bundles' | 'pages', action: string, summary: string, actorName: string = 'Admin', entityId?: string) => {
    try {
      await AuditLogService.add({
        timestamp: new Date().toISOString(),
        userId: 'system_admin',
        userName: actorName,
        module,
        action,
        entityId,
        summary,
      });
    } catch {}
  }, []);

  const addPromotion = useCallback(async (promo: Omit<Promotion, 'id'>, actorName: string = 'Admin') => {
    const tempId = `promo_${Date.now()}`;
    const localItem: Promotion = { id: tempId, ...promo, createdAt: new Date().toISOString() };
    setPromotions(prev => {
      const next = [localItem, ...prev];
      try { localStorage.setItem(PROMOS_CACHE_KEY, JSON.stringify(next)); } catch {}
      return next;
    });
    try {
      const created = await PromotionService.add({ ...promo, createdAt: new Date().toISOString() });
      await recordAudit('promotions', 'create', `إنشاء عرض ترويجي: ${promo.nameAr}`, actorName, created?.id || tempId);
    } catch (err) {
      console.warn('PromotionService.add fell back to local cache:', err);
    }
  }, [recordAudit]);

  const updatePromotion = useCallback(async (id: string, partial: Partial<Promotion>, actorName: string = 'Admin') => {
    setPromotions(prev => {
      const next = prev.map(p => (p.id === id ? { ...p, ...partial, updatedAt: new Date().toISOString() } : p));
      try { localStorage.setItem(PROMOS_CACHE_KEY, JSON.stringify(next)); } catch {}
      return next;
    });
    try {
      await PromotionService.update(id, { ...partial, updatedAt: new Date().toISOString() });
      await recordAudit('promotions', 'update', `تعديل عرض ترويجي (${id})`, actorName, id);
    } catch {}
  }, [recordAudit]);

  const deletePromotion = useCallback(async (id: string, actorName: string = 'Admin') => {
    setPromotions(prev => {
      const next = prev.filter(p => p.id !== id);
      try { localStorage.setItem(PROMOS_CACHE_KEY, JSON.stringify(next)); } catch {}
      return next;
    });
    try {
      await PromotionService.delete(id);
      await recordAudit('promotions', 'delete', `حذف عرض ترويجي (${id})`, actorName, id);
    } catch {}
  }, [recordAudit]);

  const addCoupon = useCallback(async (coupon: Omit<Coupon, 'id'>, actorName: string = 'Admin') => {
    const clean = { ...coupon, code: coupon.code.trim().toUpperCase(), usedCount: coupon.usedCount || 0 };
    const tempId = `coupon_${Date.now()}`;
    setCoupons(prev => {
      const next = [{ id: tempId, ...clean, createdAt: new Date().toISOString() }, ...prev];
      try { localStorage.setItem(COUPONS_CACHE_KEY, JSON.stringify(next)); } catch {}
      return next;
    });
    try {
      const created = await CouponService.add({ ...clean, createdAt: new Date().toISOString() });
      await recordAudit('coupons', 'create', `إنشاء كوبون خصم: ${clean.code}`, actorName, created?.id || tempId);
    } catch {}
  }, [recordAudit]);

  const updateCoupon = useCallback(async (id: string, partial: Partial<Coupon>, actorName: string = 'Admin') => {
    const clean = partial.code ? { ...partial, code: partial.code.trim().toUpperCase() } : partial;
    setCoupons(prev => {
      const next = prev.map(c => (c.id === id ? { ...c, ...clean, updatedAt: new Date().toISOString() } : c));
      try { localStorage.setItem(COUPONS_CACHE_KEY, JSON.stringify(next)); } catch {}
      return next;
    });
    try {
      await CouponService.update(id, { ...clean, updatedAt: new Date().toISOString() });
      await recordAudit('coupons', 'update', `تعديل كوبون خصم (${id})`, actorName, id);
    } catch {}
  }, [recordAudit]);

  const deleteCoupon = useCallback(async (id: string, actorName: string = 'Admin') => {
    setCoupons(prev => {
      const next = prev.filter(c => c.id !== id);
      try { localStorage.setItem(COUPONS_CACHE_KEY, JSON.stringify(next)); } catch {}
      return next;
    });
    try {
      await CouponService.delete(id);
      await recordAudit('coupons', 'delete', `حذف كوبون خصم (${id})`, actorName, id);
    } catch {}
  }, [recordAudit]);

  const incrementCouponUsage = useCallback(async (id: string) => {
    const target = coupons.find(c => c.id === id);
    if (!target) return;
    const nextUsed = (Number(target.usedCount) || 0) + 1;
    setCoupons(prev => {
      const next = prev.map(c => (c.id === id ? { ...c, usedCount: nextUsed } : c));
      try { localStorage.setItem(COUPONS_CACHE_KEY, JSON.stringify(next)); } catch {}
      return next;
    });
    try {
      await CouponService.update(id, { usedCount: nextUsed });
    } catch {}
  }, [coupons]);

  const addBundle = useCallback(async (bundle: Omit<ProductBundle, 'id'>, actorName: string = 'Admin') => {
    const tempId = `bundle_${Date.now()}`;
    setBundles(prev => {
      const next = [{ id: tempId, ...bundle, createdAt: new Date().toISOString() }, ...prev];
      try { localStorage.setItem(BUNDLES_CACHE_KEY, JSON.stringify(next)); } catch {}
      return next;
    });
    try {
      const created = await BundleService.add({ ...bundle, createdAt: new Date().toISOString() });
      await recordAudit('bundles', 'create', `إنشاء باقة: ${bundle.nameAr}`, actorName, created?.id || tempId);
    } catch {}
  }, [recordAudit]);

  const updateBundle = useCallback(async (id: string, partial: Partial<ProductBundle>, actorName: string = 'Admin') => {
    setBundles(prev => {
      const next = prev.map(b => (b.id === id ? { ...b, ...partial, updatedAt: new Date().toISOString() } : b));
      try { localStorage.setItem(BUNDLES_CACHE_KEY, JSON.stringify(next)); } catch {}
      return next;
    });
    try {
      await BundleService.update(id, { ...partial, updatedAt: new Date().toISOString() });
      await recordAudit('bundles', 'update', `تعديل باقة (${id})`, actorName, id);
    } catch {}
  }, [recordAudit]);

  const deleteBundle = useCallback(async (id: string, actorName: string = 'Admin') => {
    setBundles(prev => {
      const next = prev.filter(b => b.id !== id);
      try { localStorage.setItem(BUNDLES_CACHE_KEY, JSON.stringify(next)); } catch {}
      return next;
    });
    try {
      await BundleService.delete(id);
      await recordAudit('bundles', 'delete', `حذف باقة (${id})`, actorName, id);
    } catch {}
  }, [recordAudit]);

  const addStorePage = useCallback(async (page: Omit<StorePage, 'id'>, actorName: string = 'Admin') => {
    const tempId = `page_${Date.now()}`;
    const item: StorePage = { id: tempId, ...page, updatedAt: new Date().toISOString(), updatedBy: actorName };
    setStorePages(prev => {
      const next = [...prev, item];
      try { localStorage.setItem(PAGES_CACHE_KEY, JSON.stringify(next)); } catch {}
      return next;
    });
    try {
      const created = await StorePageService.add({ ...page, updatedAt: new Date().toISOString(), updatedBy: actorName });
      await recordAudit('pages', 'create', `إنشاء صفحة متجر: ${page.titleAr}`, actorName, created?.id || tempId);
    } catch {}
  }, [recordAudit]);

  const updateStorePage = useCallback(async (id: string, partial: Partial<StorePage>, actorName: string = 'Admin') => {
    const payload = { ...partial, updatedAt: new Date().toISOString(), updatedBy: actorName };
    setStorePages(prev => {
      const next = prev.map(p => (p.id === id ? { ...p, ...payload } : p));
      try { localStorage.setItem(PAGES_CACHE_KEY, JSON.stringify(next)); } catch {}
      return next;
    });
    try {
      await StorePageService.update(id, payload);
      await recordAudit('pages', 'update', `تعديل صفحة متجر (${id})`, actorName, id);
    } catch {}
  }, [recordAudit]);

  const deleteStorePage = useCallback(async (id: string, actorName: string = 'Admin') => {
    setStorePages(prev => {
      const next = prev.filter(p => p.id !== id);
      try { localStorage.setItem(PAGES_CACHE_KEY, JSON.stringify(next)); } catch {}
      return next;
    });
    try {
      await StorePageService.delete(id);
      await recordAudit('pages', 'delete', `حذف صفحة متجر (${id})`, actorName, id);
    } catch {}
  }, [recordAudit]);

  const activeStoreConfig = isPreviewingDraft ? storeDoc.draft : storeDoc.published;

  return (
    <StoreConfigContext.Provider
      value={{
        storeDoc,
        activeStoreConfig,
        isPreviewingDraft,
        isSaving,
        syncStatus,
        promotions,
        coupons,
        bundles,
        storePages,
        auditLogs,
        saveDraft,
        publishDraft,
        schedulePublish,
        discardDraft,
        restoreRevision,
        addPromotion,
        updatePromotion,
        deletePromotion,
        addCoupon,
        updateCoupon,
        deleteCoupon,
        incrementCouponUsage,
        addBundle,
        updateBundle,
        deleteBundle,
        addStorePage,
        updateStorePage,
        deleteStorePage,
      }}
    >
      {children}
    </StoreConfigContext.Provider>
  );
};

export const useStoreConfig = (): StoreConfigContextType => {
  const ctx = useContext(StoreConfigContext);
  if (!ctx) {
    const fallbackDoc = createDefaultDoc();
    return {
      storeDoc: fallbackDoc,
      activeStoreConfig: fallbackDoc.published,
      isPreviewingDraft: false,
      isSaving: false,
      syncStatus: 'offline_cache',
      promotions: [],
      coupons: [],
      bundles: [],
      storePages: DEFAULT_STORE_PAGES,
      auditLogs: [],
      saveDraft: async () => {},
      publishDraft: async () => {},
      schedulePublish: async () => {},
      discardDraft: async () => {},
      restoreRevision: async () => {},
      addPromotion: async () => {},
      updatePromotion: async () => {},
      deletePromotion: async () => {},
      addCoupon: async () => {},
      updateCoupon: async () => {},
      deleteCoupon: async () => {},
      incrementCouponUsage: async () => {},
      addBundle: async () => {},
      updateBundle: async () => {},
      deleteBundle: async () => {},
      addStorePage: async () => {},
      updateStorePage: async () => {},
      deleteStorePage: async () => {},
    };
  }
  return ctx;
};
