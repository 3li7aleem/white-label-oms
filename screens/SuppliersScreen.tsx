import React, { useEffect, useMemo, useState } from 'react';
import { useAppContext } from '../contexts/AppContext';
import { useTranslation } from '../contexts/LanguageContext';
import { Supplier, Product, PurchaseOrder } from '../types';
import AddEditSupplierModal from '../components/suppliers/AddSupplierModal';
import {
  Building2,
  Plus,
  Search,
  Edit,
  Trash2,
  Phone,
  Mail,
  MessageCircle,
  Package,
  ShoppingCart,
  TrendingUp,
  AlertTriangle,
  Download,
  Eye,
  X,
  LayoutGrid,
  List,
  MapPin,
  CreditCard,
  FileText,
  User,
  CheckCircle2,
  ExternalLink,
} from 'lucide-react';

type SupplierFilter = 'all' | 'with_products' | 'low_stock' | 'with_pos';
type SupplierSort = 'name' | 'spend_desc' | 'products_desc' | 'pos_desc';

interface EnrichedSupplier {
  supplier: Supplier;
  linkedProducts: Product[];
  lowStockProducts: Product[];
  linkedPOs: PurchaseOrder[];
  pendingPOs: number;
  totalSpend: number;
  stockCostValue: number;
}

const formatWhatsAppHref = (phone: string): string => {
  const digits = phone.replace(/[^\d]/g, '');
  if (!digits) return '';
  // Default Bahrain country code if 8-digit local number
  const full = digits.length === 8 ? `973${digits}` : digits;
  return `https://wa.me/${full}`;
};

const SuppliersScreen: React.FC = () => {
  const {
    suppliers,
    products,
    purchaseOrders,
    addSupplier,
    updateSupplier,
    deleteSupplier,
    setActiveScreen,
  } = useAppContext();
  const { t, language, formatCurrency, formatDate } = useTranslation();
  const isAr = language === 'ar';

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [supplierToEdit, setSupplierToEdit] = useState<Supplier | null>(null);
  const [supplierToView, setSupplierToView] = useState<EnrichedSupplier | null>(null);
  const [supplierToDelete, setSupplierToDelete] = useState<EnrichedSupplier | null>(null);
  const [detailsTab, setDetailsTab] = useState<'products' | 'pos'>('products');

  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<SupplierFilter>('all');
  const [sortBy, setSortBy] = useState<SupplierSort>('name');
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');
  const [toast, setToast] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(prev => (prev === msg ? null : prev)), 3200);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (supplierToDelete && !isDeleting) {
        setSupplierToDelete(null);
      } else if (supplierToView) {
        setSupplierToView(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [supplierToDelete, supplierToView, isDeleting]);

  // Enrich each supplier with linked products, low stock, and PO metrics
  const enrichedSuppliers: EnrichedSupplier[] = useMemo(() => {
    return suppliers.map(supplier => {
      const linkedProducts = products.filter(p => p.supplierId === supplier.id);
      const lowStockProducts = linkedProducts.filter(
        p => p.status !== 'Inactive' && (p.stock || 0) <= (p.lowStockThreshold ?? 5)
      );
      const linkedPOs = purchaseOrders
        .filter(po => po.supplierId === supplier.id)
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
      const pendingPOs = linkedPOs.filter(po => po.status !== 'Received').length;
      const totalSpend = linkedPOs.reduce((sum, po) => sum + (Number(po.totalCost) || 0), 0);
      const stockCostValue = linkedProducts.reduce(
        (sum, p) => sum + (Number(p.purchasePrice) || 0) * Math.max(0, Number(p.stock) || 0),
        0
      );
      return {
        supplier,
        linkedProducts,
        lowStockProducts,
        linkedPOs,
        pendingPOs,
        totalSpend,
        stockCostValue,
      };
    });
  }, [suppliers, products, purchaseOrders]);

  // Keep supplierToView synchronized if products/suppliers update
  useEffect(() => {
    if (!supplierToView) return;
    const updated = enrichedSuppliers.find(e => e.supplier.id === supplierToView.supplier.id);
    if (updated) {
      setSupplierToView(updated);
    } else {
      setSupplierToView(null);
    }
  }, [enrichedSuppliers]);

  // Global KPI stats
  const kpis = useMemo(() => {
    const totalSuppliers = enrichedSuppliers.length;
    const activeWithProducts = enrichedSuppliers.filter(e => e.linkedProducts.length > 0).length;
    const totalLinkedProducts = enrichedSuppliers.reduce((s, e) => s + e.linkedProducts.length, 0);
    const totalLowStock = enrichedSuppliers.reduce((s, e) => s + e.lowStockProducts.length, 0);
    const totalPOs = enrichedSuppliers.reduce((s, e) => s + e.linkedPOs.length, 0);
    const pendingPOs = enrichedSuppliers.reduce((s, e) => s + e.pendingPOs, 0);
    const totalSpend = enrichedSuppliers.reduce((s, e) => s + e.totalSpend, 0);
    const totalStockValue = enrichedSuppliers.reduce((s, e) => s + e.stockCostValue, 0);

    return {
      totalSuppliers,
      activeWithProducts,
      totalLinkedProducts,
      totalLowStock,
      totalPOs,
      pendingPOs,
      totalSpend,
      totalStockValue,
    };
  }, [enrichedSuppliers]);

  // Filtered & sorted list
  const filteredSuppliers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enrichedSuppliers
      .filter(item => {
        if (filterMode === 'with_products' && item.linkedProducts.length === 0) return false;
        if (filterMode === 'low_stock' && item.lowStockProducts.length === 0) return false;
        if (filterMode === 'with_pos' && item.linkedPOs.length === 0) return false;

        if (!q) return true;
        const s = item.supplier;
        return (
          (s.name || '').toLowerCase().includes(q) ||
          (s.contactPerson || '').toLowerCase().includes(q) ||
          (s.phone || '').toLowerCase().includes(q) ||
          (s.email || '').toLowerCase().includes(q) ||
          (s.category || '').toLowerCase().includes(q) ||
          (s.address || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (sortBy === 'spend_desc') return b.totalSpend - a.totalSpend;
        if (sortBy === 'products_desc') return b.linkedProducts.length - a.linkedProducts.length;
        if (sortBy === 'pos_desc') return b.linkedPOs.length - a.linkedPOs.length;
        return (a.supplier.name || '').localeCompare(b.supplier.name || '', isAr ? 'ar' : 'en');
      });
  }, [enrichedSuppliers, searchQuery, filterMode, sortBy, isAr]);

  const handleSaveSupplier = async (supplierData: Omit<Supplier, 'id'>, supplierId?: string) => {
    if (supplierId) {
      await updateSupplier(supplierId, supplierData);
      showToast(isAr ? 'تم تحديث بيانات المورد بنجاح' : 'Supplier updated successfully');
    } else {
      await addSupplier(supplierData);
      showToast(isAr ? 'تم إضافة المورد الجديد بنجاح' : 'New supplier added successfully');
    }
    setIsAddModalOpen(false);
    setSupplierToEdit(null);
  };

  const handleEditSupplier = (supplier: Supplier) => {
    setSupplierToEdit(supplier);
    setIsAddModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!supplierToDelete) return;
    try {
      setIsDeleting(true);
      await deleteSupplier(supplierToDelete.supplier.id);
      showToast(
        isAr
          ? `تم حذف المورد "${supplierToDelete.supplier.name}"`
          : `Deleted supplier "${supplierToDelete.supplier.name}"`
      );
      setSupplierToDelete(null);
    } catch (err: any) {
      console.error('Failed to delete supplier:', err);
      showToast(err?.message || (isAr ? 'تعذر حذف المورد' : 'Failed to delete supplier'));
    } finally {
      setIsDeleting(false);
    }
  };

  const handleExportCsv = () => {
    const headers = isAr
      ? ['اسم المورد', 'المندوب', 'الهاتف', 'البريد الإلكتروني', 'التصنيف', 'شروط الدفع', 'العنوان', 'عدد المنتجات', 'أوامر الشراء', 'إجمالي المشتريات']
      : ['Supplier Name', 'Contact Person', 'Phone', 'Email', 'Category', 'Payment Terms', 'Address', 'Products', 'POs', 'Total Spend'];

    const escapeCsv = (v: any) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = filteredSuppliers.map(({ supplier, linkedProducts, linkedPOs, totalSpend }) => [
      supplier.name,
      supplier.contactPerson || '',
      supplier.phone || '',
      supplier.email || '',
      supplier.category || '',
      supplier.paymentTerms || '',
      supplier.address || '',
      linkedProducts.length,
      linkedPOs.length,
      totalSpend.toFixed(3),
    ]);

    const csv = '\uFEFF' + [headers.map(escapeCsv).join(','), ...rows.map(r => r.map(escapeCsv).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `suppliers-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast(isAr ? 'تم تصدير قائمة الموردين بنجاح (CSV)' : 'Suppliers exported to CSV');
  };

  const getInitials = (name: string) => {
    const words = (name || 'S').trim().split(/\s+/);
    return words.length >= 2 ? `${words[0][0]}${words[1][0]}`.toUpperCase() : name.slice(0, 2).toUpperCase();
  };

  return (
    <div dir={isAr ? 'rtl' : 'ltr'} className="space-y-5 pb-6">
      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-[90] px-4 py-2.5 rounded-2xl bg-slate-900 dark:bg-amber-500 text-white dark:text-slate-950 font-bold text-xs shadow-2xl flex items-center gap-2 border border-amber-500/30 animate-in fade-in slide-in-from-bottom-3">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 dark:text-slate-950 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight flex items-center gap-2.5">
            <span className="p-2 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
              <Building2 className="w-5 h-5" />
            </span>
            <span>{isAr ? 'إدارة الموردين والمشتريات' : (t('suppliers.title') || 'Suppliers Management')}</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {isAr
              ? 'متابعة الموردين، الأصناف المرتبطة، أوامر الشراء، والتواصل السريع مع المندوبين'
              : 'Track vendors, linked inventory items, purchase orders, and direct rep contacts'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredSuppliers.length === 0}
            className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold text-xs flex items-center gap-1.5 transition disabled:opacity-50 cursor-pointer"
          >
            <Download className="w-4 h-4 text-slate-500" />
            <span>{isAr ? 'تصدير CSV' : 'Export CSV'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setSupplierToEdit(null);
              setIsAddModalOpen(true);
            }}
            className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-amber-500 dark:hover:bg-amber-400 text-white dark:text-slate-950 font-black text-xs flex items-center gap-1.5 shadow-md transition active:scale-98 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{isAr ? 'إضافة مورد جديد' : (t('suppliers.add_supplier_button') || 'Add Supplier')}</span>
          </button>
        </div>
      </div>

      {/* 4 Executive KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
              {isAr ? 'إجمالي الموردين' : 'Total Suppliers'}
            </span>
            <span className="p-1.5 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400">
              <Building2 className="w-4 h-4" />
            </span>
          </div>
          <p className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white font-mono">
            {kpis.totalSuppliers}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            {isAr ? `${kpis.activeWithProducts} مورد مرتبط بمنتجات` : `${kpis.activeWithProducts} with linked products`}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
              {isAr ? 'الأصناف المرتبطة' : 'Linked Products'}
            </span>
            <span className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <Package className="w-4 h-4" />
            </span>
          </div>
          <p className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white font-mono">
            {kpis.totalLinkedProducts}
          </p>
          <p className={`text-[11px] mt-1 font-semibold ${kpis.totalLowStock > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-slate-500'}`}>
            {kpis.totalLowStock > 0
              ? (isAr ? `${kpis.totalLowStock} صنف مخزون منخفض` : `${kpis.totalLowStock} low-stock items`)
              : (isAr ? 'جميع الأصناف بمخزون آمن' : 'All items well-stocked')}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
              {isAr ? 'أوامر الشراء' : 'Purchase Orders'}
            </span>
            <span className="p-1.5 rounded-lg bg-purple-500/10 text-purple-600 dark:text-purple-400">
              <ShoppingCart className="w-4 h-4" />
            </span>
          </div>
          <p className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white font-mono">
            {kpis.totalPOs}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            {isAr ? `${kpis.pendingPOs} أمر قيد التوريد` : `${kpis.pendingPOs} pending receipt`}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
              {isAr ? 'إجمالي المشتريات' : 'Total Procurement'}
            </span>
            <span className="p-1.5 rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400">
              <TrendingUp className="w-4 h-4" />
            </span>
          </div>
          <p className="text-lg sm:text-xl font-black text-slate-900 dark:text-white font-mono truncate">
            {formatCurrency(kpis.totalSpend)}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 truncate">
            {isAr ? `قيمة المخزون: ${formatCurrency(kpis.totalStockValue)}` : `Stock cost: ${formatCurrency(kpis.totalStockValue)}`}
          </p>
        </div>
      </div>

      {/* Search, Filters & Sort Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-3.5 sm:p-4 shadow-xs space-y-3">
        <div className="flex flex-col md:flex-row gap-3">
          {/* Search */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 left-3.5 rtl:left-auto rtl:right-3.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder={
                isAr
                  ? 'ابحث باسم المورد، المندوب، رقم الهاتف، البريد أو التصنيف...'
                  : 'Search supplier name, contact, phone, email, or category...'
              }
              className="w-full pl-10 pr-9 rtl:pl-9 rtl:pr-10 py-2.5 text-xs sm:text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 outline-none transition"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute top-1/2 -translate-y-1/2 right-3 rtl:right-auto rtl:left-3 text-slate-400 hover:text-slate-600 cursor-pointer"
                aria-label="Clear search"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Sort & View Mode */}
          <div className="flex items-center gap-2 shrink-0">
            <select
              value={sortBy}
              onChange={e => setSortBy(e.target.value as SupplierSort)}
              className="flex-1 md:flex-none px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 outline-none focus:border-amber-500 cursor-pointer"
            >
              <option value="name">{isAr ? 'الترتيب: الاسم (أ-ي)' : 'Sort: Name (A-Z)'}</option>
              <option value="spend_desc">{isAr ? 'الأكثر مشتريات' : 'Highest Spend'}</option>
              <option value="products_desc">{isAr ? 'الأكثر منتجات' : 'Most Products'}</option>
              <option value="pos_desc">{isAr ? 'الأكثر أوامر شراء' : 'Most Purchase Orders'}</option>
            </select>

            <div className="hidden md:flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200/70 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`p-1.5 rounded-lg transition cursor-pointer ${
                  viewMode === 'table'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-amber-400 shadow-2xs'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
                title={isAr ? 'عرض جدول' : 'Table View'}
              >
                <List className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                className={`p-1.5 rounded-lg transition cursor-pointer ${
                  viewMode === 'cards'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-amber-400 shadow-2xs'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
                title={isAr ? 'عرض بطاقات' : 'Cards View'}
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {[
            { id: 'all', labelAr: `الكل (${suppliers.length})`, labelEn: `All (${suppliers.length})` },
            {
              id: 'with_products',
              labelAr: `لديهم منتجات (${enrichedSuppliers.filter(e => e.linkedProducts.length > 0).length})`,
              labelEn: `With Products (${enrichedSuppliers.filter(e => e.linkedProducts.length > 0).length})`,
            },
            {
              id: 'low_stock',
              labelAr: `مخزون منخفض (${enrichedSuppliers.filter(e => e.lowStockProducts.length > 0).length})`,
              labelEn: `Low Stock (${enrichedSuppliers.filter(e => e.lowStockProducts.length > 0).length})`,
            },
            {
              id: 'with_pos',
              labelAr: `لديهم أوامر شراء (${enrichedSuppliers.filter(e => e.linkedPOs.length > 0).length})`,
              labelEn: `With POs (${enrichedSuppliers.filter(e => e.linkedPOs.length > 0).length})`,
            },
          ].map(pill => {
            const active = filterMode === pill.id;
            return (
              <button
                key={pill.id}
                type="button"
                onClick={() => setFilterMode(pill.id as SupplierFilter)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950 shadow-2xs'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-slate-700'
                }`}
              >
                {isAr ? pill.labelAr : pill.labelEn}
              </button>
            );
          })}
        </div>
      </div>

      {/* Empty State */}
      {filteredSuppliers.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-10 text-center space-y-3">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400">
            <Building2 className="w-7 h-7" />
          </div>
          <h3 className="text-base font-black text-slate-900 dark:text-white">
            {suppliers.length === 0
              ? (isAr ? 'لا يوجد موردون مسجلون حالياً' : 'No suppliers registered yet')
              : (isAr ? 'لا توجد نتائج مطابقة للبحث' : 'No matching suppliers found')}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            {suppliers.length === 0
              ? (isAr ? 'ابدأ بإضافة الموردين لربطهم بمنتجات المخزون وأوامر الشراء ومتابعة التكاليف بسهولة.' : 'Add your first supplier to link products and track purchase orders.')
              : (isAr ? 'جرب تعديل كلمات البحث أو إزالة الفلاتر المفعّلة.' : 'Try adjusting your search query or clearing active filters.')}
          </p>
          {suppliers.length === 0 ? (
            <button
              type="button"
              onClick={() => { setSupplierToEdit(null); setIsAddModalOpen(true); }}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-amber-500 text-white dark:text-slate-950 font-black text-xs cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{isAr ? 'إضافة أول مورد' : 'Add First Supplier'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => { setSearchQuery(''); setFilterMode('all'); }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold text-xs cursor-pointer"
            >
              <span>{isAr ? 'إعادة ضبط الفلاتر' : 'Reset Filters'}</span>
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Mobile Cards (always shown < md) + Desktop Cards when viewMode === 'cards' */}
          <div className={`${viewMode === 'cards' ? 'grid' : 'grid md:hidden'} grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5`}>
            {filteredSuppliers.map(item => {
              const { supplier, linkedProducts, lowStockProducts, linkedPOs, totalSpend } = item;
              const waHref = formatWhatsAppHref(supplier.phone);
              return (
                <div
                  key={supplier.id}
                  className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 shadow-xs hover:shadow-md hover:border-amber-500/40 transition flex flex-col justify-between gap-3.5"
                >
                  <div className="space-y-3">
                    {/* Top Row */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-slate-900 to-slate-700 dark:from-amber-500 dark:to-amber-600 text-amber-400 dark:text-slate-950 font-black text-sm flex items-center justify-center shrink-0 shadow-xs">
                          {getInitials(supplier.name)}
                        </div>
                        <div className="min-w-0">
                          <h4 className="font-black text-sm text-slate-900 dark:text-white truncate">
                            {supplier.name}
                          </h4>
                          <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                            {supplier.category && (
                              <span className="px-2 py-0.5 rounded-md bg-amber-500/10 text-amber-700 dark:text-amber-300 text-[10px] font-bold">
                                {supplier.category}
                              </span>
                            )}
                            {supplier.paymentTerms && (
                              <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px] font-semibold">
                                {supplier.paymentTerms}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {lowStockProducts.length > 0 && (
                        <span
                          className="px-2 py-0.5 rounded-full bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800 text-[10px] font-black flex items-center gap-1 shrink-0"
                          title={isAr ? 'أصناف تحتاج إعادة طلب' : 'Low stock items'}
                        >
                          <AlertTriangle className="w-3 h-3" />
                          <span>{lowStockProducts.length}</span>
                        </span>
                      )}
                    </div>

                    {/* Contact Info */}
                    <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300 bg-slate-50/80 dark:bg-slate-800/50 rounded-xl p-2.5 border border-slate-100 dark:border-slate-800">
                      {supplier.contactPerson && (
                        <div className="flex items-center gap-2">
                          <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span className="truncate font-semibold">{supplier.contactPerson}</span>
                        </div>
                      )}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span dir="ltr" className="font-mono font-bold truncate">{supplier.phone || '—'}</span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          {supplier.phone && (
                            <a
                              href={`tel:${supplier.phone.replace(/\s+/g, '')}`}
                              className="p-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 hover:bg-blue-100 transition"
                              title={isAr ? 'اتصال هاتفي' : 'Call'}
                            >
                              <Phone className="w-3.5 h-3.5" />
                            </a>
                          )}
                          {waHref && (
                            <a
                              href={waHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-100 transition"
                              title={isAr ? 'تواصل عبر واتساب' : 'WhatsApp'}
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                            </a>
                          )}
                          {supplier.email && (
                            <a
                              href={`mailto:${supplier.email}`}
                              className="p-1.5 rounded-lg bg-slate-200/70 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-300/70 transition"
                              title={supplier.email}
                            >
                              <Mail className="w-3.5 h-3.5" />
                            </a>
                          )}
                        </div>
                      </div>
                      {supplier.email && (
                        <div className="flex items-center gap-2">
                          <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span dir="ltr" className="truncate text-[11px] text-slate-500">{supplier.email}</span>
                        </div>
                      )}
                    </div>

                    {/* Linked Stats Strip */}
                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
                        <span className="block text-[10px] text-slate-400 font-bold">{isAr ? 'المنتجات' : 'Products'}</span>
                        <span className="text-sm font-black font-mono text-slate-900 dark:text-white">{linkedProducts.length}</span>
                      </div>
                      <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
                        <span className="block text-[10px] text-slate-400 font-bold">{isAr ? 'أوامر الشراء' : 'POs'}</span>
                        <span className="text-sm font-black font-mono text-slate-900 dark:text-white">{linkedPOs.length}</span>
                      </div>
                      <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
                        <span className="block text-[10px] text-slate-400 font-bold">{isAr ? 'المشتريات' : 'Spend'}</span>
                        <span className="text-xs font-black font-mono text-amber-600 dark:text-amber-400 truncate block">
                          {formatCurrency(totalSpend)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Card Footer Actions */}
                  <div className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => { setDetailsTab('products'); setSupplierToView(item); }}
                      className="flex-1 py-2 px-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>{isAr ? 'التفاصيل' : 'Details'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleEditSupplier(supplier)}
                      className="p-2 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 hover:bg-blue-100 transition cursor-pointer"
                      title={isAr ? 'تعديل' : 'Edit'}
                    >
                      <Edit className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setSupplierToDelete(item)}
                      className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 hover:bg-rose-100 transition cursor-pointer"
                      title={isAr ? 'حذف' : 'Delete'}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Table (shown >= md when viewMode === 'table') */}
          {viewMode === 'table' && (
            <div className="hidden md:block bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-start">
                  <thead className="text-[11px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="px-5 py-3.5 text-start">{isAr ? 'المورد' : 'Supplier'}</th>
                      <th className="px-4 py-3.5 text-start">{isAr ? 'المندوب والتواصل' : 'Contact & Quick Reach'}</th>
                      <th className="px-4 py-3.5 text-center">{isAr ? 'المنتجات' : 'Products'}</th>
                      <th className="px-4 py-3.5 text-center">{isAr ? 'أوامر الشراء' : 'POs'}</th>
                      <th className="px-4 py-3.5 text-start">{isAr ? 'إجمالي المشتريات' : 'Total Spend'}</th>
                      <th className="px-5 py-3.5 text-center">{isAr ? 'إجراءات' : 'Actions'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredSuppliers.map(item => {
                      const { supplier, linkedProducts, lowStockProducts, linkedPOs, pendingPOs, totalSpend } = item;
                      const waHref = formatWhatsAppHref(supplier.phone);
                      return (
                        <tr
                          key={supplier.id}
                          className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                        >
                          <td className="px-5 py-3.5">
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-9 h-9 rounded-xl bg-slate-900 dark:bg-amber-500 text-amber-400 dark:text-slate-950 font-black text-xs flex items-center justify-center shrink-0">
                                {getInitials(supplier.name)}
                              </div>
                              <div className="min-w-0">
                                <button
                                  type="button"
                                  onClick={() => { setDetailsTab('products'); setSupplierToView(item); }}
                                  className="font-black text-slate-900 dark:text-white hover:text-amber-600 dark:hover:text-amber-400 transition truncate block text-start cursor-pointer"
                                >
                                  {supplier.name}
                                </button>
                                <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                                  {supplier.category && (
                                    <span className="px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-700 dark:text-amber-300 text-[10px] font-bold">
                                      {supplier.category}
                                    </span>
                                  )}
                                  {supplier.paymentTerms && (
                                    <span className="text-[10px] text-slate-400 font-semibold">
                                      {supplier.paymentTerms}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          </td>

                          <td className="px-4 py-3.5">
                            <div className="space-y-0.5">
                              {supplier.contactPerson && (
                                <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                                  {supplier.contactPerson}
                                </p>
                              )}
                              <div className="flex items-center gap-2">
                                <span dir="ltr" className="text-xs font-mono text-slate-600 dark:text-slate-300">
                                  {supplier.phone || '—'}
                                </span>
                                {supplier.phone && (
                                  <a
                                    href={`tel:${supplier.phone.replace(/\s+/g, '')}`}
                                    className="p-1 rounded-md text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition"
                                    title={isAr ? 'اتصال' : 'Call'}
                                  >
                                    <Phone className="w-3.5 h-3.5" />
                                  </a>
                                )}
                                {waHref && (
                                  <a
                                    href={waHref}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="p-1 rounded-md text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition"
                                    title={isAr ? 'واتساب' : 'WhatsApp'}
                                  >
                                    <MessageCircle className="w-3.5 h-3.5" />
                                  </a>
                                )}
                                {supplier.email && (
                                  <a
                                    href={`mailto:${supplier.email}`}
                                    className="p-1 rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                                    title={supplier.email}
                                  >
                                    <Mail className="w-3.5 h-3.5" />
                                  </a>
                                )}
                              </div>
                            </div>
                          </td>

                          <td className="px-4 py-3.5 text-center">
                            <div className="inline-flex items-center gap-1.5">
                              <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 font-mono font-black text-xs text-slate-800 dark:text-slate-200">
                                {linkedProducts.length}
                              </span>
                              {lowStockProducts.length > 0 && (
                                <span
                                  className="px-1.5 py-0.5 rounded-md bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 text-[10px] font-black"
                                  title={isAr ? `${lowStockProducts.length} صنف مخزون منخفض` : `${lowStockProducts.length} low stock`}
                                >
                                  !{lowStockProducts.length}
                                </span>
                              )}
                            </div>
                          </td>

                          <td className="px-4 py-3.5 text-center">
                            <div className="inline-flex flex-col items-center">
                              <span className="font-mono font-black text-xs text-slate-800 dark:text-slate-200">
                                {linkedPOs.length}
                              </span>
                              {pendingPOs > 0 && (
                                <span className="text-[10px] font-bold text-amber-600 dark:text-amber-400">
                                  {isAr ? `${pendingPOs} معلق` : `${pendingPOs} open`}
                                </span>
                              )}
                            </div>
                          </td>

                          <td className="px-4 py-3.5 font-mono font-black text-xs text-slate-900 dark:text-amber-400 whitespace-nowrap">
                            {formatCurrency(totalSpend)}
                          </td>

                          <td className="px-5 py-3.5">
                            <div className="flex items-center justify-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => { setDetailsTab('products'); setSupplierToView(item); }}
                                className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition cursor-pointer"
                                title={isAr ? 'عرض التفاصيل والمنتجات' : 'View Details'}
                              >
                                <Eye className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleEditSupplier(supplier)}
                                className="p-2 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 hover:bg-blue-100 transition cursor-pointer"
                                title={isAr ? 'تعديل' : 'Edit'}
                              >
                                <Edit className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setSupplierToDelete(item)}
                                className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 hover:bg-rose-100 transition cursor-pointer"
                                title={isAr ? 'حذف' : 'Delete'}
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {/* Add / Edit Supplier Modal */}
      {isAddModalOpen && (
        <AddEditSupplierModal
          onClose={() => {
            setIsAddModalOpen(false);
            setSupplierToEdit(null);
          }}
          onSave={handleSaveSupplier}
          supplierToEdit={supplierToEdit}
        />
      )}

      {/* Supplier Details Modal */}
      {supplierToView && (
        <div
          dir={isAr ? 'rtl' : 'ltr'}
          onClick={() => setSupplierToView(null)}
          className="fixed inset-0 bg-slate-950/65 backdrop-blur-xs z-[80] flex items-center justify-center p-2 sm:p-4 overflow-y-auto"
        >
          <div
            onClick={e => e.stopPropagation()}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-2xl max-h-[92vh] shadow-2xl flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200"
          >
            {/* Header */}
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/40 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-xl bg-slate-900 dark:bg-amber-500 text-amber-400 dark:text-slate-950 font-black text-sm flex items-center justify-center shrink-0">
                  {getInitials(supplierToView.supplier.name)}
                </div>
                <div className="min-w-0">
                  <h3 className="font-black text-base sm:text-lg text-slate-900 dark:text-white truncate">
                    {supplierToView.supplier.name}
                  </h3>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    {supplierToView.supplier.category && (
                      <span className="font-bold text-amber-600 dark:text-amber-400">
                        {supplierToView.supplier.category}
                      </span>
                    )}
                    {supplierToView.supplier.contactPerson && (
                      <span>• {supplierToView.supplier.contactPerson}</span>
                    )}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSupplierToView(null)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Body */}
            <div className="p-5 space-y-4 overflow-y-auto flex-1">
              {/* Contact & Metadata Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-slate-50 dark:bg-slate-800/50 rounded-xl p-3.5 border border-slate-200/70 dark:border-slate-700/60">
                <div className="flex items-center gap-2">
                  <Phone className="w-4 h-4 text-slate-400 shrink-0" />
                  <span dir="ltr" className="font-mono font-bold text-slate-800 dark:text-white">
                    {supplierToView.supplier.phone || '—'}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Mail className="w-4 h-4 text-slate-400 shrink-0" />
                  <span dir="ltr" className="truncate text-slate-700 dark:text-slate-300">
                    {supplierToView.supplier.email || '—'}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-slate-400 shrink-0" />
                  <span className="text-slate-700 dark:text-slate-300">
                    {supplierToView.supplier.paymentTerms || (isAr ? 'شروط الدفع غير محددة' : 'Terms not set')}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
                  <span className="truncate text-slate-700 dark:text-slate-300">
                    {supplierToView.supplier.address || (isAr ? 'العنوان غير محدد' : 'Address not set')}
                  </span>
                </div>
                {supplierToView.supplier.notes && (
                  <div className="sm:col-span-2 flex items-start gap-2 pt-2 border-t border-slate-200/60 dark:border-slate-700/60">
                    <FileText className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                    <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                      {supplierToView.supplier.notes}
                    </p>
                  </div>
                )}
              </div>

              {/* Quick Actions */}
              <div className="flex flex-wrap gap-2">
                {supplierToView.supplier.phone && (
                  <a
                    href={`tel:${supplierToView.supplier.phone.replace(/\s+/g, '')}`}
                    className="px-3.5 py-2 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 font-bold text-xs flex items-center gap-1.5 hover:bg-blue-100 transition"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    <span>{isAr ? 'اتصال' : 'Call'}</span>
                  </a>
                )}
                {formatWhatsAppHref(supplierToView.supplier.phone) && (
                  <a
                    href={formatWhatsAppHref(supplierToView.supplier.phone)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 transition"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>{isAr ? 'واتساب' : 'WhatsApp'}</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setSupplierToView(null);
                    setActiveScreen('purchase_orders');
                  }}
                  className="px-3.5 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-300 font-bold text-xs flex items-center gap-1.5 transition cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>{isAr ? 'فتح أوامر الشراء' : 'Open Purchase Orders'}</span>
                </button>
              </div>

              {/* Tabs */}
              <div className="flex gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
                <button
                  type="button"
                  onClick={() => setDetailsTab('products')}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-black transition cursor-pointer ${
                    detailsTab === 'products'
                      ? 'bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {isAr ? `المنتجات المرتبطة (${supplierToView.linkedProducts.length})` : `Linked Products (${supplierToView.linkedProducts.length})`}
                </button>
                <button
                  type="button"
                  onClick={() => setDetailsTab('pos')}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-black transition cursor-pointer ${
                    detailsTab === 'pos'
                      ? 'bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {isAr ? `أوامر الشراء (${supplierToView.linkedPOs.length})` : `Purchase Orders (${supplierToView.linkedPOs.length})`}
                </button>
              </div>

              {/* Tab Content */}
              {detailsTab === 'products' ? (
                supplierToView.linkedProducts.length === 0 ? (
                  <p className="text-xs text-slate-500 text-center py-6">
                    {isAr ? 'لا توجد منتجات مرتبطة بهذا المورد حالياً.' : 'No products linked to this supplier yet.'}
                  </p>
                ) : (
                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    {supplierToView.linkedProducts.map(prod => {
                      const isLow = (prod.stock || 0) <= (prod.lowStockThreshold ?? 5);
                      return (
                        <div
                          key={prod.id}
                          className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-bold text-slate-900 dark:text-white truncate">{prod.name}</p>
                            <p className="text-[11px] font-mono text-slate-400">{prod.sku}</p>
                          </div>
                          <div className="flex items-center gap-3 shrink-0">
                            <div className="text-end">
                              <span className="block text-[10px] text-slate-400">{isAr ? 'التكلفة' : 'Cost'}</span>
                              <span className="font-mono font-bold text-slate-700 dark:text-slate-200">
                                {formatCurrency(prod.purchasePrice || 0)}
                              </span>
                            </div>
                            <span
                              className={`px-2 py-1 rounded-lg font-mono font-black text-[11px] ${
                                isLow
                                  ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                                  : 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                              }`}
                            >
                              {prod.stock || 0}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )
              ) : supplierToView.linkedPOs.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-6">
                  {isAr ? 'لا توجد أوامر شراء مسجلة لهذا المورد.' : 'No purchase orders recorded for this supplier.'}
                </p>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {supplierToView.linkedPOs.map(po => (
                    <div
                      key={po.id}
                      className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 text-xs"
                    >
                      <div>
                        <p className="font-mono font-black text-slate-900 dark:text-white">{po.poNumber}</p>
                        <p className="text-[11px] text-slate-400">{formatDate(po.date)}</p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            po.status === 'Received'
                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                              : 'bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300'
                          }`}
                        >
                          {po.status === 'Received' ? (isAr ? 'مستلم' : 'Received') : (isAr ? 'قيد الانتظار' : po.status)}
                        </span>
                        <span className="font-mono font-black text-slate-900 dark:text-amber-400">
                          {formatCurrency(po.totalCost || 0)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/40 flex items-center justify-between gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  const s = supplierToView.supplier;
                  setSupplierToView(null);
                  handleEditSupplier(s);
                }}
                className="px-4 py-2 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 font-bold text-xs flex items-center gap-1.5 hover:bg-blue-100 transition cursor-pointer"
              >
                <Edit className="w-3.5 h-3.5" />
                <span>{isAr ? 'تعديل البيانات' : 'Edit Supplier'}</span>
              </button>
              <button
                type="button"
                onClick={() => setSupplierToView(null)}
                className="px-5 py-2 rounded-xl bg-slate-900 dark:bg-amber-500 text-white dark:text-slate-950 font-black text-xs cursor-pointer"
              >
                {isAr ? 'إغلاق' : 'Close'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Localized Delete Confirmation Modal */}
      {supplierToDelete && (
        <div
          dir={isAr ? 'rtl' : 'ltr'}
          onClick={() => !isDeleting && setSupplierToDelete(null)}
          className="fixed inset-0 bg-slate-950/65 backdrop-blur-xs z-[80] flex items-center justify-center p-4"
        >
          <div
            onClick={e => e.stopPropagation()}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-5 sm:p-6 shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-200"
          >
            <div>
              <h3 className="text-lg font-black text-slate-900 dark:text-white mb-1.5">
                {isAr ? 'تأكيد حذف المورد' : 'Confirm Supplier Deletion'}
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {isAr
                  ? `هل أنت متأكد من حذف المورد "${supplierToDelete.supplier.name}"؟ لا يمكن التراجع عن هذا الإجراء.`
                  : `Are you sure you want to delete supplier "${supplierToDelete.supplier.name}"? This cannot be undone.`}
              </p>
              {(supplierToDelete.linkedProducts.length > 0 || supplierToDelete.linkedPOs.length > 0) && (
                <div className="mt-3 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-xs font-bold flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    {isAr
                      ? `تنبيه: هذا المورد مرتبط حالياً بـ ${supplierToDelete.linkedProducts.length} منتج و ${supplierToDelete.linkedPOs.length} أمر شراء.`
                      : `Warning: This supplier is linked to ${supplierToDelete.linkedProducts.length} product(s) and ${supplierToDelete.linkedPOs.length} purchase order(s).`}
                  </span>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setSupplierToDelete(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleConfirmDelete}
                className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs sm:text-sm font-bold shadow-md disabled:opacity-50 cursor-pointer"
              >
                {isDeleting ? (isAr ? 'جاري الحذف...' : 'Deleting...') : (isAr ? 'حذف المورد' : 'Delete Supplier')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SuppliersScreen;
