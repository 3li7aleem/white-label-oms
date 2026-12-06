import React, { useState, useMemo } from 'react';
import {
  BarChart3, ShoppingBag, ShieldCheck, Download, MessageCircle,
  CheckCircle2, Clock, Package, TrendingUp, Bell, Lock, Activity, Users
} from 'lucide-react';
import { useAppContext } from '../../contexts/AppContext';
import { useStoreConfig } from '../../contexts/StoreConfigContext';
import { useTranslation } from '../../contexts/LanguageContext';
import { Order, StoreConfigData, StorePermission, User } from '../../types';
import { OrderService, AuditLogService } from '../../src/dataService';
import { formatBahrainDateTime } from '../../lib/utils';

interface Props {
  mode: 'dashboard' | 'orders' | 'governance';
  form: StoreConfigData;
  onUpdateForm: <K extends keyof StoreConfigData>(key: K, value: StoreConfigData[K]) => void;
  actorName: string;
}

const STORE_STATUSES: Array<{ id: NonNullable<Order['storeStatus']>; ar: string; en: string; color: string }> = [
  { id: 'New', ar: 'جديد', en: 'New', color: 'bg-sky-500/15 text-sky-700 dark:text-sky-300' },
  { id: 'Under Review', ar: 'قيد المراجعة', en: 'Under Review', color: 'bg-amber-500/15 text-amber-700 dark:text-amber-300' },
  { id: 'Confirmed', ar: 'مؤكد', en: 'Confirmed', color: 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300' },
  { id: 'Preparing', ar: 'قيد التجهيز', en: 'Preparing', color: 'bg-purple-500/15 text-purple-700 dark:text-purple-300' },
  { id: 'Out for Delivery', ar: 'قيد التوصيل', en: 'Out for Delivery', color: 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300' },
  { id: 'Completed', ar: 'مكتمل', en: 'Completed', color: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' },
  { id: 'Cancelled', ar: 'ملغى', en: 'Cancelled', color: 'bg-rose-500/15 text-rose-700 dark:text-rose-300' },
];

const ALL_STORE_PERMISSIONS: Array<{ id: StorePermission; ar: string; en: string }> = [
  { id: 'store_manage', ar: 'إدارة المتجر', en: 'Manage Store' },
  { id: 'store_design', ar: 'تعديل التصميم', en: 'Edit Design' },
  { id: 'store_products', ar: 'إدارة المنتجات', en: 'Manage Products' },
  { id: 'store_pricing', ar: 'تعديل الأسعار', en: 'Edit Pricing' },
  { id: 'store_promotions', ar: 'العروض والخصومات', en: 'Promotions' },
  { id: 'store_bundles', ar: 'إنشاء الباقات', en: 'Bundles' },
  { id: 'store_publish', ar: 'اعتماد ونشر', en: 'Publish' },
  { id: 'store_orders', ar: 'إدارة الطلبات', en: 'Store Orders' },
  { id: 'store_reports', ar: 'التقارير', en: 'Reports' },
];

const StoreOrdersReportsGovernanceTab: React.FC<Props> = ({ mode, form, onUpdateForm, actorName }) => {
  const { orders, products, users, updateProduct, updateUser } = useAppContext();
  const { coupons, bundles, auditLogs } = useStoreConfig();
  const { language, formatCurrency } = useTranslation();
  const isAr = language === 'ar';

  // Dashboard filters
  const [period, setPeriod] = useState<'today' | 'week' | 'month' | 'year' | 'all'>('all');
  const [sourceFilter, setSourceFilter] = useState<'all' | 'online' | 'showroom'>('all');

  // Orders filter
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);

  const isOnlineOrder = (o: Order) => o.source === 'Online Store' || o.employeeId === 'online_store';

  const filteredDashboardOrders = useMemo(() => {
    const now = Date.now();
    const cutoff =
      period === 'today' ? now - 86400000
        : period === 'week' ? now - 7 * 86400000
          : period === 'month' ? now - 30 * 86400000
            : period === 'year' ? now - 365 * 86400000
              : 0;

    return orders.filter(o => {
      const ts = new Date(o.date || '').getTime() || 0;
      if (cutoff > 0 && ts < cutoff) return false;
      if (sourceFilter === 'online' && !isOnlineOrder(o)) return false;
      if (sourceFilter === 'showroom' && isOnlineOrder(o)) return false;
      return true;
    });
  }, [orders, period, sourceFilter]);

  const stats = useMemo(() => {
    let grossSales = 0;
    let totalDiscounts = 0;
    let netSales = 0;
    let cogs = 0;
    let onlineSales = 0;
    let showroomSales = 0;
    let newCount = 0;
    let completedCount = 0;
    let cancelledCount = 0;
    const productSales = new Map<string, { name: string; qty: number; revenue: number }>();

    for (const o of filteredDashboardOrders) {
      if (o.status === 'Cancelled' || o.storeStatus === 'Cancelled') {
        cancelledCount++;
        continue;
      }
      if (o.status === 'Completed' || o.storeStatus === 'Completed') completedCount++;
      else newCount++;

      const sub = Number(o.subtotal) || Number(o.total) || 0;
      const disc = Number(o.discount) || 0;
      const tot = Number(o.total) || 0;
      grossSales += sub;
      totalDiscounts += disc;
      netSales += tot;

      if (isOnlineOrder(o)) onlineSales += tot;
      else showroomSales += tot;

      const orderCost = Number(o.costOfGoodsSold) || (o.items || []).reduce((s, it) => {
        const p = products.find(pr => pr.id === it.productId);
        return s + (Number(p?.purchasePrice) || 0) * (Number(it.quantity) || 1);
      }, 0);
      cogs += orderCost;

      for (const it of o.items || []) {
        const key = it.productId || it.name || 'item';
        const prev = productSales.get(key) || { name: it.name || products.find(p => p.id === it.productId)?.name || key, qty: 0, revenue: 0 };
        prev.qty += Number(it.quantity) || 1;
        prev.revenue += (Number(it.price) || 0) * (Number(it.quantity) || 1);
        productSales.set(key, prev);
      }
    }

    const grossProfit = netSales - cogs;
    const profitMargin = netSales > 0 ? Math.round((grossProfit / netSales) * 1000) / 10 : 0;
    const topProducts = Array.from(productSales.values()).sort((a, b) => b.revenue - a.revenue).slice(0, 6);
    const totalBoth = onlineSales + showroomSales;
    const onlinePct = totalBoth > 0 ? Math.round((onlineSales / totalBoth) * 100) : 0;

    return {
      grossSales, totalDiscounts, netSales, cogs, grossProfit, profitMargin,
      onlineSales, showroomSales, onlinePct, newCount, completedCount, cancelledCount, topProducts
    };
  }, [filteredDashboardOrders, products]);

  const storeOrders = useMemo(() => {
    return orders
      .filter(isOnlineOrder)
      .filter(o => statusFilter === 'all' || (o.storeStatus || 'New') === statusFilter)
      .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  }, [orders, statusFilter]);

  const handleStoreOrderStatusChange = async (order: Order, nextStoreStatus: NonNullable<Order['storeStatus']>) => {
    setUpdatingOrderId(order.id);
    try {
      const mappedCoreStatus: Order['status'] =
        nextStoreStatus === 'Completed' ? 'Completed'
          : nextStoreStatus === 'Cancelled' ? 'Cancelled'
            : nextStoreStatus === 'Out for Delivery' ? 'Shipped'
              : 'Pending';

      let stockDeducted = Boolean(order.stockDeducted);
      const shouldDeduct = (nextStoreStatus === 'Confirmed' || nextStoreStatus === 'Completed') && !stockDeducted;
      const shouldRestore = nextStoreStatus === 'Cancelled' && stockDeducted;

      if (shouldDeduct) {
        for (const it of order.items || []) {
          const prod = products.find(p => p.id === it.productId);
          if (prod) {
            await updateProduct({ ...prod, stock: Math.max(0, (Number(prod.stock) || 0) - (Number(it.quantity) || 1)) });
          }
        }
        stockDeducted = true;
      } else if (shouldRestore) {
        for (const it of order.items || []) {
          const prod = products.find(p => p.id === it.productId);
          if (prod) {
            await updateProduct({ ...prod, stock: (Number(prod.stock) || 0) + (Number(it.quantity) || 1) });
          }
        }
        stockDeducted = false;
      }

      await OrderService.update(order.id, {
        status: mappedCoreStatus,
        storeStatus: nextStoreStatus,
        stockDeducted,
        invoiceLocked: stockDeducted || order.invoiceLocked,
      } as any);

      try {
        await AuditLogService.add({
          timestamp: new Date().toISOString(),
          userId: 'system_admin',
          userName: actorName,
          module: 'orders',
          action: 'update_store_status',
          entityId: order.id,
          summary: `تحديث حالة طلب المتجر ${order.orderNumber} إلى ${nextStoreStatus}`,
        });
      } catch {}
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const handleExportReportCsv = () => {
    const header = ['OrderNumber', 'Date', 'Source', 'Customer', 'Status', 'Subtotal', 'Discount', 'Total'];
    const rows = filteredDashboardOrders.map(o => [
      o.orderNumber, o.date, isOnlineOrder(o) ? 'Online Store' : (o.source || 'Showroom'),
      `"${(o.customerName || o.customerId || '').replace(/"/g, '""')}"`,
      o.storeStatus || o.status, o.subtotal, o.discount, o.total
    ].join(','));
    const csv = '\uFEFF' + [header.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `store-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const toggleUserStorePerm = async (user: User, perm: StorePermission) => {
    const current = Array.isArray(user.storePermissions) ? user.storePermissions : [];
    const next = current.includes(perm) ? current.filter(p => p !== perm) : [...current, perm];
    await updateUser(user.id, { storePermissions: next });
    try {
      await AuditLogService.add({
        timestamp: new Date().toISOString(),
        userId: 'system_admin',
        userName: actorName,
        module: 'permissions',
        action: 'update_store_permissions',
        entityId: user.id,
        summary: `تعديل صلاحيات المتجر للموظف ${user.name}`,
      });
    } catch {}
  };

  const inputCls = 'w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-amber-400 outline-none';
  const labelCls = 'block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1';

  return (
    <div className="space-y-5">
      {/* ============================================================== */}
      {/* 1. STORE DASHBOARD & REPORTS                                   */}
      {/* ============================================================== */}
      {mode === 'dashboard' && (
        <div className="space-y-5">
          {/* Filters & Export */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
            <div className="flex flex-wrap items-center gap-2">
              {(['today', 'week', 'month', 'year', 'all'] as const).map(p => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPeriod(p)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold ${period === p ? 'bg-amber-500 text-slate-950' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'}`}
                >
                  {p === 'today' ? (isAr ? 'اليوم' : 'Today')
                    : p === 'week' ? (isAr ? 'أسبوع' : 'Week')
                      : p === 'month' ? (isAr ? 'شهر' : 'Month')
                        : p === 'year' ? (isAr ? 'سنة' : 'Year')
                          : (isAr ? 'الكل' : 'All')}
                </button>
              ))}
              <select value={sourceFilter} onChange={e => setSourceFilter(e.target.value as any)} className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200">
                <option value="all">{isAr ? 'جميع قنوات البيع' : 'All Channels'}</option>
                <option value="online">{isAr ? 'المتجر الإلكتروني فقط' : 'Online Store Only'}</option>
                <option value="showroom">{isAr ? 'المعرض و POS فقط' : 'Showroom / POS Only'}</option>
              </select>
            </div>
            <button type="button" onClick={handleExportReportCsv} className="px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-amber-500 text-white dark:text-slate-950 font-black text-xs flex items-center gap-1.5">
              <Download className="w-3.5 h-3.5" />
              <span>{isAr ? 'تصدير التقرير CSV' : 'Export CSV'}</span>
            </button>
          </div>

          {/* KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            {[
              { label: isAr ? 'صافي المبيعات' : 'Net Sales', value: formatCurrency(stats.netSales), sub: `${isAr ? 'الإجمالي:' : 'Gross:'} ${formatCurrency(stats.grossSales)}`, color: 'text-amber-600 dark:text-amber-400' },
              { label: isAr ? 'إجمالي الربح والهامش' : 'Gross Profit & Margin', value: formatCurrency(stats.grossProfit), sub: `${isAr ? 'الهامش:' : 'Margin:'} ${stats.profitMargin}% • ${isAr ? 'التكلفة:' : 'COGS:'} ${formatCurrency(stats.cogs)}`, color: 'text-emerald-600 dark:text-emerald-400' },
              { label: isAr ? 'حالة الطلبات' : 'Orders Status', value: `${stats.completedCount} / ${stats.newCount + stats.completedCount}`, sub: `${isAr ? 'جديد:' : 'New:'} ${stats.newCount} • ${isAr ? 'ملغى:' : 'Cancelled:'} ${stats.cancelledCount}`, color: 'text-sky-600 dark:text-sky-400' },
              { label: isAr ? 'إجمالي الخصومات والكوبونات' : 'Total Discounts', value: formatCurrency(stats.totalDiscounts), sub: `${coupons.length} ${isAr ? 'كوبون' : 'coupons'} • ${bundles.length} ${isAr ? 'باقة' : 'bundles'}`, color: 'text-rose-600 dark:text-rose-400' },
            ].map((kpi, i) => (
              <div key={i} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-1">
                <p className="text-[11px] font-bold text-slate-500">{kpi.label}</p>
                <p className={`text-lg sm:text-xl font-black ${kpi.color}`}>{kpi.value}</p>
                <p className="text-[10px] text-slate-400">{kpi.sub}</p>
              </div>
            ))}
          </div>

          {/* Channel Comparison & Top Products */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
              <h4 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-amber-500" />
                <span>{isAr ? 'مقارنة مبيعات المتجر الإلكتروني بمبيعات المعرض' : 'Online Store vs Showroom Sales'}</span>
              </h4>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between font-bold">
                  <span className="text-amber-600 dark:text-amber-400">{isAr ? 'المتجر الإلكتروني:' : 'Online Store:'} {formatCurrency(stats.onlineSales)} ({stats.onlinePct}%)</span>
                  <span className="text-sky-600 dark:text-sky-400">{isAr ? 'المعرض و POS:' : 'Showroom/POS:'} {formatCurrency(stats.showroomSales)} ({100 - stats.onlinePct}%)</span>
                </div>
                <div className="w-full h-3.5 rounded-full bg-sky-500/25 overflow-hidden flex">
                  <div style={{ width: `${stats.onlinePct}%` }} className="bg-amber-500 h-full transition-all" />
                </div>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
              <h4 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-amber-500" />
                <span>{isAr ? 'المنتجات الأكثر مبيعاً' : 'Top Selling Products'}</span>
              </h4>
              {stats.topProducts.length === 0 ? (
                <p className="text-xs text-slate-500 py-4 text-center">{isAr ? 'لا توجد بيانات مبيعات في هذه الفترة.' : 'No sales in this period.'}</p>
              ) : (
                <div className="space-y-2">
                  {stats.topProducts.map((tp, idx) => (
                    <div key={idx} className="flex items-center justify-between text-xs p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                      <span className="font-bold truncate">{idx + 1}. {tp.name}</span>
                      <span className="font-mono font-black text-amber-600 dark:text-amber-400 shrink-0">{tp.qty}× • {formatCurrency(tp.revenue)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 2. STORE ORDERS (7-STAGE LIFECYCLE + ATOMIC STOCK PROTECTION)  */}
      {/* ============================================================== */}
      {mode === 'orders' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h4 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                <ShoppingBag className="w-4 h-4 text-amber-500" />
                <span>{isAr ? `طلبات المتجر الإلكتروني (${storeOrders.length})` : `Online Store Orders (${storeOrders.length})`}</span>
              </h4>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {isAr ? 'تحديث الحالة إلى «مؤكد» أو «مكتمل» يخصم المخزون مرة واحدة فقط، وعند «ملغى» يعيد الكميات تلقائياً.' : 'Confirming/Completing deducts stock once; Cancelling restores deducted stock automatically.'}
              </p>
            </div>
            <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold">
              <option value="all">{isAr ? 'كل الحالات' : 'All Statuses'}</option>
              {STORE_STATUSES.map(st => <option key={st.id} value={st.id}>{isAr ? st.ar : st.en}</option>)}
            </select>
          </div>

          {storeOrders.length === 0 ? (
            <p className="text-xs text-slate-500 text-center py-12">{isAr ? 'لا توجد طلبات واردة من المتجر الإلكتروني حالياً.' : 'No online store orders yet.'}</p>
          ) : (
            <div className="space-y-3">
              {storeOrders.map(order => {
                const stKey = order.storeStatus || (order.status === 'Completed' ? 'Completed' : order.status === 'Cancelled' ? 'Cancelled' : 'New');
                const stMeta = STORE_STATUSES.find(s => s.id === stKey) || STORE_STATUSES[0];
                const waText = (form.notifications.statusUpdateTemplateAr || 'مرحباً {customerName}، حالة طلبك {orderNumber}: {status}')
                  .replace('{customerName}', order.customerName || '')
                  .replace('{orderNumber}', order.orderNumber)
                  .replace('{status}', stMeta.ar);
                const phoneDigits = String(order.customerPhone || '').replace(/[^\d]/g, '');
                const waHref = phoneDigits ? `https://wa.me/${phoneDigits.length === 8 ? '973' + phoneDigits : phoneDigits}?text=${encodeURIComponent(waText)}` : '';

                return (
                  <div key={order.id} className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/60 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-black text-xs text-amber-600 dark:text-amber-400">{order.orderNumber}</span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${stMeta.color}`}>{isAr ? stMeta.ar : stMeta.en}</span>
                        {order.stockDeducted && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                            {isAr ? 'تم خصم المخزون' : 'Stock Deducted'}
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-bold text-slate-900 dark:text-white">
                        {order.customerName || 'عميل المتجر'} • <span dir="ltr">{order.customerPhone}</span> • {formatCurrency(order.total)}
                      </p>
                      <p className="text-[11px] text-slate-500">{order.customerAddress}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <select
                        disabled={updatingOrderId === order.id}
                        value={stKey}
                        onChange={e => handleStoreOrderStatusChange(order, e.target.value as any)}
                        className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-bold"
                      >
                        {STORE_STATUSES.map(s => <option key={s.id} value={s.id}>{isAr ? s.ar : s.en}</option>)}
                      </select>
                      {waHref && (
                        <a href={waHref} target="_blank" rel="noreferrer" className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5">
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>{isAr ? 'إشعار العميل' : 'Notify'}</span>
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ============================================================== */}
      {/* 3. FINANCIAL CONTROLS, NOTIFICATIONS, PERMISSIONS & AUDIT LOG  */}
      {/* ============================================================== */}
      {mode === 'governance' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Financial Guardrails */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
              <h4 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-amber-500" />
                <span>{isAr ? 'الرقابة المالية وحماية هامش الربح' : 'Financial Controls & Margin Guardrails'}</span>
              </h4>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>{isAr ? 'الحد الأدنى لهامش الربح (%)' : 'Min Profit Margin (%)'}</label>
                  <input type="number" min={0} max={90} value={form.financial.minProfitMarginPercent} onChange={e => onUpdateForm('financial', { ...form.financial, minProfitMarginPercent: Number(e.target.value) || 0 })} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>{isAr ? 'نسبة الضريبة VAT (%)' : 'VAT (%)'}</label>
                  <input type="number" min={0} max={25} value={form.financial.vatPercent} onChange={e => onUpdateForm('financial', { ...form.financial, vatPercent: Number(e.target.value) || 0 })} className={inputCls} />
                </div>
              </div>
              <label className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-xs font-bold cursor-pointer">
                <span>{isAr ? 'تنبيه الإدارة عند تحديد سعر أقل من التكلفة' : 'Warn when price is below cost'}</span>
                <input type="checkbox" checked={form.financial.warnBelowCost} onChange={e => onUpdateForm('financial', { ...form.financial, warnBelowCost: e.target.checked })} className="w-4 h-4 accent-amber-500" />
              </label>
              <label className="flex items-center justify-between p-3 rounded-xl bg-rose-500/5 border border-rose-500/20 text-xs font-bold cursor-pointer">
                <span>{isAr ? 'منع حفظ العروض/الباقات بسعر أقل من التكلفة' : 'Block saving offers/bundles below cost'}</span>
                <input type="checkbox" checked={form.financial.blockBelowCost} onChange={e => onUpdateForm('financial', { ...form.financial, blockBelowCost: e.target.checked })} className="w-4 h-4 accent-rose-500" />
              </label>
            </div>

            {/* Notification Templates */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
              <h4 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                <Bell className="w-4 h-4 text-amber-500" />
                <span>{isAr ? 'قوالب إشعارات المتجر والعملاء' : 'Notification Templates'}</span>
              </h4>
              <div>
                <label className={labelCls}>{isAr ? 'قالب تأكيد الطلب للعميل' : 'Order Confirmation Template'}</label>
                <textarea rows={2} value={form.notifications.customerConfirmTemplateAr} onChange={e => onUpdateForm('notifications', { ...form.notifications, customerConfirmTemplateAr: e.target.value })} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>{isAr ? 'قالب تحديث حالة الطلب للعميل' : 'Status Update Template'}</label>
                <textarea rows={2} value={form.notifications.statusUpdateTemplateAr} onChange={e => onUpdateForm('notifications', { ...form.notifications, statusUpdateTemplateAr: e.target.value })} className={inputCls} />
              </div>
            </div>
          </div>

          {/* 9 Granular Store Permissions per User */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
            <h4 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Lock className="w-4 h-4 text-amber-500" />
              <span>{isAr ? 'صلاحيات الموظفين في إدارة المتجر الإلكتروني' : 'Staff Store Management Permissions'}</span>
            </h4>
            <div className="space-y-2.5 max-h-72 overflow-y-auto">
              {users.map(u => {
                const isAdmin = u.role === 'Admin';
                return (
                  <div key={u.id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60 space-y-2">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span>{u.name} <span className="text-slate-400">({u.role})</span></span>
                      {isAdmin && <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-700 dark:text-amber-300">{isAr ? 'صلاحية كاملة' : 'Full Access'}</span>}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {ALL_STORE_PERMISSIONS.map(perm => {
                        const granted = isAdmin || (u.storePermissions || []).includes(perm.id);
                        return (
                          <button
                            key={perm.id}
                            type="button"
                            disabled={isAdmin}
                            onClick={() => toggleUserStorePerm(u, perm.id)}
                            className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition ${granted ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30' : 'bg-white dark:bg-slate-900 text-slate-500 border border-slate-200 dark:border-slate-700'}`}
                          >
                            {isAr ? perm.ar : perm.en}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Audit Log */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
            <h4 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Activity className="w-4 h-4 text-amber-500" />
              <span>{isAr ? `سجل النشاط والتعديلات (Audit Log — ${auditLogs.length})` : `Audit Log (${auditLogs.length})`}</span>
            </h4>
            {auditLogs.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-6">{isAr ? 'سيتم تسجيل جميع التعديلات على المتجر والعروض والباقات والطلبات هنا تلقائياً.' : 'All store modifications are logged here automatically.'}</p>
            ) : (
              <div className="space-y-1.5 max-h-64 overflow-y-auto">
                {auditLogs.slice(0, 40).map(log => (
                  <div key={log.id} className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 text-[11px]">
                    <div className="min-w-0">
                      <span className="font-black text-slate-900 dark:text-white">{log.userName}</span>
                      <span className="text-slate-500 mx-1.5">•</span>
                      <span className="text-slate-700 dark:text-slate-300">{log.summary}</span>
                    </div>
                    <span className="text-[10px] font-mono text-slate-400 shrink-0">{formatBahrainDateTime(log.timestamp, 'ar-BH')}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default StoreOrdersReportsGovernanceTab;
