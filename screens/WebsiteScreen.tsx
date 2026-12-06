import React, { useState, useMemo, useEffect } from "react";
import { StoreVisitorService } from "../src/dataService";
import { 
  LogIn, LayoutDashboard, ShoppingBag, 
  KeyRound, CheckCircle2, ShieldCheck, Truck, 
  Phone, MapPin, MessageCircle, 
  Search, Eye, Package, Award, Sun, Moon, X, Plus, Minus,
  Clock, ArrowUpDown, ChevronDown, Check, Menu
} from "lucide-react";
import { motion } from "motion/react";
import { useAppContext } from "../contexts/AppContext";
import { useTranslation } from "../contexts/LanguageContext";
import { useTheme } from "../contexts/ThemeContext";
import { useSettings } from "../contexts/SettingsContext";
import { useStoreConfig } from "../contexts/StoreConfigContext";
import { Product, OrderItem, Promotion, ProductBundle, StorePage } from "../types";
import { isStorefrontSurface } from "../lib/surfaceMode";
import { getProductPricing, evaluateBundle, isWithinSchedule } from "../lib/pricingEngine";
import RequestCartModal from "../components/website/RequestCartModal";
import LoginModal from "../components/auth/LoginModal";
import ProductQuickViewModal from "../components/website/ProductQuickViewModal";
import { StorageImage } from "../components/StorageImage";
import Logo from "../components/layout/Logo";
import { getProductName } from '../src/utils/productDescriptions';

// Storefront category Arabic translations (keeps English category keys intact)
const STORE_CATEGORY_AR: Record<string, string> = {
  'Built-in Appliances': 'أجهزة مدمجة (بلت إن)',
  'Sinks': 'أحواض المطابخ',
  'Sinks & Taps': 'أحواض وخلاطات',
  'Accessories & Hinges': 'إكسسوارات ومفصلات',
  'Kitchen Accessories': 'إكسسوارات المطابخ',
  'Ovens': 'أفران مدمجة',
  'Hobs': 'مسطحات غاز وكهرباء',
  'Hoods': 'شفاطات',
  'Microwaves': 'ميكروويف',
  'Dishwashers': 'غسالات صحون',
  'Refrigerators': 'ثلاجات مدمجة',
  'General': 'عام',
  'Other': 'أخرى',
};

const translateStoreCategory = (cat: string, isAr: boolean): string => {
  if (!isAr || !cat) return cat;
  return STORE_CATEGORY_AR[cat] || STORE_CATEGORY_AR[cat.trim()] || cat;
};

const isTestStoreProduct = (p: Product): boolean => {
  const sku = (p.sku || '').trim().toUpperCase();
  const name = (p.name || '').trim();
  return sku === 'MH-984208' || /^(منتج اختبار|test product)/i.test(name);
};

const safeStoreColor = (value: string | undefined, fallback: string) =>
  value && /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(value.trim()) ? value.trim() : fallback;

// Top-centered Toast component (wrapper centers cleanly without motion transform conflicts)
const Toast: React.FC<{ message: string; onClose: () => void }> = ({ message, onClose }) => {
  useEffect(() => {
    const timer = setTimeout(onClose, 2800);
    return () => clearTimeout(timer);
  }, [onClose]);

  return (
    <div className="fixed top-20 inset-x-4 z-50 flex justify-center pointer-events-none">
      <motion.div
        initial={{ opacity: 0, y: -18, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -18, scale: 0.96 }}
        className="pointer-events-auto bg-slate-900 dark:bg-amber-500 text-white dark:text-slate-950 px-4 py-3 rounded-2xl shadow-2xl font-bold text-xs flex items-center gap-2 border border-amber-500/40 max-w-md w-fit"
      >
        <CheckCircle2 className="w-4 h-4 text-amber-400 dark:text-slate-950 shrink-0" />
        <span className="line-clamp-2 break-words leading-snug">{message}</span>
      </motion.div>
    </div>
  );
};

// Luxury Product Card for Online Storefront
const ProductCard: React.FC<{
  product: Product;
  index: number;
  cartQty: number;
  promotions: Promotion[];
  cardStyle: 'luxury' | 'compact' | 'minimal';
  onAddToCart: (p: Product, qty?: number) => void;
  onUpdateCartQty: (productId: string, delta: number, maxStock: number) => void;
  onQuickView: (p: Product) => void;
}> = ({ product, index, cartQty, promotions, cardStyle, onAddToCart, onUpdateCartQty, onQuickView }) => {
  const { formatCurrency, language } = useTranslation();
  const isAr = language === 'ar';
  const localizedProductName = getProductName(product, isAr ? 'ar' : 'en');
  const stock = Number(product.stock) || 0;
  const isAvailable = stock > 0;
  const isLowStock = isAvailable && stock <= 3;
  const pricing = useMemo(() => getProductPricing(product, promotions), [product, promotions]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ delay: Math.min(0.24, (index % 8) * 0.03), duration: 0.35 }}
      className="h-full"
    >
      <div className={`bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 transition-all duration-300 flex flex-col h-full group overflow-hidden ${
        cardStyle === 'compact'
          ? 'rounded-2xl shadow-sm hover:shadow-lg'
          : cardStyle === 'minimal'
            ? 'rounded-xl shadow-none hover:shadow-sm'
            : 'rounded-3xl shadow-sm hover:shadow-xl'
      }`}>
        {/* Image Container (clickable for quick view on both mobile & desktop) */}
        <div
          onClick={() => onQuickView(product)}
          className="relative aspect-4/3 overflow-hidden bg-slate-100 dark:bg-slate-800 p-2 sm:p-3 cursor-pointer"
        >
          <div className="w-full h-full rounded-2xl overflow-hidden relative bg-white dark:bg-slate-900/50">
            <StorageImage
              src={product.imageUrl || "https://images.unsplash.com/photo-1556911220-e15b29be8c8f?q=80&w=600&auto=format&fit=crop"}
              alt={localizedProductName}
              className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
            />
            {/* Hover Quick View Overlay */}
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-end justify-center p-3">
              <span className="w-full py-2 px-3 rounded-xl bg-white/95 dark:bg-slate-900/95 text-slate-900 dark:text-white font-bold text-xs backdrop-blur-md shadow-md flex items-center justify-center gap-1.5">
                <Eye className="w-3.5 h-3.5 text-amber-500" />
                <span>{isAr ? 'معاينة التفاصيل' : 'Quick View'}</span>
              </span>
            </div>
          </div>

          {/* Category Badge */}
          {product.category && (
            <span className="hidden sm:inline-block absolute top-5 right-5 rtl:right-auto rtl:left-5 bg-slate-950/80 backdrop-blur-md text-amber-300 text-[10px] font-bold px-2.5 py-1 rounded-full border border-amber-500/30 shadow-md max-w-[65%] truncate">
              {isAr
                ? ((product as Product & { categoryAr?: string }).categoryAr || translateStoreCategory(product.category, true))
                : product.category}
            </span>
          )}

          {/* Discount Savings Pill */}
          {pricing.savingsAmount > 0 && (
            <span className="absolute top-3.5 left-3.5 rtl:left-auto rtl:right-3.5 sm:top-5 sm:left-5 sm:rtl:right-5 bg-rose-600 text-white text-[10px] font-black px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-full shadow-md">
              {isAr ? `خصم ${pricing.savingsPercent}%` : `-${pricing.savingsPercent}%`}
            </span>
          )}

          {/* Stock Status Pill */}
          <span className={`absolute bottom-3.5 right-3.5 rtl:right-auto rtl:left-3.5 sm:bottom-5 sm:right-5 sm:rtl:left-5 text-[9px] sm:text-[10px] font-bold px-2 sm:px-2.5 py-0.5 rounded-full shadow-sm ${
            isLowStock
              ? 'bg-amber-500 text-slate-950'
              : isAvailable
                ? 'bg-emerald-500/95 text-white'
                : 'bg-rose-500/95 text-white'
          }`}>
            {isLowStock
              ? (isAr ? `متبقي ${stock} فقط` : `Only ${stock} left`)
              : isAvailable
                ? (isAr ? 'متوفر' : 'In Stock')
                : (isAr ? 'حسب الطلب' : 'Out of Stock')}
          </span>
        </div>

        {/* Content Body */}
        <div className="p-3 sm:p-5 flex flex-col flex-1 justify-between text-start" dir={isAr ? 'rtl' : 'ltr'}>
          <div>
            <button
              type="button"
              onClick={() => onQuickView(product)}
              className="text-start w-full min-h-[44px]"
            >
              <h3 className="text-[13px] leading-snug sm:text-base font-bold text-slate-900 dark:text-white mb-1 line-clamp-3 sm:line-clamp-2 group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors">
                {localizedProductName}
              </h3>
            </button>
            {product.sku && (
              <p className="text-[11px] font-mono text-slate-400 mb-2">
                {product.sku}
              </p>
            )}
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 mt-2">
            <div className="min-w-0">
              <span className="text-[10px] text-slate-400 block">{isAr ? 'السعر' : 'Price'}</span>
              <div className="flex items-baseline gap-1.5 flex-wrap">
                <span className="text-base sm:text-lg font-black text-amber-600 dark:text-amber-400">
                  {formatCurrency(pricing.finalPrice)}
                </span>
                {pricing.savingsAmount > 0 && (
                  <span className="text-[11px] font-bold text-slate-400 line-through">
                    {formatCurrency(pricing.originalPrice)}
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:shrink-0 w-full sm:w-auto">
              {/* WhatsApp Fast Inquiry Button */}
              <a
                href={`https://wa.me/973[رقم الهاتف]?text=${encodeURIComponent(
                  `السلام عليكم متجرنا، أود الاستفسار عن توفر ومواصفات "${product.name}" (كود: ${product.sku || product.id}) المعروض بسعر ${formatCurrency(product.salePrice)}.`
                )}`}
                target="_blank"
                rel="noreferrer"
                className="shrink-0 min-w-[44px] min-h-[44px] p-2.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500 text-emerald-600 hover:text-white dark:text-emerald-400 dark:hover:text-slate-950 transition border border-emerald-500/30 flex items-center justify-center shadow-xs"
                title={isAr ? 'استفسار عبر واتساب' : 'Inquire via WhatsApp'}
                aria-label={isAr ? 'استفسار عبر واتساب' : 'Inquire via WhatsApp'}
              >
                <MessageCircle className="w-4 h-4" />
              </a>

              {cartQty > 0 ? (
                <div className="flex flex-1 sm:flex-none min-w-0 items-center justify-between gap-1 bg-amber-500/15 dark:bg-amber-500/20 border border-amber-500/40 rounded-xl p-1">
                  <button
                    type="button"
                    onClick={() => onUpdateCartQty(product.id, -1, stock)}
                    aria-label={isAr ? 'إنقاص الكمية' : 'Decrease quantity'}
                    className="flex-1 sm:flex-none min-w-[30px] sm:min-w-[44px] min-h-[40px] sm:min-h-[44px] rounded-lg bg-white dark:bg-slate-900 text-slate-800 dark:text-white hover:bg-amber-500 hover:text-slate-950 flex items-center justify-center transition shadow-xs"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-6 text-center text-xs font-black text-slate-900 dark:text-amber-300">
                    {cartQty}
                  </span>
                  <button
                    type="button"
                    onClick={() => onUpdateCartQty(product.id, 1, stock)}
                    disabled={cartQty >= stock}
                    aria-label={isAr ? 'زيادة الكمية' : 'Increase quantity'}
                    className="flex-1 sm:flex-none min-w-[30px] sm:min-w-[44px] min-h-[40px] sm:min-h-[44px] rounded-lg bg-white dark:bg-slate-900 text-slate-800 dark:text-white hover:bg-amber-500 hover:text-slate-950 disabled:opacity-40 flex items-center justify-center transition shadow-xs"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => onAddToCart(product, 1)}
                  disabled={!isAvailable}
                  className="flex-1 sm:flex-none justify-center min-h-[44px] px-2 sm:px-3.5 py-2.5 rounded-xl bg-slate-900 dark:bg-amber-500 hover:bg-amber-600 dark:hover:bg-amber-400 text-white dark:text-slate-950 font-bold text-xs transition shadow-sm disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1.5"
                >
                  <ShoppingBag className="hidden sm:block w-3.5 h-3.5" />
                  <span>{isAr ? 'أضف للسلة' : 'Add'}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
};

type SortOption = 'featured' | 'price-asc' | 'price-desc' | 'stock-first';
const PAGE_SIZE = 24;

const WebsiteScreen: React.FC = () => {
  const { products, isLoading, submitStorefrontOrder, currentUser, setView } = useAppContext();
  const { settings } = useSettings();
  const { activeStoreConfig, isPreviewingDraft, promotions, bundles, storePages } = useStoreConfig();
  const { language, changeLanguage, formatCurrency } = useTranslation();
  const { theme, toggleTheme } = useTheme();
  const isAr = language === 'ar';
  const storefrontMode = isStorefrontSurface();
  const whatsappNumber = (activeStoreConfig.whatsapp || '973[رقم الهاتف]').replace(/[^\d]/g, '') || '973[رقم الهاتف]';
  const storeDesign = activeStoreConfig.design;
  const primaryColor = safeStoreColor(storeDesign?.primaryColor, '#f59e0b');
  const accentColor = safeStoreColor(storeDesign?.accentColor, '#0f172a');
  const homeSections = storeDesign?.homeSections || [];
  const homeSectionStyle = (id: string, fallbackOrder: number): React.CSSProperties => {
    const section = homeSections.find(item => item.id === id);
    return { order: section?.order ?? fallbackOrder, display: section?.enabled === false ? 'none' : undefined };
  };
  const activeBanners = (storeDesign?.banners || []).filter(banner => banner.enabled).sort((a, b) => a.order - b.order);

  // Keep hook indices 0..5 stable for desktop auth-flow tests
  const [cart, setCart] = useState<{ [productId: string]: number }>(() => {
    try {
      const saved = localStorage.getItem('mh_storefront_cart_v1');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [toastInfo, setToastInfo] = useState<{ message: string; key: number }>({ message: "", key: 0 });
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(() => !storefrontMode && window.location.pathname === "/login");
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [sortBy, setSortBy] = useState<SortOption>('stock-first');
  const [onlyInStock, setOnlyInStock] = useState(false);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [activeCmsPage, setActiveCmsPage] = useState<StorePage | null>(null);

  useEffect(() => {
    if (!storefrontMode || isPreviewingDraft || !activeStoreConfig.storeEnabled || activeStoreConfig.maintenanceMode) return;
    void StoreVisitorService.recordVisit().catch(error => console.warn('Could not record storefront visit:', error));
  }, [storefrontMode, isPreviewingDraft, activeStoreConfig.storeEnabled, activeStoreConfig.maintenanceMode]);

  // Set clean customer-facing browser tab title & SEO meta description on the public storefront
  useEffect(() => {
    if (!storefrontMode) return;
    document.title = isAr
      ? (activeStoreConfig.seo?.titleAr || 'متجرنا — المتجر الإلكتروني للمطابخ والأجهزة')
      : (activeStoreConfig.seo?.titleEn || 'Your Company Store — Luxury Kitchens & Built-in Appliances');
    const descContent = isAr ? activeStoreConfig.seo?.descriptionAr : activeStoreConfig.seo?.descriptionEn;
    if (descContent) {
      let meta = document.querySelector('meta[name="description"]') as HTMLMetaElement | null;
      if (!meta) {
        meta = document.createElement('meta');
        meta.name = 'description';
        document.head.appendChild(meta);
      }
      meta.content = descContent;
    }
  }, [storefrontMode, isAr, activeStoreConfig.seo]);

  useEffect(() => {
    try {
      localStorage.setItem('mh_storefront_cart_v1', JSON.stringify(cart));
    } catch {}
  }, [cart]);

  // Reset pagination whenever filters/sort change
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [selectedCategory, searchQuery, sortBy, onlyInStock]);

  const activeProducts = useMemo(
    () =>
      products.filter(
        p =>
          p.status === 'Active' &&
          p.showInStore !== false &&
          !isTestStoreProduct(p) &&
          !(p.outOfStockMode === 'hide' && (Number(p.stock) || 0) <= 0)
      ),
    [products]
  );
  
  const cartItemCount = useMemo(() => {
    return Object.values(cart).reduce<number>((sum, qty) => sum + (Number(qty) || 0), 0);
  }, [cart]);

  const cartSubtotal = useMemo(() => {
    return Object.entries(cart).reduce<number>((sum, [id, qty]) => {
      const product = activeProducts.find(p => p.id === id);
      return sum + (product ? product.salePrice * (Number(qty) || 0) : 0);
    }, 0);
  }, [cart, activeProducts]);

  // Extract unique categories with counts
  const categoryStats = useMemo(() => {
    const counts = new Map<string, number>();
    activeProducts.forEach(p => {
      if (p.category) counts.set(p.category, (counts.get(p.category) || 0) + 1);
    });
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  }, [activeProducts]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = activeProducts.filter(p => {
      const matchCategory = selectedCategory === 'all' || p.category === selectedCategory;
      const matchStock = !onlyInStock || (Number(p.stock) || 0) > 0;
      const matchSearch = !q || 
        p.name.toLowerCase().includes(q) ||
        String((p as Product & { nameAr?: string }).nameAr || '').toLowerCase().includes(q) ||
        (p.sku && p.sku.toLowerCase().includes(q));
      return matchCategory && matchStock && matchSearch;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'price-asc') return (a.salePrice || 0) - (b.salePrice || 0);
      if (sortBy === 'price-desc') return (b.salePrice || 0) - (a.salePrice || 0);
      if (sortBy === 'stock-first') {
        const aIn = (a.stock || 0) > 0 ? 1 : 0;
        const bIn = (b.stock || 0) > 0 ? 1 : 0;
        if (aIn !== bIn) return bIn - aIn;
      }
      return 0;
    });
  }, [activeProducts, selectedCategory, searchQuery, sortBy, onlyInStock]);

  const activeHomeBundles = useMemo(() => {
    return bundles
      .filter(b => b.active && b.showOnHome && isWithinSchedule(b.startDate, b.endDate))
      .map(b => ({ bundle: b, evalResult: evaluateBundle(b, products) }))
      .filter(x => x.evalResult.availableStock > 0);
  }, [bundles, products]);
  const featuredProducts = activeProducts.filter(product => product.storeBadges?.includes('featured')).slice(0, 8);

  const handleAddBundleToCart = (bundle: ProductBundle) => {
    setCart(prev => {
      const next = { ...prev };
      for (const comp of bundle.items) {
        const prod = products.find(p => p.id === comp.productId);
        const maxStock = Math.max(1, Number(prod?.stock) || 1);
        next[comp.productId] = Math.min(maxStock, (next[comp.productId] || 0) + comp.quantity);
      }
      return next;
    });
    setToastInfo({
      message: isAr ? `تمت إضافة باقة "${bundle.nameAr}" إلى سلة التسوق` : `Added bundle "${bundle.nameEn}" to cart`,
      key: Date.now()
    });
  };

  const visibleProducts = useMemo(() => filteredProducts.slice(0, visibleCount), [filteredProducts, visibleCount]);
  const remainingCount = Math.max(0, filteredProducts.length - visibleProducts.length);

  const handleAddToCart = (product: Product, qty: number = 1) => {
    const maxStock = Math.max(1, Number(product.stock) || 1);
    setCart(prev => {
      const nextQty = Math.min(maxStock, (prev[product.id] || 0) + qty);
      return { ...prev, [product.id]: nextQty };
    });
    setToastInfo({
      message: isAr ? `تمت إضافة "${product.name}" إلى سلة التسوق` : `Added "${product.name}" to cart`,
      key: Date.now()
    });
  };

  const handleUpdateCartQty = (productId: string, delta: number, maxStock: number) => {
    setCart(prev => {
      const current = prev[productId] || 0;
      const next = Math.min(Math.max(1, maxStock), current + delta);
      if (next <= 0) {
        const copy = { ...prev };
        delete copy[productId];
        return copy;
      }
      return { ...prev, [productId]: next };
    });
  };

  const handlePlaceOrder = async (payload: {
    items: OrderItem[];
    customerName: string;
    customerPhone: string;
    customerAddress: string;
    paymentMethod: 'Cash' | 'BenefitPay';
    deliveryFee: number;
  }) => {
    const res = await submitStorefrontOrder(payload);
    setCart({});
    return res;
  };

  const handleLoginSuccess = () => {
    setIsLoginModalOpen(false);
    setView("oms");
  };

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY - (id === 'top' ? 0 : 72);
    window.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
  };
  const goToSearch = () => {
    setIsMenuOpen(false);
    scrollToSection('catalog');
    setTimeout(() => document.getElementById('store-search')?.focus({ preventScroll: true }), 450);
  };

  // Maintenance / Store Disabled screen on public storefront
  if (storefrontMode && !isPreviewingDraft && (!activeStoreConfig.storeEnabled || activeStoreConfig.maintenanceMode)) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-6 text-center" dir={isAr ? 'rtl' : 'ltr'}>
        <div className="max-w-lg w-full bg-slate-900/90 border border-slate-800 rounded-3xl p-8 sm:p-10 shadow-2xl space-y-6">
          <div className="flex justify-center">
            <Logo className="h-12 w-auto" showText={true} textColorClass="text-white" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-amber-400">
            {activeStoreConfig.maintenanceMode
              ? (isAr ? 'المتجر قيد التحديث حالياً' : 'Store Under Maintenance')
              : (isAr ? 'المتجر الإلكتروني متوقف مؤقتاً' : 'Online Store Temporarily Paused')}
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed">
            {isAr ? activeStoreConfig.maintenanceMessageAr : activeStoreConfig.maintenanceMessageEn}
          </p>
          <div className="pt-2 flex flex-wrap justify-center gap-3">
            <a
              href={`https://wa.me/${whatsappNumber}`}
              target="_blank"
              rel="noreferrer"
              className="px-6 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs sm:text-sm inline-flex items-center gap-2 transition"
            >
              <MessageCircle className="w-4 h-4" />
              <span>{isAr ? 'تواصل معنا عبر واتساب' : 'Contact Us on WhatsApp'}</span>
            </a>
          </div>
          <p className="text-[11px] text-slate-500">
            {isAr ? activeStoreConfig.addressAr : activeStoreConfig.addressEn} • <span dir="ltr">{activeStoreConfig.phone}</span>
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      id="top"
      className="storefront-theme bg-slate-50 dark:bg-slate-950 min-h-screen font-sans selection:bg-amber-500 selection:text-slate-950 overflow-x-hidden relative"
      dir={isAr ? 'rtl' : 'ltr'}
      style={{ fontFamily: storeDesign?.fontFamily || 'Cairo', '--store-primary': primaryColor, '--store-accent': accentColor } as React.CSSProperties}
    >
      <style>{`
        .storefront-theme .bg-amber-500 { background-color: var(--store-primary) !important; }
        .storefront-theme .text-amber-300,
        .storefront-theme .text-amber-400,
        .storefront-theme .text-amber-500,
        .storefront-theme .text-amber-600,
        .storefront-theme .text-amber-700 { color: var(--store-primary) !important; }
        .storefront-theme .border-amber-400,
        .storefront-theme .border-amber-500 { border-color: var(--store-primary) !important; }
        .storefront-theme .bg-amber-500\\/10 { background-color: color-mix(in srgb, var(--store-primary) 10%, transparent) !important; }
        .storefront-theme .bg-amber-500\\/15 { background-color: color-mix(in srgb, var(--store-primary) 15%, transparent) !important; }
        .storefront-theme .bg-amber-500\\/20 { background-color: color-mix(in srgb, var(--store-primary) 20%, transparent) !important; }
        .storefront-theme .bg-amber-500\\/25 { background-color: color-mix(in srgb, var(--store-primary) 25%, transparent) !important; }
        .storefront-theme .border-amber-500\\/20 { border-color: color-mix(in srgb, var(--store-primary) 20%, transparent) !important; }
        .storefront-theme .border-amber-500\\/30 { border-color: color-mix(in srgb, var(--store-primary) 30%, transparent) !important; }
        .storefront-theme .border-amber-500\\/40 { border-color: color-mix(in srgb, var(--store-primary) 40%, transparent) !important; }
        .storefront-theme .border-amber-500\\/50 { border-color: color-mix(in srgb, var(--store-primary) 50%, transparent) !important; }
        .storefront-theme .hover\\:bg-amber-400:hover { background-color: color-mix(in srgb, var(--store-primary) 88%, white) !important; }
      `}</style>
      {isPreviewingDraft && (
        <div className="fixed bottom-16 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-amber-500 text-slate-950 font-black text-[11px] shadow-2xl border border-amber-300 whitespace-nowrap">
          {isAr ? 'وضع معاينة المسودة — التعديلات غير منشورة بعد للزوار' : 'Draft Preview Mode — Changes Not Yet Published'}
        </div>
      )}
      
      {/* ============================================================== */}
      {/* 1. TOP STOREFRONT NAVIGATION BAR                               */}
      {/* ============================================================== */}
      <header className="fixed top-0 inset-x-0 z-50 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border-b border-slate-200/80 dark:border-slate-800 shadow-xs transition-all duration-300">
        <div className="container mx-auto px-3 sm:px-6 h-14 sm:h-16 flex justify-between items-center gap-2 sm:gap-3">
          {/* Brand Logo */}
          <button
            type="button"
            onClick={() => scrollToSection('top')}
            className="min-h-[44px] flex items-center gap-3 cursor-pointer shrink-0"
          >
            <Logo className="h-8 sm:h-10 w-auto" showText={true} />
          </button>

          {/* Desktop Navigation Links */}
          <nav className="hidden lg:flex items-center gap-6 text-xs font-bold text-slate-600 dark:text-slate-300">
            <button type="button" onClick={() => scrollToSection('top')} className="hover:text-amber-600 dark:hover:text-amber-400 transition">
              {isAr ? 'الرئيسية' : 'Home'}
            </button>
            <button type="button" onClick={() => scrollToSection('catalog')} className="hover:text-amber-600 dark:hover:text-amber-400 transition">
              {isAr ? 'المتجر والمنتجات' : 'Shop'}
            </button>
            <button type="button" onClick={() => scrollToSection('guarantees')} className="hover:text-amber-600 dark:hover:text-amber-400 transition">
              {isAr ? 'لماذا متجرنا' : 'Why Us'}
            </button>
            <button type="button" onClick={() => scrollToSection('contact')} className="hover:text-amber-600 dark:hover:text-amber-400 transition">
              {isAr ? 'تواصل معنا' : 'Contact'}
            </button>
          </nav>

          {/* Desktop header search (same state as the catalog search) */}
          <div className="hidden lg:block relative flex-1 max-w-xs xl:max-w-sm mx-2">
            <Search className="w-4 h-4 absolute top-1/2 -translate-y-1/2 left-3 rtl:left-auto rtl:right-3 text-slate-400 pointer-events-none" />
            <input
              id="header-search"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') scrollToSection('catalog'); }}
              placeholder={isAr ? 'ابحث باسم المنتج أو الكود...' : 'Search by product name or SKU...'}
              aria-label={isAr ? 'بحث' : 'Search'}
              className="w-full pl-9 pr-3 rtl:pl-3 rtl:pr-9 py-2 bg-slate-100 dark:bg-slate-800 border border-transparent focus:border-amber-500 focus:bg-white dark:focus:bg-slate-900 rounded-xl text-xs font-medium outline-none transition"
            />
          </div>

          {/* Right Action Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Search shortcut (phones and tablets) */}
            <button
              type="button"
              onClick={goToSearch}
              aria-label={isAr ? 'بحث' : 'Search'}
              className="lg:hidden min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
            >
              <Search className="w-4 h-4" />
            </button>

            {/* Showroom WhatsApp Link */}
            <a 
              href="https://wa.me/973[رقم الهاتف]?text=%D8%A7%D9%84%D8%B3%D9%84%D8%A7%D9%85%20%D8%B9%D9%84%D9%8A%D9%83%D9%85%D8%8C%20%D8%A3%D9%88%D8%AF%20%D8%A7%D9%84%D8%A7%D8%B3%D8%AA%D9%81%D8%B3%D8%A7%D8%B1%20%D8%B9%D9%86%20%D8%AA%D8%AC%D9%87%D9%8A%D8%B2%D8%A7%D8%AA%20%D9%88%D9%85%D8%B7%D8%A7%D8%A8%D8%AE%20%D9%85%D9%88%D8%AF%D8%B1%D9%86%20%D9%87%D8%A7%D9%88%D8%B3" 
              target="_blank" 
              rel="noreferrer"
              className="hidden md:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 text-xs font-bold hover:bg-emerald-500/20 transition"
            >
              <MessageCircle className="w-4 h-4" />
              <span>{isAr ? 'واتساب المعرض' : 'WhatsApp'}</span>
            </a>

            {/* Theme Switcher */}
            {toggleTheme && (
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={isAr ? 'تبديل المظهر' : 'Toggle theme'}
                className="hidden sm:flex min-w-[44px] min-h-[44px] items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-amber-400 hover:bg-slate-200 dark:hover:bg-slate-700 transition"
                title={isAr ? 'تبديل الوضع الليلي/النهاري' : 'Toggle Light/Dark Mode'}
              >
                {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
            )}

            {/* Language Switcher */}
            <button
              type="button"
              onClick={changeLanguage}
              className="min-w-[44px] min-h-[44px] px-2.5 sm:px-3 flex items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition text-xs font-black tracking-wide"
              title="تغيير اللغة / Change Language"
            >
              {isAr ? 'EN' : 'عربي'}
            </button>

            {/* Always-Visible Shopping Cart Button */}
            <button
              type="button"
              onClick={() => setIsCartOpen(true)}
              aria-label={isAr ? 'سلة التسوق' : 'Shopping Cart'}
              className={`min-w-[44px] min-h-[44px] px-3 sm:px-3.5 flex items-center justify-center rounded-xl font-black text-xs gap-1.5 transition relative ${
                cartItemCount > 0
                  ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-md shadow-amber-500/25'
                  : 'bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white'
              }`}
            >
              <ShoppingBag className="w-4 h-4" />
              <span className="hidden sm:inline">{isAr ? 'السلة' : 'Cart'}</span>
              {cartItemCount > 0 && (
                <span className="min-w-5 h-5 px-1.5 rounded-full bg-slate-950 text-amber-400 text-[10px] font-black flex items-center justify-center">
                  {cartItemCount}
                </span>
              )}
            </button>

            {/* Mobile menu */}
            <button
              type="button"
              onClick={() => setIsMenuOpen(v => !v)}
              aria-label={isAr ? 'القائمة' : 'Menu'}
              aria-expanded={isMenuOpen}
              className="lg:hidden min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
            >
              {isMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>

            {/* Internal Desktop / OMS Preview Button ONLY (completely hidden on public storefront) */}
            {!storefrontMode && (
              <button
                type="button"
                aria-label="Login / Dashboard"
                onClick={() => {
                  if (currentUser) {
                    setView("oms");
                  } else {
                    setIsLoginModalOpen(true);
                  }
                }}
                className="px-4 py-2 flex items-center gap-1.5 rounded-xl bg-slate-900 dark:bg-amber-500 text-white dark:text-slate-950 font-bold text-xs hover:brightness-110 shadow-sm transition"
              >
                {currentUser ? <LayoutDashboard className="w-4 h-4" /> : <LogIn className="w-4 h-4" />}
                <span>{currentUser 
                  ? (isAr ? 'لوحة التحكم' : 'Dashboard') 
                  : (isAr ? 'دخول النظام' : 'Staff Login')}</span>
              </button>
            )}
          </div>
        </div>
        {isMenuOpen && (
          <nav className="lg:hidden border-t border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3 space-y-1 shadow-lg" dir={isAr ? 'rtl' : 'ltr'}>
            {[
              ['top', isAr ? 'الرئيسية' : 'Home'],
              ['catalog', isAr ? 'المتجر والمنتجات' : 'Shop'],
              ['guarantees', isAr ? 'لماذا متجرنا' : 'Why Us'],
              ['contact', isAr ? 'تواصل معنا' : 'Contact'],
            ].map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => { setIsMenuOpen(false); scrollToSection(id); }}
                className="w-full min-h-[48px] px-3 text-start rounded-xl text-sm font-bold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                {label}
              </button>
            ))}
            <div className="flex items-center gap-2 pt-2">
              <a
                href={`https://wa.me/${whatsappNumber}`}
                target="_blank"
                rel="noreferrer"
                className="flex-1 min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30 text-sm font-bold"
              >
                <MessageCircle className="w-4 h-4" />
                <span>{isAr ? 'واتساب المعرض' : 'WhatsApp'}</span>
              </a>
              {toggleTheme && (
                <button
                  type="button"
                  onClick={toggleTheme}
                  aria-label={isAr ? 'تبديل المظهر' : 'Toggle theme'}
                  className="sm:hidden min-w-[48px] min-h-[48px] flex items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-amber-400"
                >
                  {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                </button>
              )}
            </div>
          </nav>
        )}
      </header>

      <div className="flex flex-col">

      {/* ============================================================== */}
      {/* 2. LUXURY SHOWROOM HERO BANNER                                 */}
      {/* ============================================================== */}
      <section id="hero" style={{ ...homeSectionStyle('hero', 1), background: `linear-gradient(to bottom, ${accentColor}, color-mix(in srgb, ${accentColor} 84%, black), ${accentColor})` }} className="relative pt-28 pb-16 sm:pt-36 sm:pb-24 overflow-hidden text-white">
        {/* Ambient Glows */}
        <div className="absolute top-0 right-1/4 w-96 h-96 bg-amber-500/12 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-1/4 w-96 h-96 bg-indigo-500/15 rounded-full blur-3xl pointer-events-none" />

        <div className="container mx-auto px-4 sm:px-6 relative z-10 text-center max-w-4xl">
          {/* Main Title */}
          <h1 className="text-3xl sm:text-5xl md:text-6xl font-black tracking-tight leading-tight text-white mb-6">
            {isAr ? (
              <>
                {activeStoreConfig.design?.heroTitleAr || 'أرقى الأجهزة البلت إن المتطورة'}<br />
                <span className="text-transparent bg-clip-text" style={{ backgroundImage: `linear-gradient(to right, ${primaryColor}, color-mix(in srgb, ${primaryColor} 70%, white), ${primaryColor})` }}>
                  {activeStoreConfig.design?.heroTitleHighlightAr || 'وتجهيزات المطابخ العصرية'}
                </span>
              </>
            ) : (
              <>
                {activeStoreConfig.design?.heroTitleEn || 'Premium Built-in Appliances &'}<br />
                <span className="text-transparent bg-clip-text" style={{ backgroundImage: `linear-gradient(to right, ${primaryColor}, color-mix(in srgb, ${primaryColor} 70%, white), ${primaryColor})` }}>
                  {activeStoreConfig.design?.heroTitleHighlightEn || 'Modern Kitchen Equipment'}
                </span>
              </>
            )}
          </h1>

          {/* Subtitle */}
          <p className="text-sm sm:text-lg text-slate-300 max-w-2xl mx-auto leading-relaxed mb-8 font-normal">
            {isAr 
              ? (activeStoreConfig.design?.heroSubtitleAr || 'تسوق مباشرة من تشكيلة المعرض لأفران وشفاطات ومسطحات البلت إن وأحواض النانو الألمانية وإكسسوارات المطابخ، مع توصيل مجاني لجميع مناطق البحرين وضمان معتمد.')
              : (activeStoreConfig.design?.heroSubtitleEn || 'Shop directly from our showroom collection of built-in ovens, hoods, hobs, German nano sinks, and kitchen accessories with free Bahrain-wide delivery and certified warranty.')}
          </p>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4">
            <button
              type="button"
              onClick={() => scrollToSection("catalog")}
              className="px-7 sm:px-8 py-3.5 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs sm:text-sm shadow-xl shadow-amber-500/25 transition active:scale-95 flex items-center gap-2"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>{isAr ? `تسوق الآن (${activeProducts.length} منتج)` : `Shop Now (${activeProducts.length} Items)`}</span>
            </button>

            <a
              href="https://wa.me/973[رقم الهاتف]?text=%D8%A7%D9%84%D8%B3%D9%84%D8%A7%D9%85%20%D8%B9%D9%84%D9%8A%D9%83%D9%85%D8%8C%20%D8%A3%D9%88%D8%AF%20%D8%A7%D9%84%D8%A7%D8%B3%D8%AA%D9%81%D8%B3%D8%A7%D8%B1%20%D8%B9%D9%86%20%D9%85%D9%86%D8%AA%D8%AC%D8%A7%D8%AA%20%D9%88%D8%A3%D8%AC%D9%87%D8%B2%D8%A9%20%D9%85%D9%88%D8%AF%D8%B1%D9%86%20%D9%87%D8%A7%D9%88%D8%B3"
              target="_blank"
              rel="noreferrer"
              className="px-6 sm:px-8 py-3.5 rounded-2xl bg-white/10 hover:bg-white/15 text-white font-bold text-xs sm:text-sm border border-white/20 backdrop-blur-sm transition flex items-center gap-2"
            >
              <MessageCircle className="w-4 h-4 text-emerald-400" />
              <span>{isAr ? 'تواصل معنا عبر واتساب' : 'Contact Us on WhatsApp'}</span>
            </a>
          </div>
        </div>
      </section>

      {activeBanners.length > 0 && (
        <section id="promotions" style={homeSectionStyle('promotions', 3)} className="container mx-auto w-full px-4 sm:px-6 pt-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {activeBanners.map(banner => (
              <a
                key={banner.id}
                href={banner.ctaLink || '#catalog'}
                className="relative min-h-40 sm:min-h-52 rounded-3xl overflow-hidden bg-slate-900 text-white flex items-end p-5 sm:p-7"
                style={banner.imageUrl ? { backgroundImage: `linear-gradient(90deg, ${accentColor}dd, ${accentColor}55), url("${banner.imageUrl.replace(/"/g, '')}")`, backgroundSize: 'cover', backgroundPosition: 'center' } : { backgroundColor: accentColor }}
              >
                <div className="relative z-10 min-w-0">
                  <h2 className="text-lg sm:text-2xl font-black break-words">{isAr ? (banner.titleAr || banner.titleEn) : (banner.titleEn || banner.titleAr)}</h2>
                  {(isAr ? banner.subtitleAr || banner.subtitleEn : banner.subtitleEn || banner.subtitleAr) && (
                    <p className="mt-1 text-sm text-white/85 break-words">{isAr ? banner.subtitleAr || banner.subtitleEn : banner.subtitleEn || banner.subtitleAr}</p>
                  )}
                  <span className="inline-flex mt-3 min-h-11 items-center rounded-xl px-4 py-2 font-bold text-sm text-slate-950" style={{ backgroundColor: primaryColor }}>
                    {isAr ? banner.ctaTextAr || 'تسوق الآن' : banner.ctaTextEn || 'Shop Now'}
                  </span>
                </div>
              </a>
            ))}
          </div>
        </section>
      )}

      {/* ============================================================== */}
      {/* 3. SHOWROOM VALUE PILLARS (3 GUARANTEES)                       */}
      {/* ============================================================== */}
      <section id="guarantees" style={homeSectionStyle('guarantees', 2)} className="py-6 bg-white dark:bg-slate-900 border-y border-slate-200 dark:border-slate-800">
        <div className="container mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6 text-center max-w-4xl mx-auto">
            
            <div className="space-y-1.5 p-2.5">
              <div className="w-10 h-10 mx-auto rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <h4 className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white">
                {isAr ? 'ضمان رسمي معتمد' : 'Official Warranty'}
              </h4>
              <p className="text-[11px] text-slate-500">
                {isAr ? storeDesign?.warrantyTextAr || 'سنة ضمان على الأجهزة' : storeDesign?.warrantyTextEn || '1-year warranty on appliances'}
              </p>
            </div>

            <div className="space-y-1.5 p-2.5">
              <div className="w-10 h-10 mx-auto rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                <Truck className="w-5 h-5" />
              </div>
              <h4 className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white">
                {isAr ? 'توصيل مجاني' : 'Free Delivery'}
              </h4>
              <p className="text-[11px] text-slate-500">
                {isAr ? storeDesign?.deliveryTextAr || 'توصيل مجاني لجميع مناطق البحرين' : storeDesign?.deliveryTextEn || 'Free delivery across all of Bahrain'}
              </p>
            </div>

            <div className="space-y-1.5 p-2.5">
              <div className="w-10 h-10 mx-auto rounded-2xl bg-purple-500/10 text-purple-600 dark:text-purple-400 flex items-center justify-center">
                <Award className="w-5 h-5" />
              </div>
              <h4 className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white">
                {isAr ? 'دفع آمن ومرن' : 'Flexible Payment'}
              </h4>
              <p className="text-[11px] text-slate-500">
                {isAr ? storeDesign?.paymentTextAr || 'الدفع عند الاستلام أو عبر BenefitPay' : storeDesign?.paymentTextEn || 'Cash on delivery or BenefitPay'}
              </p>
            </div>

          </div>
        </div>
      </section>

      {/* ============================================================== */}
      {/* 3B. ACTIVE HOME BUNDLES SECTION (ONLY WHEN BUNDLES EXIST)      */}
      {/* ============================================================== */}
      {activeHomeBundles.length > 0 && (
        <section id="bundles" style={homeSectionStyle('bundles', 4)} className="container mx-auto px-4 sm:px-6 pt-12">
          <div className="mb-6">
            <span className="text-xs font-black text-amber-600 dark:text-amber-400 uppercase tracking-wider">
              {isAr ? 'باقات التوفير الحصرية' : 'Exclusive Value Bundles'}
            </span>
            <h2 className="text-xl sm:text-3xl font-black text-slate-900 dark:text-white mt-1">
              {isAr ? 'الباقات المميزة' : 'Featured Bundles'}
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {activeHomeBundles.map(({ bundle, evalResult }) => (
              <div key={bundle.id} className="bg-white dark:bg-slate-900 border-2 border-amber-500/30 rounded-3xl p-5 shadow-sm hover:shadow-xl transition flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2.5 py-1 rounded-full bg-rose-600 text-white text-[10px] font-black">
                      {isAr ? `وفّر ${evalResult.savingsPercent}%` : `Save ${evalResult.savingsPercent}%`}
                    </span>
                    <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                      {isAr ? `متوفر (${evalResult.availableStock})` : `In Stock (${evalResult.availableStock})`}
                    </span>
                  </div>
                  <h3 className="text-base font-black text-slate-900 dark:text-white">
                    {isAr ? bundle.nameAr : bundle.nameEn}
                  </h3>
                  {bundle.descriptionAr && (
                    <p className="text-xs text-slate-500">{isAr ? bundle.descriptionAr : (bundle.descriptionEn || bundle.descriptionAr)}</p>
                  )}
                  <ul className="text-[11px] text-slate-600 dark:text-slate-300 space-y-1 pt-1">
                    {bundle.items.map(it => {
                      const prod = products.find(p => p.id === it.productId);
                      return (
                        <li key={it.productId} className="flex items-center gap-1.5">
                          <Check className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                          <span className="truncate">{it.quantity}× {prod?.name || it.productId}</span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                  <div>
                    <span className="text-lg font-black text-amber-600 dark:text-amber-400">{formatCurrency(bundle.bundlePrice)}</span>
                    <span className="text-xs text-slate-400 line-through ms-2">{formatCurrency(evalResult.originalPrice)}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleAddBundleToCart(bundle)}
                    className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs flex items-center gap-1.5"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    <span>{isAr ? 'أضف الباقة' : 'Add Bundle'}</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {featuredProducts.length > 0 && (
        <section id="featured" style={homeSectionStyle('featured', 5)} className="container mx-auto w-full px-4 sm:px-6 pt-12">
          <div className="mb-6">
            <span className="text-xs font-black text-amber-600 dark:text-amber-400 uppercase tracking-wider">{isAr ? 'اختياراتنا لكم' : 'Selected for You'}</span>
            <h2 className="text-xl sm:text-3xl font-black text-slate-900 dark:text-white mt-1">{isAr ? 'منتجات مميزة' : 'Featured Products'}</h2>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6">
            {featuredProducts.map((product, idx) => (
              <ProductCard
                key={`featured-${product.id}`}
                product={product}
                index={idx}
                cartQty={cart[product.id] || 0}
                promotions={promotions}
                cardStyle={storeDesign?.productCardStyle || 'luxury'}
                onAddToCart={handleAddToCart}
                onUpdateCartQty={handleUpdateCartQty}
                onQuickView={setQuickViewProduct}
              />
            ))}
          </div>
        </section>
      )}

      {/* ============================================================== */}
      {/* 4. SHOWROOM PRODUCTS CATALOG SECTION                           */}
      {/* ============================================================== */}
      <main id="catalog" style={homeSectionStyle('catalog', 6)} className="container mx-auto px-4 sm:px-6 py-12 sm:py-16">
        
        {/* Category tiles (real product photos, counts, same filter state) */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4 mb-6" role="tablist" aria-label={isAr ? 'التصنيفات' : 'Categories'}>
          {[['all', activeProducts.length] as [string, number], ...categoryStats].map(([cat, count]) => {
            const pool = cat === 'all' ? activeProducts : activeProducts.filter(p => p.category === cat);
            const img = (pool.find(p => p.imageUrl && (Number(p.stock) || 0) > 0) || pool.find(p => p.imageUrl))?.imageUrl;
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedCategory(cat)}
                className={`relative overflow-hidden rounded-2xl h-24 sm:h-28 text-start p-3 sm:p-4 flex items-end transition active:scale-[0.98] ${active ? 'ring-2 ring-amber-500 shadow-lg shadow-amber-500/20' : 'ring-1 ring-slate-200 dark:ring-slate-800 hover:ring-amber-500/50'}`}
                style={{ backgroundColor: accentColor, backgroundImage: img ? `linear-gradient(90deg, ${accentColor}e6 0%, ${accentColor}40 100%), url("${String(img).replace(/"/g, '%22')}")` : undefined, backgroundSize: 'cover', backgroundPosition: 'center' }}
              >
                <span className="text-white font-black text-sm sm:text-base leading-tight">
                  {cat === 'all' ? (isAr ? 'جميع المنتجات' : 'All Products') : translateStoreCategory(cat, isAr)}
                </span>
                <span className={`absolute top-2.5 end-2.5 text-[10px] font-black px-2 py-0.5 rounded-full ${active ? 'bg-amber-500 text-slate-950' : 'bg-white/90 text-slate-700'}`}>{count}</span>
              </button>
            );
          })}
        </div>

        {/* Delivery / warranty banner */}
        <div className="mb-8 rounded-2xl bg-gradient-to-l from-amber-400 to-amber-500 text-slate-950 px-5 py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 font-black text-sm sm:text-lg">
            <Truck className="w-5 h-5 shrink-0" />
            <span>{isAr ? (storeDesign?.deliveryTextAr || 'توصيل مجاني لجميع مناطق البحرين') : (storeDesign?.deliveryTextEn || 'Free delivery across all of Bahrain')} · {isAr ? (storeDesign?.warrantyTextAr || 'ضمان معتمد') : (storeDesign?.warrantyTextEn || 'Official warranty')}</span>
          </div>
          <a
            href="https://wa.me/973[رقم الهاتف]"
            target="_blank"
            rel="noreferrer"
            className="min-h-[40px] px-4 rounded-xl bg-slate-950 text-white text-xs font-bold inline-flex items-center gap-2 hover:bg-slate-800 transition"
          >
            <MessageCircle className="w-4 h-4" />
            <span>{isAr ? 'تواصل معنا عبر واتساب' : 'Chat on WhatsApp'}</span>
          </a>
        </div>

        {/* Section Header + Search / Sort / Stock Filter */}
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-end gap-5 mb-8 pb-6 border-b border-slate-200 dark:border-slate-800">
          <div>
            <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400 font-bold text-xs uppercase tracking-wider mb-1">
              <Package className="w-4 h-4" />
              <span>{isAr ? 'المتجر المباشر — أسعار وتوفر فوري' : 'Live Store — Real-Time Stock & Prices'}</span>
            </div>
            <h2 className="text-2xl sm:text-4xl font-black text-slate-900 dark:text-white">
              {isAr ? 'تشكيلة الأجهزة وتجهيزات المطابخ' : 'Showroom Collection'}
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              {isAr
                ? `يتم عرض ${visibleProducts.length} من أصل ${filteredProducts.length} منتج`
                : `Showing ${visibleProducts.length} of ${filteredProducts.length} products`}
            </p>
          </div>

          {/* Search + Sort + In-Stock Filter */}
          <div className="w-full lg:w-auto flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            {/* Search Box */}
            <div className="relative sm:w-72">
              <Search className="w-4 h-4 absolute top-1/2 -translate-y-1/2 left-3 rtl:left-auto rtl:right-3 text-slate-400" />
              <input
                id="store-search"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={isAr ? "ابحث باسم المنتج أو الكود..." : "Search by product name or SKU..."}
                className="w-full pl-9 pr-8 rtl:pl-8 rtl:pr-9 py-2.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-2xl text-xs font-medium focus:ring-2 focus:ring-amber-400 outline-none text-slate-900 dark:text-white"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label={isAr ? 'مسح البحث' : 'Clear search'}
                  className="absolute top-1/2 -translate-y-1/2 right-2.5 rtl:right-auto rtl:left-2.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Sort Dropdown */}
            <div className="relative">
              <ArrowUpDown className="w-3.5 h-3.5 absolute top-1/2 -translate-y-1/2 left-3 rtl:left-auto rtl:right-3 text-slate-400 pointer-events-none" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                aria-label={isAr ? 'ترتيب المنتجات' : 'Sort products'}
                className="w-full sm:w-auto pl-8 pr-8 rtl:pl-8 rtl:pr-8 py-2.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-2xl text-xs font-bold text-slate-700 dark:text-slate-200 focus:ring-2 focus:ring-amber-400 outline-none cursor-pointer"
              >
                <option value="stock-first">{isAr ? 'المتوفر أولاً' : 'In Stock First'}</option>
                <option value="price-asc">{isAr ? 'السعر: الأقل للأعلى' : 'Price: Low to High'}</option>
                <option value="price-desc">{isAr ? 'السعر: الأعلى للأقل' : 'Price: High to Low'}</option>
                <option value="featured">{isAr ? 'الترتيب الافتراضي' : 'Default Order'}</option>
              </select>
            </div>

            {/* In-Stock Toggle Chip */}
            <button
              type="button"
              onClick={() => setOnlyInStock(v => !v)}
              className={`min-w-[44px] min-h-[44px] px-3.5 py-2.5 rounded-2xl text-xs font-bold border transition flex items-center justify-center gap-1.5 shrink-0 ${
                onlyInStock
                  ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-700 dark:text-emerald-300'
                  : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-amber-500/40'
              }`}
            >
              {onlyInStock && <Check className="w-3.5 h-3.5" />}
              <span>{isAr ? 'المتوفر فقط' : 'In Stock Only'}</span>
            </button>
          </div>
        </div>

        {/* Product Grid */}
        {isLoading && activeProducts.length === 0 ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6 animate-pulse" aria-busy="true">
            {[0, 1, 2, 3, 4, 5, 6, 7].map((idx) => (
              <div key={idx} className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-3xl overflow-hidden p-3 space-y-3">
                <div className="aspect-4/3 rounded-2xl bg-slate-200 dark:bg-slate-800" />
                <div className="h-4 w-3/4 rounded-lg bg-slate-200 dark:bg-slate-800" />
                <div className="h-3 w-1/3 rounded-lg bg-slate-200/80 dark:bg-slate-800/80" />
                <div className="pt-2 flex items-center justify-between">
                  <div className="h-6 w-24 rounded-lg bg-slate-200 dark:bg-slate-800" />
                  <div className="h-10 w-24 rounded-xl bg-slate-200 dark:bg-slate-800" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="py-20 text-center bg-white dark:bg-slate-900 rounded-3xl border border-dashed border-slate-300 dark:border-slate-800 p-8">
            <Package className="w-12 h-12 mx-auto text-slate-300 mb-3" />
            <h3 className="text-base font-bold text-slate-800 dark:text-white mb-1">
              {isAr ? 'لم يتم العثور على نتائج مطابقة' : 'No matching products found'}
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              {isAr ? 'جرب البحث بكلمة أخرى أو قم بإلغاء التصفية' : 'Try searching another keyword or clearing the filter'}
            </p>
            <button
              type="button"
              onClick={() => { setSelectedCategory('all'); setSearchQuery(''); setOnlyInStock(false); }}
              className="min-w-[44px] min-h-[44px] px-4 py-2 rounded-xl bg-amber-500 text-slate-950 font-bold text-xs"
            >
              {isAr ? 'إعادة ضبط البحث' : 'Reset Filters'}
            </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6">
              {visibleProducts.map((product, idx) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  index={idx}
                  cartQty={cart[product.id] || 0}
                  promotions={promotions}
                  cardStyle={storeDesign?.productCardStyle || 'luxury'}
                  onAddToCart={handleAddToCart}
                  onUpdateCartQty={handleUpdateCartQty}
                  onQuickView={setQuickViewProduct}
                />
              ))}
            </div>

            {/* Load More Button */}
            {remainingCount > 0 && (
              <div className="mt-10 text-center">
                <button
                  type="button"
                  onClick={() => setVisibleCount(c => c + PAGE_SIZE)}
                  className="inline-flex items-center gap-2 px-7 py-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:border-amber-500 text-slate-800 dark:text-white font-black text-xs sm:text-sm shadow-sm hover:shadow-md transition"
                >
                  <span>
                    {isAr
                      ? `عرض المزيد من المنتجات (متبقي ${remainingCount})`
                      : `Load More Products (${remainingCount} remaining)`}
                  </span>
                  <ChevronDown className="w-4 h-4 text-amber-500" />
                </button>
              </div>
            )}
          </>
        )}
      </main>
      </div>

      {/* ============================================================== */}
      {/* 5. COMPACT SHOWROOM FOOTER & LOCATION INFO (CUSTOMER-ONLY)     */}
      {/* ============================================================== */}
      <footer id="contact" style={{ backgroundColor: accentColor }} className="bg-slate-950 text-white pt-8 sm:pt-9 pb-36 sm:pb-24 border-t border-slate-900">
        <div className="container mx-auto px-5 grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
          
          <div className="md:col-span-5 space-y-2">
            <Logo className="h-8 w-auto justify-start" showText={true} textColorClass="text-white" />
            <p className="text-sm text-slate-400 leading-relaxed max-w-sm">
              {isAr
                ? storeDesign?.footerAboutAr || 'متجرنا — أحدث أجهزة البلت إن وأحواض النانو وإكسسوارات المطابخ الفاخرة في مملكة البحرين.'
                : storeDesign?.footerAboutEn || 'Your Company — Premium built-in appliances, nano sinks, and kitchen accessories in Bahrain.'}
            </p>
          </div>

          <div className="md:col-span-4 space-y-1.5">
            <h4 className="text-xs font-black tracking-wider uppercase text-amber-400">
              {isAr ? 'موقع المعرض والتواصل' : 'Location & Contact'}
            </h4>
            <div className="space-y-1.5 text-sm text-slate-300">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-amber-500 shrink-0" />
                <span>{isAr ? activeStoreConfig.addressAr : activeStoreConfig.addressEn}</span>
              </div>
              <div className="flex items-center gap-2">
                <Phone className="w-4 h-4 text-amber-500 shrink-0" />
                <span dir="ltr" className="inline-flex flex-wrap items-center gap-x-2">
                  {String(activeStoreConfig.phone || '').split(/[\/،,;]+/).map(p => p.trim()).filter(Boolean).map((p, i) => {
                    const digits = p.replace(/[^\d+]/g, '');
                    const tel = digits.startsWith('+') ? digits : (digits.length === 8 ? `+973${digits}` : `+${digits}`);
                    return (
                      <a key={`${p}-${i}`} href={`tel:${tel}`} className="min-h-[44px] inline-flex items-center hover:text-amber-400 transition">
                        {p}
                      </a>
                    );
                  })}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <MessageCircle className="w-4 h-4 text-emerald-400 shrink-0" />
                <a 
                  href={`https://wa.me/${whatsappNumber}`} 
                  target="_blank" 
                  rel="noreferrer"
                  className="min-h-[44px] inline-flex items-center hover:text-amber-400 transition underline"
                >
                  {isAr ? 'محادثة مباشرة عبر واتساب' : 'Direct WhatsApp Chat'}
                </a>
              </div>
            </div>
          </div>

          <div className="md:col-span-3 space-y-2">
            <h4 className="text-xs font-black tracking-wider uppercase text-amber-400">
              {isAr ? 'ساعات العمل' : 'Showroom Hours'}
            </h4>
            <div className="flex items-start gap-2 text-sm text-slate-300">
              <Clock className="w-4 h-4 text-amber-500 shrink-0 mt-1" />
              <div>
                <p>{isAr ? activeStoreConfig.hoursWeekdayAr : activeStoreConfig.hoursWeekdayEn}</p>
                <p className="text-slate-400">{isAr ? activeStoreConfig.hoursFridayAr : activeStoreConfig.hoursFridayEn}</p>
              </div>
            </div>

            {!storefrontMode && (
              <button
                type="button"
                onClick={() => {
                  if (currentUser) {
                    setView("oms");
                  } else {
                    setIsLoginModalOpen(true);
                  }
                }}
                className="w-full min-h-[44px] py-2 px-3 rounded-xl bg-slate-900 border border-slate-800 text-white hover:border-amber-500/40 transition text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <KeyRound className="w-4 h-4 text-amber-400" />
                <span>{isAr ? 'العودة إلى لوحة التحكم' : 'Back to Dashboard'}</span>
              </button>
            )}
          </div>
        </div>

        <div className="container mx-auto px-5 mt-5 pt-4 border-t border-slate-900/90 space-y-3">
          {storePages.filter(p => p.published).length > 0 && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-300">
              {storePages.filter(p => p.published).map(pg => (
                <button
                  key={pg.id}
                  type="button"
                  onClick={() => setActiveCmsPage(pg)}
                  className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center px-1.5 hover:text-amber-400 transition cursor-pointer text-sm"
                >
                  {isAr ? pg.titleAr : pg.titleEn}
                </button>
              ))}
            </div>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-400">
            <p>&copy; {new Date().getFullYear()} {isAr ? `${activeStoreConfig.storeNameAr} — جميع الحقوق محفوظة` : `${activeStoreConfig.storeNameEn} — All rights reserved`}.</p>
          </div>
        </div>
      </footer>

      {/* CMS Page Reader Modal */}
      {activeCmsPage && (
        <div className="fixed inset-0 bg-slate-950/75 backdrop-blur-sm z-[80] flex items-center justify-center p-4" onClick={() => setActiveCmsPage(null)} role="dialog" aria-modal="true">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl max-w-2xl w-full max-h-[85vh] flex flex-col overflow-hidden" onClick={e => e.stopPropagation()} dir={isAr ? 'rtl' : 'ltr'}>
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                {isAr ? activeCmsPage.titleAr : activeCmsPage.titleEn}
              </h3>
              <button type="button" onClick={() => setActiveCmsPage(null)} className="min-w-[44px] min-h-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white" aria-label="Close">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line">
              {isAr ? activeCmsPage.contentAr : (activeCmsPage.contentEn || activeCmsPage.contentAr)}
            </div>
          </div>
        </div>
      )}

      {/* Floating WhatsApp Ask Button (positioned above mobile cart bar so it never overlaps cart or footer) */}
      <a
        href="https://wa.me/973[رقم الهاتف]?text=%D8%A7%D9%84%D8%B3%D9%84%D8%A7%D9%85%20%D8%B9%D9%84%D9%8A%D9%83%D9%85%20%D9%85%D9%88%D8%AF%D8%B1%D9%86%20%D9%87%D8%A7%D9%88%D8%B3%D8%8C%20%D8%A3%D9%88%D8%AF%20%D8%A7%D9%84%D8%A7%D8%B3%D8%AA%D9%81%D8%B3%D8%A7%D8%B1%20%D8%B9%D9%86%20%D8%A7%D9%84%D9%85%D9%86%D8%AA%D8%AC%D8%A7%D8%AA%20%D9%88%D8%A7%D9%84%D8%A3%D8%AC%D9%87%D8%B2%D8%A9"
        target="_blank"
        rel="noreferrer"
        className={`fixed left-4 sm:left-5 z-40 min-h-[44px] px-4 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-2xl flex items-center gap-2 border border-emerald-400/40 hover:scale-105 transition-all select-none ${
          cartItemCount > 0 ? 'bottom-[76px] sm:bottom-5' : 'bottom-4 sm:bottom-5'
        }`}
      >
        <span className="w-2 h-2 rounded-full bg-white animate-ping" />
        <MessageCircle className="w-4 h-4" />
        <span>{isAr ? storeDesign?.floatingAskLabelAr || 'اسأل' : storeDesign?.floatingAskLabelEn || 'Ask'}</span>
      </a>

      {/* Floating Cart Pill with Subtotal */}
      {cartItemCount > 0 && (
        <motion.button
          type="button"
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.97 }}
          onClick={() => setIsCartOpen(true)}
          className="fixed bottom-4 inset-x-4 sm:inset-x-auto sm:bottom-5 sm:right-5 min-h-[48px] bg-amber-500 hover:bg-amber-400 text-slate-950 px-5 py-3 rounded-2xl shadow-2xl flex items-center justify-center gap-2.5 z-40 font-black text-xs border border-amber-400"
        >
          <ShoppingBag className="w-4 h-4 shrink-0" />
          <span className="truncate">
            {isAr
              ? `السلة (${cartItemCount}) • ${formatCurrency(cartSubtotal)}`
              : `Cart (${cartItemCount}) • ${formatCurrency(cartSubtotal)}`}
          </span>
        </motion.button>
      )}

      {/* Modals */}
      {isCartOpen && <RequestCartModal cart={cart} onClose={() => setIsCartOpen(false)} onSubmit={handlePlaceOrder} setCart={setCart} />}
      {!storefrontMode && isLoginModalOpen && <LoginModal onClose={() => setIsLoginModalOpen(false)} onLoginSuccess={handleLoginSuccess} />}
      {quickViewProduct && <ProductQuickViewModal product={quickViewProduct} onClose={() => setQuickViewProduct(null)} onAddToCart={handleAddToCart} />}
      
      {toastInfo.message && <Toast key={toastInfo.key} message={toastInfo.message} onClose={() => setToastInfo({ message: "", key: 0 })} />}
    </div>
  );
};

export default WebsiteScreen;
