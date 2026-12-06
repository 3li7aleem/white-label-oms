

import React, { useState, useMemo, useEffect } from 'react';
import { useAppContext } from '../contexts/AppContext';
import { Order, OrderItem } from '../types';
import { useTranslation } from '../contexts/LanguageContext';
import { useSettings } from '../contexts/SettingsContext';
import { sendOrderReadyWhatsApp, sendOverduePaymentWhatsApp } from '../lib/whatsappService';
import NewOrderModal from '../components/sales/NewInvoiceModal';
import PrintOrderModal from '../components/sales/PrintInvoiceModal';
import OrderDetailsModal from '../components/sales/OrderDetailsModal';
import PrintReportModal from '../components/reports/PrintReportModal';
import {
  DollarSign,
  CalendarDays,
  Edit,
  Printer,
  Trash2,
  Eye,
  Download,
  MessageSquare,
  Bell,
  CheckCircle2,
  X,
  FileText,
  Search,
  Clock,
  ShoppingBag,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  MoreVertical,
  RotateCcw,
  Plus,
} from 'lucide-react';

type DateFilterKey = 'all' | 'today' | 'week' | 'month';
type PaymentFilterKey = 'ALL' | Order['paymentMethod'];
type OrderSortField = 'date' | 'total';
type SortDir = 'asc' | 'desc';

const PAYMENT_BADGE_STYLES: Record<string, string> = {
  Card: 'bg-blue-100 text-blue-800 dark:bg-blue-950/50 dark:text-blue-300',
  Cash: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300',
  BenefitPay: 'bg-purple-100 text-purple-800 dark:bg-purple-950/50 dark:text-purple-300',
  Split: 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300',
};

const STATUS_SELECT_STYLES: Record<Order['status'], string> = {
  Completed: 'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
  Shipped: 'bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-800',
  Cancelled: 'bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800',
  Pending: 'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
};

const ORDERS_PAGE_SIZE = 25;

const OrdersScreen: React.FC = () => {
  const { orders, customers, employees, addOrder, updateOrder, updateOrderStatus, products, deleteOrder, isAdmin, currentUser, globalSearchQuery, navigationFilter, setNavigationFilter, selectedItemId, setSelectedItemId } = useAppContext();
  const { t, formatCurrency, formatDate, formatTime, formatNumber } = useTranslation();
  const { settings, whatsAppSettings } = useSettings();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [orderToEdit, setOrderToEdit] = useState<Order | null>(null);
  const [orderToPrint, setOrderToPrint] = useState<Order | null>(null);
  const [orderToView, setOrderToView] = useState<Order | null>(null);

  // Open the related order when a notification is clicked
  useEffect(() => {
    if (selectedItemId && orders.length > 0) {
      const orderFromNotification = orders.find(o => o.id === selectedItemId);
      if (orderFromNotification) {
        setOrderToView(orderFromNotification);
        setSelectedItemId(null);
      }
    }
  }, [selectedItemId, orders, setSelectedItemId]);
  const [orderToDelete, setOrderToDelete] = useState<Order | null>(null);
  const [isSalesReportOpen, setIsSalesReportOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | Order['status']>('ALL');
  const [dateFilter, setDateFilter] = useState<DateFilterKey>('all');
  const [paymentFilter, setPaymentFilter] = useState<PaymentFilterKey>('ALL');
  const [sortField, setSortField] = useState<OrderSortField>('date');
  const [sortDir, setSortDir] = useState<SortDir>('desc');
  const [currentPage, setCurrentPage] = useState(1);
  const [whatsAppToast, setWhatsAppToast] = useState<string>('');
  const [readyPromptOrder, setReadyPromptOrder] = useState<Order | null>(null);
  const [isMobileActionsOpen, setIsMobileActionsOpen] = useState(false);

  React.useEffect(() => {
    if (navigationFilter?.screen === 'orders' && navigationFilter.filter) {
      if (['ALL', 'Pending', 'Shipped', 'Completed', 'Cancelled'].includes(navigationFilter.filter)) {
        setStatusFilter(navigationFilter.filter as any);
      }
      setNavigationFilter?.(null);
    }
  }, [navigationFilter, setNavigationFilter]);

  React.useEffect(() => {
    if (!orderToDelete) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOrderToDelete(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [orderToDelete]);

  React.useEffect(() => {
        if (globalSearchQuery !== undefined) {
             setSearchQuery(globalSearchQuery);
        }
  }, [globalSearchQuery]);

  const canViewFinancials = currentUser?.role === 'Admin' || currentUser?.role === 'Accountant' || currentUser?.role === 'Sales Manager';

  // Sellers see every order (the team shares one order book); money columns stay hidden by canViewFinancials.
  const scopedOrders = orders;

  const todayStats = useMemo(() => {
    const todayStr = new Date().toDateString();
    const list = scopedOrders.filter(o => o.status !== 'Cancelled' && new Date(o.date).toDateString() === todayStr);
    return {
      revenue: list.reduce((sum, o) => sum + (o.total || 0), 0),
      count: list.length,
    };
  }, [scopedOrders]);

  const monthStats = useMemo(() => {
    const today = new Date();
    const list = scopedOrders.filter(o => {
      if (o.status === 'Cancelled') return false;
      const d = new Date(o.date);
      return d.getMonth() === today.getMonth() && d.getFullYear() === today.getFullYear();
    });
    return {
      revenue: list.reduce((sum, o) => sum + (o.total || 0), 0),
      count: list.length,
    };
  }, [scopedOrders]);

  const pendingOrdersCount = useMemo(
    () => scopedOrders.filter(o => (o.status || 'Completed') === 'Pending').length,
    [scopedOrders]
  );

  const { language } = useTranslation();
  const isAr = language === 'ar';
  const getCustomerName = (id: string, fallbackName?: string) => {
    if (fallbackName && fallbackName.trim() && fallbackName !== 'عميل نقدي' && fallbackName !== 'Cash Customer') {
      return fallbackName;
    }
    if (!id || id === 'Walk-in' || id === 'cash') return fallbackName || (isAr ? 'عميل نقدي' : 'Cash Customer');
    return customers.find(c => c.id === id)?.name || fallbackName || (isAr ? 'عميل نقدي' : 'Cash Customer');
  };
  const getEmployeeName = (id: string) => {
    if (id === 'online_store') return isAr ? 'المتجر الإلكتروني' : 'Online Store';
    return employees.find(e => e.id === id)?.name || (isAr ? 'مدير النظام' : 'Admin');
  };
  
  const calculateOrderProfit = (order: Order) => {
    return order.items.reduce((acc, item) => {
        const product = products.find(p => p.id === item.productId);
        if (product) {
            return acc + (product.salePrice - product.purchasePrice) * item.quantity;
        }
        return acc;
    }, 0);
  };

  const baseFilteredOrders = useMemo(() => {
    const lowercasedQuery = searchQuery.trim().toLowerCase();
    const now = new Date();
    const todayStr = now.toDateString();
    const weekStart = new Date(now);
    weekStart.setDate(now.getDate() - 7);
    weekStart.setHours(0, 0, 0, 0);

    return scopedOrders.filter(order => {
      if (paymentFilter !== 'ALL' && order.paymentMethod !== paymentFilter) return false;

      if (dateFilter !== 'all') {
        const d = new Date(order.date);
        if (Number.isNaN(d.getTime())) return false;
        if (dateFilter === 'today' && d.toDateString() !== todayStr) return false;
        if (dateFilter === 'week' && d < weekStart) return false;
        if (dateFilter === 'month' && (d.getMonth() !== now.getMonth() || d.getFullYear() !== now.getFullYear())) {
          return false;
        }
      }

      if (!lowercasedQuery) return true;
      const customerLabel = getCustomerName(order.customerId, order.customerName).toLowerCase();
      const employeeLabel = getEmployeeName(order.employeeId).toLowerCase();
      const hasMatchingItem = (order.items || []).some(item => {
        const prodName = products.find(p => p.id === item.productId)?.name || '';
        return (
          prodName.toLowerCase().includes(lowercasedQuery) ||
          (item.serialNumber || '').toLowerCase().includes(lowercasedQuery)
        );
      });

      return (
        order.id.toLowerCase().includes(lowercasedQuery) ||
        order.orderNumber.toLowerCase().includes(lowercasedQuery) ||
        (order.customerPhone || '').toLowerCase().includes(lowercasedQuery) ||
        (order.benefitPayRef || '').toLowerCase().includes(lowercasedQuery) ||
        customerLabel.includes(lowercasedQuery) ||
        employeeLabel.includes(lowercasedQuery) ||
        hasMatchingItem
      );
    });
  }, [orders, searchQuery, dateFilter, paymentFilter, customers, employees, products]);

  const statusCounts = useMemo(() => {
    const counts: Record<'ALL' | Order['status'], number> = {
      ALL: baseFilteredOrders.length,
      Pending: 0,
      Shipped: 0,
      Completed: 0,
      Cancelled: 0,
    };
    baseFilteredOrders.forEach(o => {
      const st = (o.status || 'Completed') as Order['status'];
      if (counts[st] !== undefined) counts[st] += 1;
    });
    return counts;
  }, [baseFilteredOrders]);

  const filteredOrders = useMemo(() => {
    const statusMatched =
      statusFilter === 'ALL'
        ? baseFilteredOrders
        : baseFilteredOrders.filter(o => (o.status || 'Completed') === statusFilter);

    return [...statusMatched].sort((a, b) => {
      const valA = sortField === 'total' ? a.total || 0 : new Date(a.date).getTime() || 0;
      const valB = sortField === 'total' ? b.total || 0 : new Date(b.date).getTime() || 0;
      return sortDir === 'asc' ? valA - valB : valB - valA;
    });
  }, [baseFilteredOrders, statusFilter, sortField, sortDir]);

  const filteredSummary = useMemo(() => {
    const active = filteredOrders.filter(o => o.status !== 'Cancelled');
    return {
      revenue: active.reduce((sum, o) => sum + (o.total || 0), 0),
      count: filteredOrders.length,
    };
  }, [filteredOrders]);

  React.useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, statusFilter, dateFilter, paymentFilter, sortField, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filteredOrders.length / ORDERS_PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedOrders = useMemo(() => {
    const start = (safePage - 1) * ORDERS_PAGE_SIZE;
    return filteredOrders.slice(start, start + ORDERS_PAGE_SIZE);
  }, [filteredOrders, safePage]);

  const hasActiveFilters = Boolean(searchQuery.trim()) || statusFilter !== 'ALL' || dateFilter !== 'all' || paymentFilter !== 'ALL';
  const resetAllFilters = () => {
    setSearchQuery('');
    setStatusFilter('ALL');
    setDateFilter('all');
    setPaymentFilter('ALL');
  };

  const toggleSort = (field: OrderSortField) => {
    if (sortField === field) {
      setSortDir(prev => (prev === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortField(field);
      setSortDir('desc');
    }
  };

  const showToast = (msg: string) => {
    setWhatsAppToast(msg);
    setTimeout(() => setWhatsAppToast(''), 4000);
  };

  const handleSendOrderReadyAlert = async (order: Order) => {
    const customer = customers.find(c => c.id === order.customerId);
    if (!customer?.phone) {
      alert(isAr ? 'لا يوجد رقم هاتف مسجل لهذا العميل لإرسال تنبيه الواتساب.' : 'No customer phone number available.');
      return;
    }
    const res = await sendOrderReadyWhatsApp({
      phone: customer.phone,
      customerName: customer.name || (isAr ? 'عزيزنا العميل' : 'Valued Customer'),
      orderNumber: order.orderNumber || order.id,
      totalFormatted: formatCurrency(order.total),
      language: isAr ? 'ar' : 'en',
      publicServerUrl: settings.invoiceSettings?.publicServerUrl,
      config: whatsAppSettings
    });
    setReadyPromptOrder(null);
    showToast(
      res.method === 'api'
        ? (isAr ? `تم إرسال تنبيه جاهزية الطلب ${order.orderNumber} تلقائياً للعميل ${customer.name}` : `Order ${order.orderNumber} ready alert sent via API`)
        : (isAr ? `تم فتح واتساب لتنبيه العميل ${customer.name} بجاهزية الطلب ${order.orderNumber}` : `Opened WhatsApp for ${customer.name}`)
    );
  };

  const handleSendOrderPaymentReminder = async (order: Order) => {
    const customer = customers.find(c => c.id === order.customerId);
    if (!customer?.phone) {
      alert(isAr ? 'لا يوجد رقم هاتف مسجل لهذا العميل.' : 'No customer phone number available.');
      return;
    }
    const res = await sendOverduePaymentWhatsApp({
      phone: customer.phone,
      customerName: customer.name || (isAr ? 'عزيزنا العميل' : 'Valued Customer'),
      referenceNumber: isAr ? `الطلب رقم ${order.orderNumber}` : `Order #${order.orderNumber}`,
      amountDueFormatted: formatCurrency(order.total),
      dueDate: formatDate(order.date),
      language: isAr ? 'ar' : 'en',
      config: whatsAppSettings
    });
    showToast(
      res.method === 'api'
        ? (isAr ? `تم إرسال تذكير الدفع للعميل ${customer.name} بنجاح` : `Payment reminder sent to ${customer.name}`)
        : (isAr ? `تم فتح واتساب لتذكير العميل ${customer.name} بدفعة الطلب ${order.orderNumber}` : `Opened payment reminder for ${customer.name}`)
    );
  };

  const handleOrderStatusChange = async (order: Order, nextStatus: Order['status']) => {
    await updateOrderStatus(order.id, nextStatus);
    const customer = customers.find(c => c.id === order.customerId);
    if ((nextStatus === 'Completed' || nextStatus === 'Shipped') && customer?.phone && whatsAppSettings.autoSendOrderReady !== false) {
      if (whatsAppSettings.provider !== 'direct') {
        await sendOrderReadyWhatsApp({
          phone: customer.phone,
          customerName: customer.name,
          orderNumber: order.orderNumber || order.id,
          totalFormatted: formatCurrency(order.total),
          language: isAr ? 'ar' : 'en',
          publicServerUrl: settings.invoiceSettings?.publicServerUrl,
          config: whatsAppSettings,
          fallbackToWaMe: false
        });
        showToast(isAr ? `تم إرسال إشعار جاهزية الطلب ${order.orderNumber} آلياً للعميل ${customer.name}` : `Auto WhatsApp ready alert sent for ${order.orderNumber}`);
      } else {
        setReadyPromptOrder({ ...order, status: nextStatus });
      }
    }
  };

  const handleSaveOrUpdate = async (orderData: Omit<Order, 'id' | 'orderNumber' | 'status'>, deliveryOption: 'none' | 'charge' | 'free') => {
    try {
        if (orderToEdit) {
            await updateOrder(orderToEdit.id, orderData, orderToEdit.items);
        } else {
            await addOrder(orderData, deliveryOption);
        }
        setIsModalOpen(false);
        setOrderToEdit(null);
    } catch (error: any) {
        console.error("Failed to save order:", error);
        alert(`Error saving order: ${error.message}`);
        throw error; // Re-throw to allow modal to handle its state
    }
  };
  
  const handleModalClose = () => {
    setIsModalOpen(false);
    setOrderToEdit(null);
  };
  
  const handleOpenNewOrderModal = () => {
    setOrderToEdit(null);
    setIsModalOpen(true);
  };

  const handleOpenEditOrderModal = (order: Order) => {
    setOrderToEdit(order);
    setIsModalOpen(true);
  };

  const handleEditClick = (order: Order) => {
    if (!isAdmin()) {
      alert(t('general.admin_required') || 'This action requires the manager user privileges.');
      return;
    }
    handleOpenEditOrderModal(order);
  };

  const handlePrintClick = (order: Order) => {
    setOrderToPrint(order);
  };

  const handleDetailsClick = (order: Order) => {
    setOrderToView(order);
  };

  const handleDeleteOrder = (order: Order) => {
      if (isAdmin()) {
          setOrderToDelete(order);
      } else {
          alert(t('general.admin_required') || 'This action requires the manager user privileges.');
      }
  };

  const exportToExcel = () => {
    // Generate headers
    const headers = [
      t('orders.table.order') || 'Order Number',
      t('orders.table.date') || 'Date',
      'Time',
      t('orders.table.customer') || 'Customer',
      t('orders.table.salesperson') || 'Salesperson',
      t('orders.print_modal.subtotal') || 'Subtotal',
      t('orders.modal.discount') || 'Discount %',
      t('orders.print_modal.vat') || 'VAT Amount',
      t('orders.print_modal.delivery_fee') || 'Delivery Fee',
      t('orders.table.total') || 'Total',
      t('orders.table.net_profit') || 'Net Profit',
      t('orders.table.payment') || 'Payment Method'
    ];

    // Build rows
    const rows = filteredOrders.map(order => {
      const orderVatAmount = order.items.reduce((sum, item) => sum + (item.vatAmount || 0), 0);
      return [
        order.orderNumber,
        formatDate(order.date),
        formatTime(order.date),
        `"${getCustomerName(order.customerId).replace(/"/g, '""')}"`,
        `"${getEmployeeName(order.employeeId).replace(/"/g, '""')}"`,
        order.subtotal.toFixed(2),
        `${order.discount}%`,
        orderVatAmount.toFixed(2),
        (order.deliveryFee || 0).toFixed(2),
        order.total.toFixed(2),
        calculateOrderProfit(order).toFixed(2),
        order.paymentMethod
      ];
    });

    const csvContent = [
      headers.join(','),
      ...rows.map(e => e.join(','))
    ].join('\n');

    // Add BOM for proper Arabic support inside Excel
    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `orders_export_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const salesReportData = useMemo(() => {
    const statusLabels: Record<string, string> = isAr
      ? {
          ALL: 'جميع الطلبات والمبيعات',
          Pending: 'قيد التجهيز / معلق',
          Shipped: 'جاهز للشحن',
          Completed: 'مكتمل',
          Cancelled: 'ملغي',
        }
      : {
          ALL: 'All Sales & Orders',
          Pending: 'Pending',
          Shipped: 'Shipped',
          Completed: 'Completed',
          Cancelled: 'Cancelled',
        };

    const nonCancelled = filteredOrders.filter(o => o.status !== 'Cancelled');
    const totalRevenue = nonCancelled.reduce((sum, o) => sum + (o.total || 0), 0);
    const totalItemsSold = filteredOrders.reduce(
      (sum, o) => sum + (o.items || []).reduce((itemSum, item) => itemSum + (item.quantity || 0), 0),
      0
    );
    const avgOrderValue = nonCancelled.length > 0 ? totalRevenue / nonCancelled.length : 0;
    const dateLabels: Record<DateFilterKey, string> = isAr
      ? { all: 'كل الفترات', today: 'اليوم', week: 'آخر 7 أيام', month: 'هذا الشهر' }
      : { all: 'All Time', today: 'Today', week: 'Last 7 Days', month: 'This Month' };

    const periodParts = [
      dateLabels[dateFilter],
      statusLabels[statusFilter] || statusFilter,
      paymentFilter !== 'ALL' ? paymentFilter : null,
      searchQuery.trim() ? searchQuery.trim() : null,
    ].filter(Boolean);
    const filterPeriod = periodParts.join(' • ');

    return {
      title: isAr ? 'تقرير المبيعات' : 'Sales Report',
      periodLabel: filterPeriod,
      summaryCards: [
        { label: isAr ? 'إجمالي المبيعات' : 'Total Sales', value: formatCurrency(totalRevenue) },
        { label: isAr ? 'عدد الفواتير' : 'Orders Count', value: formatNumber(filteredOrders.length) },
        { label: isAr ? 'متوسط الفاتورة' : 'Avg Order Value', value: formatCurrency(avgOrderValue) },
        { label: isAr ? 'إجمالي القطع المباعة' : 'Items Sold', value: formatNumber(totalItemsSold) },
      ],
      tableHeaders: isAr
        ? ['رقم الفاتورة', 'التاريخ', 'العميل', 'القطع', 'طريقة الدفع', 'الحالة', 'الإجمالي']
        : ['Invoice #', 'Date', 'Customer', 'Items', 'Payment', 'Status', 'Total'],
      tableRows: filteredOrders.map(o => [
        o.orderNumber,
        formatDate(o.date),
        getCustomerName(o.customerId, o.customerName),
        (o.items || []).reduce((sum, item) => sum + (item.quantity || 0), 0),
        o.paymentMethod || 'Cash',
        statusLabels[o.status] || o.status,
        formatCurrency(o.total || 0),
      ]),
      totalsRow: [
        isAr ? 'المجموع الإجمالي' : 'Grand Total',
        '-',
        `${formatNumber(filteredOrders.length)} ${isAr ? 'فاتورة' : 'orders'}`,
        totalItemsSold,
        '-',
        '-',
        formatCurrency(totalRevenue),
      ],
    };
  }, [filteredOrders, statusFilter, dateFilter, paymentFilter, searchQuery, customers, formatCurrency, formatNumber, formatDate, isAr]);

  return (
    <div className="mobile-tap-targets space-y-6 pb-8">
      {/* Page Header & Actions */}
      <div className="flex flex-col gap-4 lg:flex-row lg:justify-between lg:items-center">
        <div>
          <div className="flex items-center gap-3 flex-wrap">
            <h3 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white">
              {t('orders.title')}
            </h3>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-primary/10 text-primary border border-primary/20">
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>
                {formatNumber(orders.length)} {isAr ? 'طلب إجمالاً' : 'total orders'}
              </span>
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            {isAr
              ? 'إدارة الطلبات والفواتير اليومية، متابعة حالات التجهيز، واستخراج تقرير المبيعات الرسمي'
              : 'Manage daily orders and invoices, track fulfillment status, and export official sales reports'}
          </p>
        </div>

        {/* Mobile Compact Actions Row: keeps KPI stats visible above the fold */}
        <div className="flex sm:hidden items-center gap-2 relative">
          <button
            type="button"
            onClick={handleOpenNewOrderModal}
            className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-primary text-white rounded-xl hover:bg-primary-hover active:scale-95 transition text-xs font-bold shadow-md shadow-primary/20 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{t('orders.new_order_button')}</span>
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setIsMobileActionsOpen(prev => !prev)}
              aria-expanded={isMobileActionsOpen}
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold rounded-xl hover:bg-slate-50 dark:hover:bg-slate-700 transition shadow-sm text-xs"
            >
              <MoreVertical className="w-4 h-4" />
              <span>{isAr ? 'إجراءات' : 'Actions'}</span>
              <ChevronDown className={`w-3.5 h-3.5 transition-transform ${isMobileActionsOpen ? 'rotate-180' : ''}`} />
            </button>

            {isMobileActionsOpen && (
              <>
                <div className="fixed inset-0 z-30" onClick={() => setIsMobileActionsOpen(false)} />
                <div className="absolute end-0 mt-2 w-56 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl z-40 p-1.5 space-y-1">
                  <button
                    type="button"
                    onClick={() => { setIsMobileActionsOpen(false); setIsSalesReportOpen(true); }}
                    className="w-full min-h-[44px] flex items-center gap-2.5 px-3 py-2 text-xs font-bold text-amber-800 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40 rounded-xl text-start"
                  >
                    <FileText className="w-4 h-4 shrink-0" />
                    <span>{isAr ? 'تقرير المبيعات (PDF)' : 'Sales Report (PDF)'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setIsMobileActionsOpen(false); setIsSalesReportOpen(true); }}
                    className="w-full min-h-[44px] flex items-center gap-2.5 px-3 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl text-start"
                  >
                    <Printer className="w-4 h-4 shrink-0" />
                    <span>{isAr ? 'طباعة التقرير' : 'Print Report'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setIsMobileActionsOpen(false); exportToExcel(); }}
                    className="w-full min-h-[44px] flex items-center gap-2.5 px-3 py-2 text-xs font-bold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 rounded-xl text-start"
                  >
                    <Download className="w-4 h-4 shrink-0" />
                    <span>{t('orders.export_button') || 'Export Orders'}</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Desktop & Tablet Inline Actions */}
        <div className="hidden sm:flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setIsSalesReportOpen(true)}
            className="inline-flex items-center gap-2 px-3.5 py-2 border border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300 font-bold rounded-xl hover:bg-amber-500/20 transition shadow-sm text-xs sm:text-sm cursor-pointer"
            title={isAr ? 'تحميل تقرير المبيعات PDF' : 'Download Sales Report PDF'}
          >
            <FileText className="w-4 h-4" />
            <span>{isAr ? 'تقرير المبيعات (PDF)' : 'Sales Report (PDF)'}</span>
          </button>
          <button
            type="button"
            onClick={() => setIsSalesReportOpen(true)}
            className="inline-flex items-center gap-2 px-3.5 py-2 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold rounded-xl hover:bg-slate-50 dark:hover:bg-slate-700/70 transition shadow-sm text-xs sm:text-sm cursor-pointer"
            title={isAr ? 'طباعة تقرير المبيعات' : 'Print Sales Report'}
          >
            <Printer className="w-4 h-4" />
            <span>{isAr ? 'طباعة التقرير' : 'Print Report'}</span>
          </button>
          <button
            type="button"
            onClick={exportToExcel}
            className="inline-flex items-center gap-2 px-3.5 py-2 border border-emerald-600/50 dark:border-emerald-500/50 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 font-bold rounded-xl hover:bg-emerald-100/70 dark:hover:bg-emerald-950/50 transition shadow-sm text-xs sm:text-sm cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>{t('orders.export_button') || 'Export Orders'}</span>
          </button>
          <button
            type="button"
            onClick={handleOpenNewOrderModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-primary text-white rounded-xl hover:bg-primary-hover active:scale-95 transition text-xs sm:text-sm font-bold shadow-md shadow-primary/20 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{t('orders.new_order_button')}</span>
          </button>
        </div>
      </div>

      {/* Summary KPI Cards (Financial revenue cards restricted to Admin / Manager / Accountant) */}
      {canViewFinancials && (
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <div className="bg-white dark:bg-slate-800 shadow-sm rounded-2xl p-4 flex items-center gap-3.5 border border-slate-200/80 dark:border-slate-700/80">
          <div className="p-2.5 bg-blue-50 text-blue-600 rounded-xl dark:bg-blue-900/30 dark:text-blue-400 shrink-0">
            <DollarSign className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">{t('orders.daily_revenue')}</p>
            <p className="text-lg sm:text-xl font-black text-slate-900 dark:text-white tabular-nums mt-0.5">{formatCurrency(todayStats.revenue)}</p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              {formatNumber(todayStats.count)} {isAr ? 'طلب اليوم' : 'orders today'}
            </p>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-800 shadow-sm rounded-2xl p-4 flex items-center gap-3.5 border border-slate-200/80 dark:border-slate-700/80">
          <div className="p-2.5 bg-emerald-50 text-emerald-600 rounded-xl dark:bg-emerald-900/30 dark:text-emerald-400 shrink-0">
            <CalendarDays className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">{t('orders.monthly_revenue')}</p>
            <p className="text-lg sm:text-xl font-black text-slate-900 dark:text-white tabular-nums mt-0.5">{formatCurrency(monthStats.revenue)}</p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              {formatNumber(monthStats.count)} {isAr ? 'طلب هذا الشهر' : 'this month'}
            </p>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-800 shadow-sm rounded-2xl p-4 flex items-center gap-3.5 border border-slate-200/80 dark:border-slate-700/80">
          <div className="p-2.5 bg-slate-100 text-[#0A222D] rounded-xl dark:bg-slate-700 dark:text-amber-400 shrink-0">
            <ShoppingBag className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              {isAr ? 'إجمالي التصفية' : 'Filtered Total'}
            </p>
            <p className="text-lg sm:text-xl font-black text-slate-900 dark:text-white tabular-nums mt-0.5">{formatCurrency(filteredSummary.revenue)}</p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              {formatNumber(filteredSummary.count)} {isAr ? 'طلب معروض' : 'matching orders'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setStatusFilter(prev => (prev === 'Pending' ? 'ALL' : 'Pending'))}
          className={`text-start bg-white dark:bg-slate-800 shadow-sm rounded-2xl p-4 flex items-center gap-3.5 border transition cursor-pointer ${
            statusFilter === 'Pending'
              ? 'border-amber-500 ring-2 ring-amber-400/30 dark:border-amber-400'
              : 'border-slate-200/80 dark:border-slate-700/80 hover:border-amber-300 dark:hover:border-amber-700'
          }`}
        >
          <div className="p-2.5 bg-amber-50 text-amber-600 rounded-xl dark:bg-amber-900/30 dark:text-amber-400 shrink-0">
            <Clock className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              {isAr ? 'طلبات قيد التجهيز' : 'Pending Orders'}
            </p>
            <p className="text-lg sm:text-xl font-black text-amber-600 dark:text-amber-400 tabular-nums mt-0.5">
              {formatNumber(pendingOrdersCount)}
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              {isAr ? 'اضغط للتصفية السريعة' : 'Click to filter pending'}
            </p>
          </div>
        </button>
      </div>
      )}

      {/* Filters, Search & Quick Controls */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 shadow-sm p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Search Input */}
          <div className="relative w-full lg:w-96">
            <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('orders.search_placeholder')}
              className="w-full ps-9 pe-8 py-2 text-sm text-foreground placeholder-text-secondary bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="p-1 text-slate-400 hover:text-slate-600 absolute top-1/2 -translate-y-1/2 end-2 cursor-pointer"
                title={isAr ? 'مسح البحث' : 'Clear search'}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Date Range + Payment Method + Sort */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center p-1 bg-slate-100 dark:bg-slate-900/70 rounded-xl border border-slate-200/70 dark:border-slate-700/70">
              {([
                { id: 'all', label: isAr ? 'الكل' : 'All' },
                { id: 'today', label: isAr ? 'اليوم' : 'Today' },
                { id: 'week', label: isAr ? '7 أيام' : '7 Days' },
                { id: 'month', label: isAr ? 'هذا الشهر' : 'Month' },
              ] as const).map(df => (
                <button
                  key={df.id}
                  type="button"
                  onClick={() => setDateFilter(df.id)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                    dateFilter === df.id
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  {df.label}
                </button>
              ))}
            </div>

            <select
              value={paymentFilter}
              onChange={(e) => setPaymentFilter(e.target.value as PaymentFilterKey)}
              className="px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 outline-none cursor-pointer"
            >
              <option value="ALL">{isAr ? 'كل طرق الدفع' : 'All Payments'}</option>
              <option value="Cash">{t('orders.payment_methods.Cash')}</option>
              <option value="Card">{t('orders.payment_methods.Card')}</option>
              <option value="BenefitPay">{t('orders.payment_methods.BenefitPay')}</option>
              <option value="Split">{t('orders.payment_methods.Split')}</option>
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 hover:bg-rose-100 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{isAr ? 'إعادة ضبط' : 'Reset'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Status Filter Pills with Live Counts */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-700/60">
          <div className="flex flex-wrap items-center gap-1.5">
            {([
              { id: 'ALL', label: isAr ? 'الكل' : 'All' },
              { id: 'Pending', label: isAr ? 'قيد التجهيز' : 'Pending' },
              { id: 'Shipped', label: isAr ? 'جاهز للشحن' : 'Shipped' },
              { id: 'Completed', label: isAr ? 'جاهز / مكتمل' : 'Completed' },
              { id: 'Cancelled', label: isAr ? 'ملغي' : 'Cancelled' },
            ] as const).map(st => {
              const isSelected = statusFilter === st.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setStatusFilter(st.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                    isSelected
                      ? 'bg-[#0A222D] text-white dark:bg-amber-500 dark:text-slate-950 shadow-xs'
                      : 'bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700/60'
                  }`}
                >
                  <span>{st.label}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-black tabular-nums ${
                      isSelected
                        ? 'bg-white/20 text-white dark:bg-slate-950/20 dark:text-slate-950'
                        : 'bg-slate-200/80 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {formatNumber(statusCounts[st.id])}
                  </span>
                </button>
              );
            })}
          </div>

          <span className="text-[11px] font-semibold text-slate-400">
            {isAr
              ? `الترتيب: ${sortField === 'date' ? 'التاريخ' : 'الإجمالي'} (${sortDir === 'desc' ? 'الأحدث/الأعلى أولاً' : 'الأقدم/الأقل أولاً'})`
              : `Sorted by ${sortField} (${sortDir})`}
          </span>
        </div>
      </div>

      {whatsAppToast && (
        <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{whatsAppToast}</span>
        </div>
      )}

      {readyPromptOrder && (
        <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-300 dark:border-emerald-800 flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-bold text-emerald-800 dark:text-emerald-200">
            {isAr
              ? `تم تحديث حالة الطلب ${readyPromptOrder.orderNumber} — هل ترغب بإرسال تنبيه جاهزية للعميل عبر واتساب الآن؟`
              : `Order ${readyPromptOrder.orderNumber} updated — send WhatsApp ready alert now?`}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleSendOrderReadyAlert(readyPromptOrder)}
              className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>{isAr ? 'إرسال تنبيه الجاهزية عبر واتساب' : 'Send Ready Alert'}</span>
            </button>
            <button
              type="button"
              onClick={() => setReadyPromptOrder(null)}
              className="p-1.5 text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Mobile Orders Card View (< md) */}
      <div className="md:hidden space-y-3">
        {paginatedOrders.length === 0 ? (
          <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-8 text-center space-y-2">
            <ShoppingBag className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto" />
            <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
              {isAr ? 'لا توجد طلبات مطابقة للبحث أو التصفية' : 'No matching orders found'}
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="mt-2 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-primary text-white text-xs font-bold cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{isAr ? 'عرض جميع الطلبات' : 'Show All Orders'}</span>
              </button>
            )}
          </div>
        ) : (
          paginatedOrders.map((order: Order) => {
            const itemsCount = (order.items || []).reduce((sum, i) => sum + (i.quantity || 0), 0);
            return (
              <div
                key={`mob-ord-${order.id}`}
                className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 p-3.5 shadow-xs space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <button
                      type="button"
                      onClick={() => handleDetailsClick(order)}
                      className="font-mono font-black text-sm text-slate-900 dark:text-white hover:text-primary cursor-pointer"
                    >
                      {order.orderNumber}
                    </button>
                    <p className="text-xs font-bold text-slate-800 dark:text-slate-200 mt-0.5">
                      {getCustomerName(order.customerId, order.customerName)}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {formatDate(order.date)} • {formatNumber(itemsCount)} {isAr ? 'قطعة' : 'items'}
                    </p>
                  </div>
                  <div className="text-end">
                    <div className="font-black text-base text-emerald-600 dark:text-emerald-400 tabular-nums">
                      {formatCurrency(order.total)}
                    </div>
                    <span
                      className={`mt-1 px-2 py-0.5 inline-flex text-[10px] font-bold rounded-full ${
                        PAYMENT_BADGE_STYLES[order.paymentMethod] || PAYMENT_BADGE_STYLES.BenefitPay
                      }`}
                    >
                      {t(`orders.payment_methods.${order.paymentMethod}`)}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-700/70">
                  <select
                    value={order.status || 'Completed'}
                    onChange={(e) => handleOrderStatusChange(order, e.target.value as Order['status'])}
                    className={`px-2.5 py-1 rounded-full text-xs font-bold border outline-none cursor-pointer ${
                      STATUS_SELECT_STYLES[order.status || 'Completed'] || STATUS_SELECT_STYLES.Completed
                    }`}
                  >
                    <option value="Pending">{isAr ? 'قيد التجهيز' : 'Pending'}</option>
                    <option value="Shipped">{isAr ? 'جاهز للشحن' : 'Shipped'}</option>
                    <option value="Completed">{isAr ? 'جاهز / مكتمل' : 'Completed'}</option>
                    <option value="Cancelled">{isAr ? 'ملغي' : 'Cancelled'}</option>
                  </select>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleSendOrderReadyAlert(order)}
                      className="p-1.5 text-emerald-600 bg-emerald-50 dark:bg-emerald-950/30 rounded-lg cursor-pointer"
                      title={isAr ? 'واتساب' : 'WhatsApp'}
                    >
                      <MessageSquare className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePrintClick(order)}
                      className="p-1.5 text-purple-600 bg-purple-50 dark:bg-purple-950/30 rounded-lg cursor-pointer"
                      title={t('orders.table.print') || 'Print'}
                    >
                      <Printer className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDetailsClick(order)}
                      className="p-1.5 text-slate-600 bg-slate-100 dark:bg-slate-700 rounded-lg cursor-pointer"
                      title={t('general.details') || 'Details'}
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                    {isAdmin() && (
                      <button
                        type="button"
                        onClick={() => handleEditClick(order)}
                        className="p-1.5 text-blue-600 bg-blue-50 dark:bg-blue-950/30 rounded-lg cursor-pointer"
                        title={t('general.edit') || 'Edit'}
                      >
                        <Edit className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Desktop / Tablet Orders Table Card (>= md) */}
      <div className="hidden md:block bg-white dark:bg-slate-800 shadow-sm rounded-2xl overflow-hidden border border-slate-200/80 dark:border-slate-700/80">
        <div className="overflow-x-auto">
          <table className="w-full text-xs sm:text-sm text-left rtl:text-right text-slate-600 dark:text-slate-300">
            <thead className="text-[11px] font-bold uppercase bg-slate-50 dark:bg-slate-900/70 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-700">
              <tr>
                <th scope="col" className="px-4 py-3.5">{t('orders.table.order')}</th>
                <th scope="col" className="px-4 py-3.5">
                  <button
                    type="button"
                    onClick={() => toggleSort('date')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                  >
                    <span>{t('orders.table.date')}</span>
                    <ArrowUpDown className={`w-3.5 h-3.5 ${sortField === 'date' ? 'text-primary' : ''}`} />
                  </button>
                </th>
                <th scope="col" className="px-4 py-3.5">{t('orders.table.customer')}</th>
                <th scope="col" className="px-4 py-3.5">{t('orders.table.salesperson')}</th>
                <th scope="col" className="px-4 py-3.5">
                  <button
                    type="button"
                    onClick={() => toggleSort('total')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                  >
                    <span>{t('orders.table.total')}</span>
                    <ArrowUpDown className={`w-3.5 h-3.5 ${sortField === 'total' ? 'text-primary' : ''}`} />
                  </button>
                </th>
                <th scope="col" className="px-4 py-3.5">{t('orders.table.discount')}</th>
                {canViewFinancials && <th scope="col" className="px-4 py-3.5">{t('orders.table.net_profit')}</th>}
                <th scope="col" className="px-4 py-3.5">{t('orders.table.payment')}</th>
                <th scope="col" className="px-3 py-3.5 text-center">{isAr ? 'الحالة' : 'Status'}</th>
                <th scope="col" className="px-4 py-3.5 text-center">{t('orders.table.actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700/70">
              {paginatedOrders.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-6 py-14 text-center">
                    <div className="max-w-xs mx-auto space-y-2">
                      <ShoppingBag className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto" />
                      <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
                        {isAr ? 'لا توجد طلبات مطابقة للبحث أو التصفية' : 'No matching orders found'}
                      </p>
                      <p className="text-xs text-slate-400">
                        {isAr ? 'جرّب تغيير معايير التصفية أو إنشاء طلب جديد' : 'Try adjusting the filters or creating a new order'}
                      </p>
                      {hasActiveFilters && (
                        <button
                          type="button"
                          onClick={resetAllFilters}
                          className="mt-2 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-primary text-white text-xs font-bold hover:bg-primary-hover cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>{isAr ? 'عرض جميع الطلبات' : 'Show All Orders'}</span>
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedOrders.map((order: Order) => {
                  const itemsCount = (order.items || []).reduce((sum, i) => sum + (i.quantity || 0), 0);
                  const discountValue = order.subtotal * ((order.discount || 0) / 100);
                  return (
                    <tr
                      key={order.id}
                      className="bg-white dark:bg-slate-800 hover:bg-slate-50/80 dark:hover:bg-slate-700/40 transition-colors"
                    >
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <button
                            type="button"
                            onClick={() => handleDetailsClick(order)}
                            className="font-mono font-black text-slate-900 dark:text-white hover:text-primary transition-colors cursor-pointer"
                          >
                            {order.orderNumber}
                          </button>
                          {(order.source === 'Online Store' || order.employeeId === 'online_store') && (
                            <span className="px-1.5 py-0.5 rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 text-[10px] font-black">
                              {isAr ? '🌐 متجر' : '🌐 Store'}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          {formatNumber(itemsCount)} {isAr ? 'قطعة' : 'items'}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="font-medium text-slate-700 dark:text-slate-200">{formatDate(order.date)}</div>
                        <div className="text-[11px] text-slate-400">{formatTime(order.date)}</div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-slate-900 dark:text-white">
                          {getCustomerName(order.customerId, order.customerName)}
                        </div>
                        {order.customerPhone && (
                          <div dir="ltr" className="text-[11px] font-mono text-slate-400 inline-block">
                            {order.customerPhone}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-slate-600 dark:text-slate-300">
                        {getEmployeeName(order.employeeId)}
                      </td>
                      <td className="px-4 py-3.5 font-black text-emerald-600 dark:text-emerald-400 whitespace-nowrap tabular-nums">
                        {formatCurrency(order.total)}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap tabular-nums">
                        {discountValue > 0 ? (
                          <span className="text-rose-500 font-semibold">{formatCurrency(discountValue)}</span>
                        ) : (
                          <span className="text-slate-300 dark:text-slate-600">—</span>
                        )}
                      </td>
                      {canViewFinancials && (
                        <td className="px-4 py-3.5 font-bold text-blue-600 dark:text-blue-400 whitespace-nowrap tabular-nums">
                          {formatCurrency(calculateOrderProfit(order))}
                        </td>
                      )}
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span
                          className={`px-2.5 py-0.5 inline-flex text-[11px] font-bold rounded-full ${
                            PAYMENT_BADGE_STYLES[order.paymentMethod] || PAYMENT_BADGE_STYLES.BenefitPay
                          }`}
                        >
                          {t(`orders.payment_methods.${order.paymentMethod}`)}
                        </span>
                        {order.benefitPayRef && (
                          <div dir="ltr" className="text-[10px] font-mono text-slate-400 mt-1">
                            Ref: {order.benefitPayRef}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-3.5 text-center whitespace-nowrap">
                        <select
                          value={order.status || 'Completed'}
                          onChange={(e) => handleOrderStatusChange(order, e.target.value as Order['status'])}
                          className={`px-2.5 py-1 rounded-full text-xs font-bold border outline-none cursor-pointer ${
                            STATUS_SELECT_STYLES[order.status || 'Completed'] || STATUS_SELECT_STYLES.Completed
                          }`}
                        >
                          <option value="Pending">{isAr ? 'قيد التجهيز' : 'Pending'}</option>
                          <option value="Shipped">{isAr ? 'جاهز للشحن' : 'Shipped'}</option>
                          <option value="Completed">{isAr ? 'جاهز / مكتمل' : 'Completed'}</option>
                          <option value="Cancelled">{isAr ? 'ملغي' : 'Cancelled'}</option>
                        </select>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-center">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleSendOrderReadyAlert(order)}
                            className="p-1.5 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 rounded-lg transition-colors cursor-pointer"
                            title={isAr ? 'تنبيه جاهزية الطلب عبر واتساب' : 'WhatsApp Order Ready Alert'}
                          >
                            <MessageSquare className="w-4 h-4" />
                          </button>
                          {order.status === 'Pending' && (
                            <button
                              type="button"
                              onClick={() => handleSendOrderPaymentReminder(order)}
                              className="p-1.5 text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/30 rounded-lg transition-colors cursor-pointer"
                              title={isAr ? 'تذكير بالدفعة عبر واتساب' : 'WhatsApp Payment Reminder'}
                            >
                              <Bell className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDetailsClick(order)}
                            className="p-1.5 text-slate-500 hover:text-primary hover:bg-slate-100 dark:hover:bg-slate-700/60 rounded-lg transition-colors cursor-pointer"
                            title={t('general.details') || 'Details'}
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          {isAdmin() && (
                            <button
                              type="button"
                              onClick={() => handleEditClick(order)}
                              className="p-1.5 text-blue-500 hover:text-blue-700 hover:bg-blue-50 dark:hover:bg-blue-900/30 rounded-lg transition-colors cursor-pointer"
                              title={t('general.edit') || 'Edit'}
                            >
                              <Edit className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handlePrintClick(order)}
                            className="p-1.5 text-purple-600 hover:text-purple-700 hover:bg-purple-50 dark:hover:bg-purple-900/30 rounded-lg transition-colors cursor-pointer"
                            title={t('orders.table.print') || 'Print'}
                          >
                            <Printer className="w-4 h-4" />
                          </button>
                          {isAdmin() && (
                            <button
                              type="button"
                              onClick={() => handleDeleteOrder(order)}
                              className="p-1.5 text-rose-500 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-900/30 rounded-lg transition-colors cursor-pointer"
                              title={t('general.delete') || 'Delete'}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Shared Summary & Pagination Bar (Mobile + Desktop) */}
      {filteredOrders.length > 0 && (
        <div className="px-4 py-3 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 shadow-xs flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="text-slate-500 dark:text-slate-400">
            {isAr
              ? `عرض ${formatNumber((safePage - 1) * ORDERS_PAGE_SIZE + 1)}–${formatNumber(
                  Math.min(safePage * ORDERS_PAGE_SIZE, filteredOrders.length)
                )} من أصل ${formatNumber(filteredOrders.length)} طلب`
              : `Showing ${formatNumber((safePage - 1) * ORDERS_PAGE_SIZE + 1)}–${formatNumber(
                  Math.min(safePage * ORDERS_PAGE_SIZE, filteredOrders.length)
                )} of ${formatNumber(filteredOrders.length)} orders`}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              >
                {isAr ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
              </button>
              <span className="px-2.5 font-bold text-slate-700 dark:text-slate-200 tabular-nums">
                {formatNumber(safePage)} / {formatNumber(totalPages)}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              >
                {isAr ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
              </button>
            </div>
          )}
        </div>
      )}
      {isModalOpen && (
        <NewOrderModal 
          onClose={handleModalClose}
          onSave={handleSaveOrUpdate}
          orderToEdit={orderToEdit}
        />
      )}
      {orderToPrint && (
        <PrintOrderModal
            order={orderToPrint}
            onClose={() => setOrderToPrint(null)}
        />
      )}
      {isSalesReportOpen && (
        <PrintReportModal
          isOpen={isSalesReportOpen}
          onClose={() => setIsSalesReportOpen(false)}
          reportType="sales"
          timeframe={statusFilter}
          data={salesReportData}
        />
      )}
      {orderToView && (
        <OrderDetailsModal
          order={orderToView}
          onClose={() => setOrderToView(null)}
          onPrint={() => {
            setOrderToPrint(orderToView);
            setOrderToView(null);
          }}
          onEdit={() => {
            handleOpenEditOrderModal(orderToView);
            setOrderToView(null);
          }}
          onDelete={() => {
            handleDeleteOrder(orderToView);
            setOrderToView(null);
          }}
          onWhatsAppReady={() => {
            handleSendOrderReadyAlert(orderToView);
          }}
          isAdminUser={isAdmin()}
        />
      )}
      {orderToDelete && (
        <div
          dir={isAr ? 'rtl' : 'ltr'}
          onClick={() => setOrderToDelete(null)}
          onKeyDown={e => { if (e.key === 'Escape') setOrderToDelete(null); }}
          className="fixed inset-0 bg-slate-950/65 backdrop-blur-sm flex justify-center items-center z-[80] p-4"
        >
          <div
            onClick={e => e.stopPropagation()}
            className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-5 sm:p-6 shadow-2xl border border-slate-200 dark:border-slate-800 animate-in fade-in zoom-in-95 duration-200 space-y-4"
          >
            <div>
              <h3 className="text-lg font-black text-slate-900 dark:text-white mb-1.5">
                {orderToDelete.status === 'Cancelled'
                  ? (isAr ? 'تأكيد الحذف النهائي للطلب' : 'Confirm Permanent Deletion')
                  : (isAr ? 'إبطال أو حذف الطلب' : 'Void or Delete Order')}
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {orderToDelete.status === 'Cancelled'
                  ? (isAr
                      ? `الطلب رقم ${orderToDelete.orderNumber} ملغي/مبطل مسبقاً. هل تريد حذفه نهائياً من السجل؟ لا يمكن التراجع عن هذا الإجراء.`
                      : `Order ${orderToDelete.orderNumber} is already cancelled/voided. Permanently delete it from records? This cannot be undone.`)
                  : (isAr
                      ? `يمكنك إبطال/إلغاء الطلب رقم ${orderToDelete.orderNumber} مع إرجاع الكميات للمخزون وحفظ الفاتورة في السجل المحاسبي (موصى به)، أو حذفه نهائياً بشكل غير قابل للاسترجاع.`
                      : `You can void/cancel order ${orderToDelete.orderNumber} to restore stock while preserving the audit record (recommended), or permanently delete it.`)}
              </p>
            </div>

            {orderToDelete.status !== 'Cancelled' && (
              <button
                type="button"
                onClick={async () => {
                  try {
                    await updateOrderStatus(orderToDelete.id, 'Cancelled');
                    setOrderToDelete(null);
                  } catch (e: any) {
                    alert(e?.message || (isAr ? 'فشل إبطال الطلب' : 'Failed to void order'));
                  }
                }}
                className="w-full px-4 py-2.5 bg-amber-500 hover:bg-amber-600 text-slate-950 rounded-xl text-xs sm:text-sm font-black transition shadow-sm cursor-pointer"
              >
                {isAr ? 'إبطال / إلغاء الطلب (موصى به — إرجاع المخزون)' : 'Void / Cancel Order (Recommended — Restore Stock)'}
              </button>
            )}

            <div className="flex flex-wrap gap-2.5 justify-end pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setOrderToDelete(null)}
                className="px-4 py-2 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                {isAr ? 'تراجع' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await deleteOrder(orderToDelete.id);
                    setOrderToDelete(null);
                  } catch (e: any) {
                    alert(e?.message || (isAr ? 'فشل حذف الطلب' : 'Failed to delete order'));
                  }
                }}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 rounded-xl text-xs sm:text-sm font-bold text-white transition-colors flex items-center shadow-md shadow-rose-500/15 cursor-pointer"
              >
                {isAr ? 'حذف نهائي' : 'Delete Permanently'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default OrdersScreen;
