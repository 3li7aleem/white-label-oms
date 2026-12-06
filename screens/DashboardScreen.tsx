import React, { useMemo, useState } from 'react';
import { useAppContext } from '../contexts/AppContext';
import { useTranslation } from '../contexts/LanguageContext';
import { useSettings } from '../contexts/SettingsContext';
import { formatBahrainDate, getBahrainDateString } from '../lib/utils';
import { Order, Quotation, Delivery } from '../types';
import { 
  TrendingUp, 
  ShoppingCart, 
  FileSpreadsheet, 
  AlertTriangle, 
  Wrench, 
  Truck, 
  ArrowUpRight, 
  Plus, 
  CheckCircle2, 
  ChevronRight,
  ChevronDown,
  AlertCircle,
  Calendar,
  Printer,
  MessageCircle,
  UserCheck,
  X
} from 'lucide-react';
import { 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  Tooltip, 
  PieChart, 
  Pie, 
  Cell
} from 'recharts';
import { ChartContainer } from '../components/common/ChartContainer';
import PrintOrderModal from '../components/sales/PrintInvoiceModal';
import { PrintQuotationModal } from '../components/quotations/PrintQuotationModal';
import { shareInvoice } from '../lib/publicInvoiceShare';
import { cleanPhoneForWhatsApp } from '../lib/whatsappService';
import { formatArabicCount, translateStatusLabel, translateCategoryLabel } from '../lib/arabicHelpers';

const CHART_COLORS = ['#14213D', '#F59E0B', '#059669', '#3B82F6', '#8B5CF6', '#EC4899'];

const DashboardScreen: React.FC = () => {
  const { 
    orders = [], 
    products = [], 
    customers = [], 
    deliveries = [], 
    drivers = [],
    quotations = [], 
    repairs = [], 
    currentUser, 
    setActiveScreen, 
    setSelectedItemId,
    navigateWithFilter,
    updateDelivery
  } = useAppContext();

  const { formatCurrency, formatDate, language } = useTranslation();
  const { settings } = useSettings();
  const isAr = language === 'ar';

  const [isStockAccordionOpen, setIsStockAccordionOpen] = useState(true);
  const [isDriverModalOpen, setIsDriverModalOpen] = useState(false);
  const [selectedDriverByDelivery, setSelectedDriverByDelivery] = useState<Record<string, string>>({});
  const [assigningDeliveryId, setAssigningDeliveryId] = useState<string | null>(null);
  const [dashboardToast, setDashboardToast] = useState<string | null>(null);
  const [orderToPrint, setOrderToPrint] = useState<Order | null>(null);
  const [quotationToPrint, setQuotationToPrint] = useState<Quotation | null>(null);

  const showToast = (msg: string) => {
    setDashboardToast(msg);
    setTimeout(() => setDashboardToast(null), 4000);
  };

  // --- Real Operational KPIs Calculation ---
  const todayDateString = new Date().toDateString();

  // 1. Today's Sales (local timezone safe)
  const todayOrders = useMemo(() =>
    orders.filter(o => {
      if (!o.date || o.status === 'Cancelled' || o.status === 'Pending') return false;
      const d = new Date(o.date);
      return !isNaN(d.getTime()) && d.toDateString() === todayDateString;
    }),
    [orders, todayDateString]
  );
  const todayRevenue = useMemo(() => 
    todayOrders.reduce((sum, o) => sum + (o.total || 0), 0),
    [todayOrders]
  );

  // 2. Open Orders (Pending / Processing)
  const openOrders = useMemo(() => 
    orders.filter(o => o.status === 'Pending' || o.status === 'Processing'),
    [orders]
  );

  // 3. Pending Quotations
  const pendingQuotations = useMemo(() => 
    quotations.filter(q => q.status === 'Sent' || q.status === 'Draft'),
    [quotations]
  );

  // 4. Low Stock Products (critical out-of-stock sorted first)
  const lowStockProducts = useMemo(() => 
    products
      .filter(p => (p.stock || 0) <= (p.lowStockThreshold ?? 5) && p.status !== 'Inactive')
      .sort((a, b) => (a.stock || 0) - (b.stock || 0)),
    [products]
  );
  const outOfStockProducts = useMemo(() => 
    products.filter(p => (p.stock || 0) <= 0 && p.status !== 'Inactive'),
    [products]
  );

  // 5. Open Maintenance / Repairs
  const openRepairs = useMemo(() => 
    repairs.filter(r => r.status !== 'Delivered' && r.status !== 'Cancelled'),
    [repairs]
  );

  // 6. Pending Deliveries
  const pendingDeliveries = useMemo(() => 
    deliveries.filter(d => d.status === 'Pending' || d.status === 'Out for Delivery'),
    [deliveries]
  );
  const unassignedPendingDeliveries = useMemo(
    () => deliveries.filter(d => d.status === 'Pending'),
    [deliveries]
  );

  // --- Recent Operations Combined List ---
  const recentOperations = useMemo(() => {
    const list: Array<{
      id: string;
      orderNumber: string;
      type: 'order' | 'quotation';
      customerName: string;
      customerPhone?: string;
      date: string;
      amount: number;
      status: string;
      raw: Order | Quotation;
    }> = [];

    orders.slice(0, 15).forEach(o => {
      const cust = customers.find(c => c.id === o.customerId);
      const named = o.customerName && o.customerName.trim() && o.customerName !== 'عميل نقدي' && o.customerName !== 'Cash Customer'
        ? o.customerName
        : (cust?.name || o.customerName);
      list.push({
        id: o.id,
        orderNumber: o.orderNumber || o.id.slice(0, 8),
        type: 'order',
        customerName: named || (isAr ? 'عميل نقدي' : 'Cash Customer'),
        customerPhone: o.customerPhone || cust?.phone,
        date: o.date,
        amount: o.total || 0,
        status: o.status,
        raw: o
      });
    });

    quotations.slice(0, 8).forEach(q => {
      const cust = customers.find(c => c.id === q.customerId);
      list.push({
        id: q.id,
        orderNumber: (q as any).quoteNumber || q.quotationNumber || q.id.slice(0, 8),
        type: 'quotation',
        customerName: q.customerName || cust?.name || (isAr ? 'عرض سعر' : 'Quotation'),
        customerPhone: q.customerPhone || cust?.phone,
        date: (q as any).issueDate || q.date || q.createdAt || new Date().toISOString(),
        amount: (q as any).totalAmount ?? q.total ?? 0,
        status: q.status,
        raw: q
      });
    });

    list.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    return list.slice(0, 7);
  }, [orders, quotations, customers, isAr]);

  const handleQuickWhatsApp = async (op: typeof recentOperations[number]) => {
    const cleanPhone = cleanPhoneForWhatsApp(op.customerPhone || '');
    if (op.type === 'order') {
      const order = op.raw as Order;
      const invoiceUrl = await shareInvoice(order, products);
      const message = isAr
        ? `مرحباً ${op.customerName}،\nيسرّ متجرنا مشاركة فاتورتك رقم *${op.orderNumber}* بمبلغ *${formatCurrency(op.amount)}*.\n🔗 رابط الفاتورة والضمان: ${invoiceUrl}`
        : `Hello ${op.customerName},\nYour Company invoice *#${op.orderNumber}* total *${formatCurrency(op.amount)}*.\n🔗 Verified Invoice: ${invoiceUrl}`;
      const url = cleanPhone ? `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}` : `https://wa.me/?text=${encodeURIComponent(message)}`;
      window.open(url, '_blank');
      return;
    }

    const q = op.raw as Quotation;
    const message = isAr
      ? `السلام عليكم ${op.customerName}،\nتفاصيل عرض السعر رقم *${op.orderNumber}* من متجرنا بقيمة *${formatCurrency(op.amount)}*.`
      : `Hello ${op.customerName},\nQuotation *#${op.orderNumber}* from Your Company total *${formatCurrency(op.amount)}*.`;
    const url = cleanPhone ? `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}` : `https://wa.me/?text=${encodeURIComponent(message)}`;
    window.open(url, '_blank');
  };

  const handleQuickAssignDriver = async (delivery: Delivery) => {
    const driverId = selectedDriverByDelivery[delivery.id] || delivery.driverId || drivers[0]?.id;
    if (!driverId) {
      alert(isAr ? 'يرجى إضافة سائق في قسم التوصيل أولاً أو اختيار مندوب.' : 'Please select or add a driver first.');
      return;
    }
    try {
      setAssigningDeliveryId(delivery.id);
      await updateDelivery(delivery.id, { driverId, status: 'Out for Delivery' });
      const driverName = drivers.find(d => d.id === driverId)?.name || '';
      showToast(isAr ? `تم تعيين المندوب (${driverName}) وخرجت الشحنة للتوصيل.` : `Assigned driver (${driverName}) — out for delivery.`);
    } catch (err: any) {
      alert(err?.message || (isAr ? 'تعذر تعيين المندوب' : 'Failed to assign driver'));
    } finally {
      setAssigningDeliveryId(null);
    }
  };

  // --- Real Sales Trend Data for Recharts ---
  const salesChartData = useMemo(() => {
    const dailyMap: { [date: string]: number } = {};
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const ds = getBahrainDateString(d);
      dailyMap[ds] = 0;
    }

    orders.forEach(o => {
      if (o.status !== 'Cancelled' && o.status !== 'Pending' && o.date) {
        const ds = getBahrainDateString(new Date(o.date));
        if (dailyMap[ds] !== undefined) {
          dailyMap[ds] += o.total || 0;
        }
      }
    });

    return Object.entries(dailyMap).map(([date, amount]) => {
      const dObj = new Date(date);
      const label = formatBahrainDate(dObj, isAr ? 'ar-BH' : 'en-GB', { weekday: 'short', day: 'numeric' });
      return {
        date,
        label,
        amount: Number(amount.toFixed(3))
      };
    });
  }, [orders, isAr]);

  // --- Category Breakdown Data ---
  const categoryData = useMemo(() => {
    const map: { [cat: string]: number } = {};
    products.forEach(p => {
      if ((p as any).status !== 'Archived') {
        const cat = translateCategoryLabel(p.category || '', isAr);
        map[cat] = (map[cat] || 0) + 1;
      }
    });
    return Object.entries(map).map(([name, value]) => ({ name, value })).slice(0, 5);
  }, [products, isAr]);

  // Today Date Formatted
  const currentDateFormatted = useMemo(() => {
    const now = new Date();
    return formatBahrainDate(now, isAr ? 'ar-BH' : 'en-GB', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  }, [isAr]);

  return (
    <div className="mobile-tap-targets space-y-6 md:space-y-8 animate-fade-in" dir={isAr ? 'rtl' : 'ltr'}>
      
      {/* ============================================================== */}
      {/* 1. OPERATIONAL HEADER & FAST ACTIONS                           */}
      {/* ============================================================== */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <h2 className="text-lg md:text-xl font-bold text-slate-900 dark:text-white">
              {isAr 
                ? `مرحباً بك، ${currentUser?.name || 'المدير العام'} 👋`
                : `Welcome, ${currentUser?.name || 'General Manager'} 👋`}
            </h2>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/30">
              {currentUser?.role || 'Admin'}
            </span>
          </div>
          <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
            <span className="flex items-center gap-1.5 font-medium">
              <Calendar className="w-3.5 h-3.5 text-slate-400" />
              <span>{currentDateFormatted}</span>
            </span>
            <span>•</span>
            <span className="text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              <span>{isAr ? 'النظام جاهز ومحدث' : 'System Ready & Operational'}</span>
            </span>
          </div>
        </div>

        {/* Quick Operational Actions */}
        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          <button
            type="button"
            onClick={() => setActiveScreen('pos')}
            className="flex-1 md:flex-initial px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white dark:bg-amber-500 dark:hover:bg-amber-400 dark:text-slate-950 font-bold text-xs shadow-xs transition flex items-center justify-center gap-1.5"
          >
            <ShoppingCart className="w-4 h-4" />
            <span>{isAr ? 'فاتورة كاشير جديدة' : 'New POS Sale'}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveScreen('quotations')}
            className="flex-1 md:flex-initial px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-xs border border-slate-200 dark:border-slate-700 transition flex items-center justify-center gap-1.5"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-amber-500" />
            <span>{isAr ? 'عرض سعر جديد' : 'New Quotation'}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveScreen('inventory')}
            className="px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-xs border border-slate-200 dark:border-slate-700 transition flex items-center justify-center gap-1.5"
            title={isAr ? 'إدارة المخزون' : 'Manage Inventory'}
          >
            <Plus className="w-3.5 h-3.5 text-slate-500" />
            <span>{isAr ? 'إضافة صنف' : 'Add Product'}</span>
          </button>
        </div>
      </div>

      {dashboardToast && (
        <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-bold text-emerald-800 dark:text-emerald-200 flex items-center justify-between gap-2 shadow-xs">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{dashboardToast}</span>
          </div>
          <button type="button" onClick={() => setDashboardToast(null)} className="text-emerald-600 hover:text-emerald-800">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ============================================================== */}
      {/* 2. OPERATIONAL KPI METRIC CARDS (6 CLICKABLE FILTERED CARDS)   */}
      {/* ============================================================== */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3 sm:gap-4">
        
        {/* Card 1: Today's Sales */}
        <button
          type="button"
          onClick={() => navigateWithFilter('orders', 'Completed')}
          className="group text-start bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs hover:border-amber-500/60 hover:-translate-y-0.5 transition cursor-pointer flex flex-col justify-between"
        >
          <div className="flex items-center justify-between mb-2 w-full">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
              {isAr ? 'مبيعات اليوم' : "Today's Sales"}
            </span>
            <div className="w-7 h-7 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="w-full">
            <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white tracking-tight">
              {formatCurrency(todayRevenue)}
            </h3>
            <p className="text-[10px] text-slate-400 mt-0.5 flex items-center justify-between gap-1">
              <span>
                {isAr
                  ? formatArabicCount(todayOrders.length, 'عملية مكتملة', 'عمليتان مكتملتان', 'عمليات مكتملة')
                  : `${todayOrders.length} completed orders`}
              </span>
              <ArrowUpRight className="w-3 h-3 opacity-0 group-hover:opacity-100 text-amber-500 transition shrink-0" />
            </p>
          </div>
        </button>

        {/* Card 2: Open Orders */}
        <button
          type="button"
          onClick={() => navigateWithFilter('orders', 'Pending')}
          className="group text-start bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs hover:border-amber-500/60 hover:-translate-y-0.5 transition cursor-pointer flex flex-col justify-between"
        >
          <div className="flex items-center justify-between mb-2 w-full">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
              {isAr ? 'طلبات مفتوحة' : 'Open Orders'}
            </span>
            <div className="w-7 h-7 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <ShoppingCart className="w-4 h-4" />
            </div>
          </div>
          <div className="w-full">
            <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white tracking-tight">
              {openOrders.length}
            </h3>
            <p className="text-[10px] text-slate-400 mt-0.5 flex items-center justify-between gap-1">
              <span>{isAr ? 'قيد التجهيز والدفع' : 'Pending fulfillment'}</span>
              <ArrowUpRight className="w-3 h-3 opacity-0 group-hover:opacity-100 text-amber-500 transition shrink-0" />
            </p>
          </div>
        </button>

        {/* Card 3: Pending Quotations */}
        <button
          type="button"
          onClick={() => navigateWithFilter('quotations', 'PendingQuotes')}
          className="group text-start bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs hover:border-amber-500/60 hover:-translate-y-0.5 transition cursor-pointer flex flex-col justify-between"
        >
          <div className="flex items-center justify-between mb-2 w-full">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
              {isAr ? 'عروض أسعار معلقة' : 'Pending Quotes'}
            </span>
            <div className="w-7 h-7 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <FileSpreadsheet className="w-4 h-4" />
            </div>
          </div>
          <div className="w-full">
            <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white tracking-tight">
              {pendingQuotations.length}
            </h3>
            <p className="text-[10px] text-slate-400 mt-0.5 flex items-center justify-between gap-1">
              <span>{isAr ? 'بانتظار تأكيد العميل' : 'Awaiting confirmation'}</span>
              <ArrowUpRight className="w-3 h-3 opacity-0 group-hover:opacity-100 text-amber-500 transition shrink-0" />
            </p>
          </div>
        </button>

        {/* Card 4: Low Stock Alert */}
        <button
          type="button"
          onClick={() => navigateWithFilter('inventory', outOfStockProducts.length > 0 ? 'out_of_stock' : 'low_stock')}
          className="group text-start bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs hover:border-amber-500/60 hover:-translate-y-0.5 transition cursor-pointer flex flex-col justify-between"
        >
          <div className="flex items-center justify-between mb-2 w-full">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
              {isAr ? 'مخزون منخفض' : 'Low Stock'}
            </span>
            <div className={`w-7 h-7 rounded-lg flex items-center justify-center ${
              lowStockProducts.length > 0 
                ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400' 
                : 'bg-slate-100 text-slate-500 dark:bg-slate-800'
            }`}>
              <AlertTriangle className="w-4 h-4" />
            </div>
          </div>
          <div className="w-full">
            <h3 className={`text-base sm:text-lg font-black tracking-tight ${lowStockProducts.length > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-900 dark:text-white'}`}>
              {lowStockProducts.length}
            </h3>
            <p className="text-[10px] text-slate-400 mt-0.5 flex items-center justify-between gap-1">
              <span>
                {outOfStockProducts.length > 0
                  ? (isAr
                      ? formatArabicCount(outOfStockProducts.length, 'صنف نفد بالكامل', 'صنفان نفدا بالكامل', 'أصناف نفدت بالكامل', 'صنفاً نفد بالكامل')
                      : `${outOfStockProducts.length} out of stock`)
                  : (isAr ? 'تحت الحد الأدنى' : 'Below threshold')}
              </span>
              <ArrowUpRight className="w-3 h-3 opacity-0 group-hover:opacity-100 text-amber-500 transition shrink-0" />
            </p>
          </div>
        </button>

        {/* Card 5: Open Repairs */}
        <button
          type="button"
          onClick={() => navigateWithFilter('maintenance', 'Pending')}
          className="group text-start bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs hover:border-amber-500/60 hover:-translate-y-0.5 transition cursor-pointer flex flex-col justify-between"
        >
          <div className="flex items-center justify-between mb-2 w-full">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
              {isAr ? 'أوامر الصيانة' : 'Active Repairs'}
            </span>
            <div className="w-7 h-7 rounded-lg bg-purple-500/10 text-purple-600 dark:text-purple-400 flex items-center justify-center">
              <Wrench className="w-4 h-4" />
            </div>
          </div>
          <div className="w-full">
            <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white tracking-tight">
              {openRepairs.length}
            </h3>
            <p className="text-[10px] text-slate-400 mt-0.5 flex items-center justify-between gap-1">
              <span>{isAr ? 'قيد الفحص والإصلاح' : 'In workshop/check'}</span>
              <ArrowUpRight className="w-3 h-3 opacity-0 group-hover:opacity-100 text-amber-500 transition shrink-0" />
            </p>
          </div>
        </button>

        {/* Card 6: Pending Deliveries */}
        <button
          type="button"
          onClick={() => navigateWithFilter('delivery', 'Pending')}
          className="group text-start bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs hover:border-amber-500/60 hover:-translate-y-0.5 transition cursor-pointer flex flex-col justify-between"
        >
          <div className="flex items-center justify-between mb-2 w-full">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
              {isAr ? 'شحنات معلقة' : 'Dispatches'}
            </span>
            <div className="w-7 h-7 rounded-lg bg-sky-500/10 text-sky-600 dark:text-sky-400 flex items-center justify-center">
              <Truck className="w-4 h-4" />
            </div>
          </div>
          <div className="w-full">
            <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white tracking-tight">
              {pendingDeliveries.length}
            </h3>
            <p className="text-[10px] text-slate-400 mt-0.5 flex items-center justify-between gap-1">
              <span>{isAr ? 'جاهزة لخروج المندوب' : 'Ready for delivery'}</span>
              <ArrowUpRight className="w-3 h-3 opacity-0 group-hover:opacity-100 text-amber-500 transition shrink-0" />
            </p>
          </div>
        </button>

      </div>

      {/* ============================================================== */}
      {/* 3. ACTIVITY & OPERATIONAL ACTIONS (2 COLS)                     */}
      {/* ============================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        
        {/* Left (8 cols): Recent Operations Table */}
        <div className="lg:col-span-8 min-w-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                {isAr ? 'آخر العمليات والفواتير' : 'Recent Operations & Invoices'}
              </h3>
              <p className="text-[11px] text-slate-400">
                {isAr ? 'أحدث حركات المبيعات وعروض الأسعار في النظام' : 'Latest sales orders & quotations logged'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveScreen('orders')}
              className="min-h-[44px] px-2 text-xs font-bold text-amber-600 dark:text-amber-400 hover:underline flex items-center gap-1"
            >
              <span>{isAr ? 'عرض الكل' : 'View All'}</span>
              <ChevronRight className="w-3.5 h-3.5 rtl:rotate-180" />
            </button>
          </div>

          {recentOperations.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400">
              {isAr ? 'لا توجد عمليات مسجلة حتى الآن.' : 'No recent operations recorded.'}
            </div>
          ) : (
            <>
              {/* Mobile Card View (< md): Full visibility of Amount ("المبلغ") & all fields with zero horizontal clipping */}
              <div className="md:hidden space-y-2.5">
                {recentOperations.map((op) => (
                  <div
                    key={`m-${op.type}-${op.id}`}
                    className="p-3.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono text-xs font-black text-slate-900 dark:text-white truncate">
                          {op.orderNumber}
                        </span>
                        <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold shrink-0 ${
                          op.type === 'order'
                            ? 'bg-blue-500/10 text-blue-600 dark:text-blue-400'
                            : 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
                        }`}>
                          {op.type === 'order' ? (isAr ? 'فاتورة' : 'Order') : (isAr ? 'عرض سعر' : 'Quote')}
                        </span>
                      </div>
                      <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold shrink-0 ${
                        op.status === 'Delivered' || op.status === 'Completed' || op.status === 'Accepted'
                          ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                          : op.status === 'Pending' || op.status === 'Sent' || op.status === 'Draft'
                          ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
                          : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                      }`}>
                        {translateStatusLabel(op.status, isAr)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <div className="font-bold text-slate-800 dark:text-slate-100 truncate">{op.customerName}</div>
                        <div className="text-[11px] text-slate-400">{formatDate(op.date)}</div>
                      </div>
                      <div className="text-end shrink-0">
                        <div className="text-[10px] font-bold text-slate-400">{isAr ? 'المبلغ' : 'Amount'}</div>
                        <div className="font-mono font-black text-sm text-slate-900 dark:text-white">
                          {formatCurrency(op.amount)}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-1 pt-1.5 border-t border-slate-200/70 dark:border-slate-700/60">
                      <button
                        type="button"
                        onClick={() => {
                          if (op.type === 'order') setOrderToPrint(op.raw as Order);
                          else setQuotationToPrint(op.raw as Quotation);
                        }}
                        className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700 transition"
                        aria-label={isAr ? 'طباعة / PDF' : 'Print / PDF'}
                      >
                        <Printer className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleQuickWhatsApp(op)}
                        className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition"
                        aria-label={isAr ? 'إرسال عبر واتساب' : 'Send via WhatsApp'}
                      >
                        <MessageCircle className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedItemId(op.id);
                          setActiveScreen(op.type === 'order' ? 'orders' : 'quotations');
                        }}
                        className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:text-amber-600 hover:bg-slate-200/70 dark:hover:bg-slate-700 transition"
                        aria-label={isAr ? 'فتح التفاصيل' : 'Open details'}
                      >
                        <ArrowUpRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop & Tablet Table View */}
              <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-start text-xs">
                <thead>
                  <tr className="text-slate-400 border-b border-slate-100 dark:border-slate-800 pb-2">
                    <th className="font-semibold text-start pb-2.5">{isAr ? 'رقم العملية' : 'Ref #'}</th>
                    <th className="font-semibold text-start pb-2.5">{isAr ? 'النوع' : 'Type'}</th>
                    <th className="font-semibold text-start pb-2.5">{isAr ? 'العميل' : 'Customer'}</th>
                    <th className="font-semibold text-start pb-2.5">{isAr ? 'التاريخ' : 'Date'}</th>
                    <th className="font-semibold text-start pb-2.5">{isAr ? 'المبلغ' : 'Amount'}</th>
                    <th className="font-semibold text-start pb-2.5">{isAr ? 'الحالة' : 'Status'}</th>
                    <th className="font-semibold text-end pb-2.5">{isAr ? 'إجراء' : 'Action'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                  {recentOperations.map((op) => (
                    <tr key={`${op.type}-${op.id}`} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition">
                      <td className="py-2.5 font-mono font-bold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                        {op.orderNumber}
                      </td>
                      <td className="py-2.5 whitespace-nowrap">
                        <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                          op.type === 'order' 
                            ? 'bg-blue-500/10 text-blue-600 dark:text-blue-400' 
                            : 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
                        }`}>
                          {op.type === 'order' ? (isAr ? 'فاتورة' : 'Order') : (isAr ? 'عرض سعر' : 'Quote')}
                        </span>
                      </td>
                      <td className="py-2.5 font-medium text-slate-800 dark:text-slate-200 max-w-[150px]">
                        <div className="truncate">{op.customerName}</div>
                        {op.customerPhone && (
                          <div className="text-[10px] font-mono text-slate-400 truncate">{op.customerPhone}</div>
                        )}
                      </td>
                      <td className="py-2.5 text-slate-400 text-[11px] whitespace-nowrap">
                        {formatDate(op.date)}
                      </td>
                      <td className="py-2.5 font-bold text-slate-900 dark:text-white whitespace-nowrap font-mono">
                        {formatCurrency(op.amount)}
                      </td>
                      <td className="py-2.5 whitespace-nowrap">
                        <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                          op.status === 'Delivered' || op.status === 'Completed' || op.status === 'Accepted'
                            ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                            : op.status === 'Pending' || op.status === 'Sent' || op.status === 'Draft'
                            ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
                            : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                        }`}>
                          {translateStatusLabel(op.status, isAr)}
                        </span>
                      </td>
                      <td className="py-2.5 text-end whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              if (op.type === 'order') setOrderToPrint(op.raw as Order);
                              else setQuotationToPrint(op.raw as Quotation);
                            }}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-[#14213D] dark:hover:text-amber-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                            title={isAr ? 'طباعة / PDF' : 'Print / PDF'}
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleQuickWhatsApp(op)}
                            className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition cursor-pointer"
                            title={isAr ? 'إرسال عبر واتساب' : 'Send via WhatsApp'}
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setSelectedItemId(op.id);
                              setActiveScreen(op.type === 'order' ? 'orders' : 'quotations');
                            }}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-amber-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                            title={isAr ? 'فتح التفاصيل' : 'Open details'}
                          >
                            <ArrowUpRight className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            </>
          )}
        </div>

        {/* Right (4 cols): Urgent Tasks & Operational Alerts */}
        <div className="lg:col-span-4 min-w-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
              <AlertCircle className="w-4 h-4 text-amber-500" />
              <span>{isAr ? 'المهام والتنبيهات التشغيلية' : 'Action Items & Alerts'}</span>
            </h3>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-500">
              {lowStockProducts.length + pendingDeliveries.length + openRepairs.length}
            </span>
          </div>

          <div className="space-y-3">
            {/* Low Stock Items Accordion Alert (Top 3 + Direct Create PO button + View All) */}
            {lowStockProducts.length > 0 && (
              <div className="rounded-xl bg-rose-500/10 border border-rose-500/20 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setIsStockAccordionOpen(prev => !prev)}
                  className="w-full p-3 flex items-center justify-between hover:bg-rose-500/15 transition cursor-pointer"
                >
                  <span className="text-xs font-bold text-rose-700 dark:text-rose-400 flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>{isAr ? 'تنبيه مخزون حرج' : 'Critical Stock Alert'}</span>
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] font-black px-1.5 py-0.5 rounded-md bg-rose-600 text-white">
                      {lowStockProducts.length}
                    </span>
                    <ChevronDown className={`w-3.5 h-3.5 text-rose-600 transition-transform ${isStockAccordionOpen ? 'rotate-180' : ''}`} />
                  </div>
                </button>

                {isStockAccordionOpen && (
                  <div className="px-3 pb-3 space-y-2 border-t border-rose-500/15 pt-2">
                    {lowStockProducts.slice(0, 3).map(prod => (
                      <div
                        key={prod.id}
                        className="p-2 rounded-lg bg-white/85 dark:bg-slate-900/70 border border-rose-200/70 dark:border-rose-900/40 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-[11px] font-bold text-slate-900 dark:text-white truncate" title={prod.name}>
                            {prod.name}
                          </div>
                          <span className={`text-[10px] font-black ${prod.stock <= 0 ? 'text-rose-600' : 'text-amber-600'}`}>
                            {prod.stock <= 0
                              ? (isAr ? 'نفد بالكامل' : 'Out of Stock')
                              : (isAr ? `متبقي ${prod.stock} فقط` : `Only ${prod.stock} left`)}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            navigateWithFilter('purchaseOrders', 'create_po', {
                              productId: prod.id,
                              supplierId: prod.supplierId || '',
                              quantity: Math.max(10, (prod.lowStockThreshold || 10) * 2),
                              purchasePrice: prod.purchasePrice || 0,
                            });
                          }}
                          className="shrink-0 px-2.5 py-1.5 rounded-lg bg-[#14213D] hover:bg-[#1F2E4D] text-amber-400 text-[10px] font-bold transition shadow-2xs cursor-pointer"
                        >
                          {isAr ? 'إنشاء طلب شراء' : 'Create PO'}
                        </button>
                      </div>
                    ))}

                    <button
                      type="button"
                      onClick={() => navigateWithFilter('inventory', outOfStockProducts.length > 0 ? 'out_of_stock' : 'low_stock')}
                      className="w-full py-1.5 rounded-lg text-[11px] font-bold text-rose-700 dark:text-rose-300 bg-rose-500/10 hover:bg-rose-500/20 transition cursor-pointer"
                    >
                      {isAr ? `عرض الكل (${lowStockProducts.length})` : `View All (${lowStockProducts.length})`}
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Pending Deliveries Alert + Direct Driver Assign Modal trigger */}
            {pendingDeliveries.length > 0 && (
              <div className="p-3 rounded-xl bg-sky-500/10 border border-sky-500/20 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-sky-700 dark:text-sky-400 flex items-center gap-1.5">
                    <Truck className="w-3.5 h-3.5" />
                    <span>{isAr ? 'طلبات بانتظار خروج التوصيل' : 'Deliveries Awaiting Dispatch'}</span>
                  </span>
                  <span className="text-[10px] font-black px-1.5 py-0.5 rounded-md bg-sky-600 text-white">
                    {pendingDeliveries.length}
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-300">
                  {isAr ? 'تتطلب تعيين مندوب وتأكيد خروج الشحنة للعميل' : 'Require driver assignment & dispatch confirmation'}
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsDriverModalOpen(true)}
                    className="flex-1 py-1.5 px-2.5 rounded-lg bg-[#14213D] hover:bg-[#1F2E4D] text-amber-400 text-[11px] font-bold flex items-center justify-center gap-1.5 transition cursor-pointer"
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    <span>{isAr ? 'تعيين مندوب' : 'Assign Driver'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateWithFilter('delivery', 'Pending')}
                    className="py-1.5 px-2.5 rounded-lg bg-white/80 dark:bg-slate-800 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800 text-[11px] font-bold hover:bg-white transition cursor-pointer"
                  >
                    {isAr ? 'عرض الشحنات' : 'View'}
                  </button>
                </div>
              </div>
            )}

            {/* Active Repairs Alert */}
            {openRepairs.length > 0 && (
              <div 
                onClick={() => navigateWithFilter('maintenance', 'Pending')}
                className="p-3 rounded-xl bg-purple-500/10 border border-purple-500/20 hover:border-purple-500/40 transition cursor-pointer"
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-bold text-purple-700 dark:text-purple-400 flex items-center gap-1.5">
                    <Wrench className="w-3.5 h-3.5" />
                    <span>{isAr ? 'أجهزة بالصيانة قيد المتابعة' : 'Repairs in Progress'}</span>
                  </span>
                  <span className="text-[10px] font-black px-1.5 py-0.5 rounded-md bg-purple-600 text-white">
                    {openRepairs.length}
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-300">
                  {isAr ? 'يرجى مراجعة حالة فحص قطع الغيار والضمان' : 'Review warranty diagnostics & parts'}
                </p>
              </div>
            )}

            {/* All clear state */}
            {lowStockProducts.length === 0 && pendingDeliveries.length === 0 && openRepairs.length === 0 && (
              <div className="p-6 text-center text-xs text-slate-400 space-y-1">
                <CheckCircle2 className="w-6 h-6 text-emerald-500 mx-auto" />
                <p className="font-bold text-slate-700 dark:text-slate-300">
                  {isAr ? 'كافة العمليات منتظمة ومستقرة' : 'All operational tasks up to date'}
                </p>
              </div>
            )}
          </div>
        </div>

      </div>

      {/* ============================================================== */}
      {/* 4. REAL DATA ANALYTICS & VISUALIZATIONS                        */}
      {/* ============================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Sales Trend Chart (8 cols) */}
        <div className="lg:col-span-8 min-w-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4 pb-2 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                {isAr ? 'حركة المبيعات خلال الـ 7 أيام الأخيرة' : '7-Day Revenue Trend'}
              </h3>
              <p className="text-[11px] text-slate-400">
                {isAr ? 'مستخرجة من فواتير المبيعات الفعلية (د.ب BHD)' : 'Based on real confirmed sales (BHD)'}
              </p>
            </div>
            <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-md">
              BHD Live
            </span>
          </div>

          <ChartContainer height={256}>
            <AreaChart data={salesChartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="salesGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#14213D" stopOpacity={0.4}/>
                  <stop offset="95%" stopColor="#14213D" stopOpacity={0.0}/>
                </linearGradient>
              </defs>
              <XAxis 
                dataKey="label" 
                tick={{ fontSize: 11, fill: '#94A3B8' }} 
                axisLine={false} 
                tickLine={false} 
              />
              <YAxis 
                tick={{ fontSize: 11, fill: '#94A3B8' }} 
                axisLine={false} 
                tickLine={false} 
              />
              <Tooltip 
                formatter={(val: any) => [`${val} د.ب`, isAr ? 'المبيعات' : 'Revenue']}
                contentStyle={{
                  backgroundColor: '#0F172A',
                  borderRadius: '12px',
                  border: '1px solid #334155',
                  color: '#FFF',
                  fontSize: '12px',
                  fontWeight: 'bold'
                }}
              />
              <Area 
                type="monotone" 
                dataKey="amount" 
                stroke="#14213D" 
                strokeWidth={2.5} 
                fillOpacity={1} 
                fill="url(#salesGrad)" 
              />
            </AreaChart>
          </ChartContainer>
        </div>

        {/* Appliance Categories Breakdown (4 cols) */}
        <div className="lg:col-span-4 min-w-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs flex flex-col justify-between">
          <div className="mb-2 pb-2 border-b border-slate-100 dark:border-slate-800">
            <h3 className="font-bold text-sm text-slate-900 dark:text-white">
              {isAr ? 'توزيع الأجهزة والمخزون' : 'Inventory Category Mix'}
            </h3>
            <p className="text-[11px] text-slate-400">
              {isAr ? 'نسبة الأصناف حسب فئات المطابخ' : 'Appliance and fixture categories'}
            </p>
          </div>

          <div className="h-44 w-full min-w-0 flex items-center justify-center">
            {categoryData.length === 0 ? (
              <div className="text-xs text-slate-400">{isAr ? 'لا توجد فئات' : 'No categories'}</div>
            ) : (
              <ChartContainer height={176}>
                <PieChart>
                  <Pie
                    data={categoryData}
                    cx="50%"
                    cy="50%"
                    innerRadius={45}
                    outerRadius={65}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {categoryData.map((_, index) => (
                      <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip 
                    formatter={(val: any, name: any) => [`${val} ${isAr ? 'صنف' : 'items'}`, name]}
                    contentStyle={{
                      backgroundColor: '#0F172A',
                      borderRadius: '12px',
                      border: '1px solid #334155',
                      color: '#FFF',
                      fontSize: '11px',
                      fontWeight: 'bold'
                    }}
                  />
                </PieChart>
              </ChartContainer>
            )}
          </div>

          {/* Legend Chips */}
          <div className="flex flex-wrap items-center justify-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            {categoryData.map((item, index) => (
              <div key={item.name} className="flex items-center gap-1.5 text-[10px] text-slate-600 dark:text-slate-300 font-medium">
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: CHART_COLORS[index % CHART_COLORS.length] }} />
                <span>{item.name}</span>
                <span className="font-bold font-mono">({item.value})</span>
              </div>
            ))}
          </div>
        </div>

      </div>

      {/* Quick Assign Driver Modal (from Operational Alerts) */}
      {isDriverModalOpen && (
        <div
          className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs z-50 flex items-center justify-center p-4"
          onClick={() => setIsDriverModalOpen(false)}
        >
          <div
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden"
            onClick={e => e.stopPropagation()}
          >
            <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-800/40">
              <div className="flex items-center gap-2">
                <Truck className="w-5 h-5 text-[#14213D] dark:text-amber-400" />
                <div>
                  <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                    {isAr ? 'تعيين مندوب التوصيل السريع' : 'Quick Driver Assignment'}
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    {isAr ? 'اختر السائق واعتمد خروج الشحنة فوراً' : 'Select a driver and dispatch immediately'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsDriverModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 max-h-96 overflow-y-auto space-y-2.5">
              {pendingDeliveries.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-400">
                  {isAr ? 'لا توجد شحنات معلقة حالياً.' : 'No pending deliveries found.'}
                </p>
              ) : (
                pendingDeliveries.map(del => {
                  const ord = orders.find(o => o.id === del.orderId);
                  const cust = customers.find(c => c.id === del.customerId);
                  const currentDriverId = selectedDriverByDelivery[del.id] ?? del.driverId ?? drivers[0]?.id ?? '';
                  return (
                    <div
                      key={del.id}
                      className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-mono font-bold text-[#14213D] dark:text-amber-400">
                          {ord?.orderNumber || del.orderId.slice(0, 8)}
                        </span>
                        <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                          del.status === 'Pending' ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300' : 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
                        }`}>
                          {translateStatusLabel(del.status, isAr)}
                        </span>
                      </div>
                      <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
                        {cust?.name || ord?.customerName || (isAr ? 'عميل' : 'Customer')} — <span className="font-normal text-slate-500">{del.address || '-'}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <select
                          value={currentDriverId}
                          onChange={e =>
                            setSelectedDriverByDelivery(prev => ({ ...prev, [del.id]: e.target.value }))
                          }
                          className="flex-1 py-1.5 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold outline-none"
                        >
                          <option value="">{isAr ? '-- اختر المندوب --' : '-- Select Driver --'}</option>
                          {drivers.map(dr => (
                            <option key={dr.id} value={dr.id}>
                              {dr.name} {dr.phone ? `(${dr.phone})` : ''}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          disabled={!currentDriverId || assigningDeliveryId === del.id}
                          onClick={() => handleQuickAssignDriver(del)}
                          className="px-3 py-1.5 rounded-lg bg-[#14213D] hover:bg-[#1F2E4D] text-amber-400 text-xs font-bold disabled:opacity-40 transition cursor-pointer"
                        >
                          {assigningDeliveryId === del.id
                            ? (isAr ? 'جاري التعيين...' : 'Assigning...')
                            : (isAr ? 'اعتماد وإخراج' : 'Assign')}
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Quick Print Order / Quotation Modals from Recent Operations Table */}
      {orderToPrint && (
        <PrintOrderModal
          order={orderToPrint}
          onClose={() => setOrderToPrint(null)}
        />
      )}

      {quotationToPrint && (
        <PrintQuotationModal
          quotation={quotationToPrint}
          onClose={() => setQuotationToPrint(null)}
        />
      )}

    </div>
  );
};

export default DashboardScreen;
