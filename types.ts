



export type Screen = 'dashboard' | 'orders' | 'inventory' | 'finance' | 'customers' | 'suppliers' | 'delivery' | 'users' | 'purchaseOrders' | 'website' | 'requests' | 'settings' | 'reports' | 'pos' | 'marketing' | 'maintenance' | 'quotations' | 'contracts';

export interface ContractMilestone {
  id: string;
  title: string;
  percentage: number;
  amount: number;
  dueDate?: string;
  status: 'Pending' | 'Paid' | 'Overdue';
  paidDate?: string;
  paidMethod?: 'Cash' | 'Card' | 'BenefitPay' | 'BankTransfer';
  notes?: string;
}

export type KitchenContractStatus = 'Draft' | 'Active' | 'Manufacturing' | 'ReadyForInstallation' | 'Completed' | 'Cancelled';

export interface KitchenContract {
  id: string;
  contractNumber: string;
  customerId?: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  customerAddress?: string;
  kitchenDesign: string; // e.g. Modern Acrylic, Classic Wood, Aluminum L-shape
  dimensions?: string;
  woodType?: string;
  countertopType?: string;
  accessories?: string;
  appliancesIncluded?: string;
  contractDate: string;
  expectedDeliveryDate: string;
  actualDeliveryDate?: string;
  totalAmount: number;
  paidAmount: number;
  remainingAmount: number;
  status: KitchenContractStatus;
  milestones: ContractMilestone[];
  warrantyYears?: number;
  technicianName?: string;
  notes?: string;
  terms?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface QuotationItem {
  productId?: string;
  name: string;
  sku?: string;
  description?: string;
  quantity: number;
  unitPrice: number;
  discount?: number;
  vatPercent?: number;
  vatAmount?: number;
  total: number;
}

export type QuotationStatus = 'Draft' | 'Sent' | 'Accepted' | 'Rejected' | 'Expired' | 'Converted';

export interface Quotation {
  id: string;
  quotationNumber: string;
  date: string;
  validUntil: string;
  customerId?: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  customerAddress?: string;
  taxNumber?: string;
  items: QuotationItem[];
  subtotal: number;
  discount: number;
  vatTotal: number;
  total: number;
  status: QuotationStatus;
  convertedOrderId?: string;
  notes?: string;
  terms?: string;
  paymentTerms?: string;
  deliveryTerms?: string;
  preparedBy?: string;
  userId?: string;
  createdAt?: string;
}

export interface RepairInvoice {
  id: string;
  repairNumber: string;
  date: string;
  customerId: string;
  items: {
    description: string;
    cost: number;
  }[];
  totalAmount: number;
  status: 'Pending' | 'In Progress' | 'Ready' | 'Delivered' | 'Cancelled';
  notes?: string;
  expectedReturnDate?: string;
  deviceType?: string;
  brandModel?: string;
  serialNumber?: string;
  problemDescription?: string;
  technicianName?: string;
  priority?: 'Normal' | 'High' | 'Urgent';
  warrantyStatus?: 'Under Warranty' | 'Out of Warranty';
  paidAmount?: number;
  paymentStatus?: 'Paid' | 'Partial' | 'Unpaid';
  photos?: string[];
  beforeImageUrl?: string;
  afterImageUrl?: string;
}

export interface Product {
  id: string;
  name: string;
  nameAr?: string;
  sku: string;
  barcode: string;
  category: string;
  subcategory?: string;
  supplierId: string;
  purchasePrice: number;
  salePrice: number;
  stock: number;
  lowStockThreshold: number;
  warrantyMonths?: number;
  imageUrl?: string;
  galleryImages?: string[];
  description?: string;
  descriptionAr?: string;
  descriptionEn?: string;
  specs?: Record<string, string>;
  showInStore?: boolean;
  storeBadges?: ('featured' | 'new' | 'bestseller')[];
  outOfStockMode?: 'show' | 'hide' | 'inquiry';
  status: 'Active' | 'Inactive';
}

export interface OrderItem {
  productId: string;
  name?: string;
  quantity: number;
  price: number;
  vatPercent?: number;
  vatAmount?: number;
  serialNumber?: string;
  warrantyMonths?: number;
  warrantyEndDate?: string;
}

export interface Order {
  id:string;
  orderNumber: string;
  date: string;
  customerId: string;
  items: OrderItem[];
  subtotal: number;
  discount: number;
  total: number;
  paymentMethod: 'Cash' | 'Card' | 'BenefitPay' | 'Split';
  splitDetails?: {
    cashAmount: number;
    electronicAmount: number;
    electronicMethod: 'BenefitPay' | 'Card';
  };
  benefitPayRef?: string;
  employeeId: string;
  deliveryFee?: number;
  sourceRequestId?: string;
  status: 'Completed' | 'Pending' | 'Shipped' | 'Cancelled';
  pointsEarned?: number;
  pointsRedeemed?: number;
  loyaltyDiscount?: number;
  customerName?: string;
  customerPhone?: string;
  customerAddress?: string;
  source?: 'POS' | 'OMS' | 'Online Store';
  verificationToken?: string;
  storeStatus?: 'New' | 'Under Review' | 'Confirmed' | 'Preparing' | 'Out for Delivery' | 'Completed' | 'Cancelled';
  stockReserved?: boolean;
  stockDeducted?: boolean;
  invoiceLocked?: boolean;
  couponCode?: string;
  couponDiscount?: number;
  promotionIds?: string[];
  bundleIds?: string[];
  deliveryZone?: string;
  costOfGoodsSold?: number;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  email?: string;
  region?: string;
  address?: string;
  commercialRegister?: string;
  taxNumber?: string;
  notes?: string;
  joinDate: string;
  category?: 'Individual' | 'Commercial' | 'VIP' | 'Wholesale';
  creditLimit?: number;
  balance?: number;
  loyaltyPoints?: number;
}

export interface Expense {
  id: string;
  date: string;
  category: 'Rent' | 'Salaries' | 'Utilities' | 'Supplies' | 'Other';
  description: string;
  amount: number;
  orderId?: string;
}

export interface Supplier {
  id: string;
  name: string;
  contactPerson: string;
  phone: string;
  email?: string;
  category?: string;
  paymentTerms?: string;
  address?: string;
  notes?: string;
}

export interface Employee {
  id: string;
  name: string;
}

export interface Driver {
  id: string;
  name: string;
  phone?: string;
  vehicle?: string;
  status?: 'Available' | 'Busy' | 'Off-duty';
}

export interface Delivery {
  id: string;
  orderId: string;
  customerId: string;
  address: string;
  status: 'Pending' | 'Out for Delivery' | 'Delivered';
  deliveryDate?: string;
  driverId?: string;
  estimatedDeliveryTime?: string;
  currentLocation?: { lat: number; lng: number };
  route?: { lat: number; lng: number }[];
  notes?: string;
  deliveryFee?: number;
  recipientPhone?: string;
  createdAt?: string;
  proofImageUrl?: string;
  deliveredAt?: string;
  recipientSignature?: string;
}


export interface PurchaseOrderItem {
  productId: string;
  quantity: number;
  purchasePrice: number;
}

export interface PurchaseOrder {
  id: string;
  poNumber: string;
  date: string;
  supplierId: string;
  items: PurchaseOrderItem[];
  totalAmount: number;
  status: 'Pending' | 'Partial' | 'Received';
}

export type UserRole = 'Admin' | 'Sales Manager' | 'Accountant' | 'Warehouse Staff' | 'Delivery' | 'Salesperson' | 'Maintenance';

export type StorePermission =
  | 'store_manage'
  | 'store_design'
  | 'store_products'
  | 'store_pricing'
  | 'store_promotions'
  | 'store_bundles'
  | 'store_publish'
  | 'store_orders'
  | 'store_reports';

export interface User {
  id: string; // Firebase Auth UID
  name: string;
  email: string;
  role: UserRole;
  permissions: Screen[];
  storePermissions?: StorePermission[];
  status: 'Active' | 'Inactive';
  imageUrl?: string;
  pin?: string; // 4 to 6 digit security PIN for quick login
}

export interface LoginLog {
  id: string;
  userId: string;
  userName: string;
  userEmail?: string;
  userRole?: string;
  method: 'PIN' | 'Password' | 'Logout';
  status: 'Success' | 'Failed';
  platform: 'Desktop' | 'Web' | 'Tablet';
  identifier?: string;
  reason?: string;
  date: string;
}

export interface AppNotification {
  id: string;
  messageKey: string;
  messageParams?: { [key: string]: any };
  read: boolean;
  date: string;
  screen: Screen;
  relatedId?: string;
}

export interface RequestItem {
    productId: string;
    quantity: number;
    name?: string;
    sku?: string;
    estimatedPrice?: number;
    isCustom?: boolean;
    notes?: string;
}

export interface Request {
    id: string;
    customerName: string;
    customerPhone: string;
    customerAddress?: string;
    date: string;
    items: RequestItem[];
    status: 'Pending' | 'Processing' | 'Completed' | 'Cancelled';
    notes?: string;
    source?: 'website' | 'showroom';
  requestType?: 'special_item' | 'store_order';
  orderNumber?: string;
  customerId?: string;
  paymentMethod?: 'Cash' | 'BenefitPay';
  subtotal?: number;
  deliveryFee?: number;
  total?: number;
  deliveryMethod?: 'delivery' | 'pickup';
  approvedOrderId?: string;
    isOutOfStockRequest?: boolean;
}

// ============================================================
// UNIFIED STOREFRONT MANAGEMENT TYPES (CENTRALIZED ACROSS ALL CHANNELS)
// ============================================================

export interface StoreDeliveryZone {
  id: string;
  nameAr: string;
  nameEn: string;
  fee: number;
  estimatedTimeAr: string;
  estimatedTimeEn: string;
  enabled: boolean;
}

export interface StoreBanner {
  id: string;
  titleAr: string;
  titleEn: string;
  subtitleAr?: string;
  subtitleEn?: string;
  imageUrl?: string;
  ctaTextAr?: string;
  ctaTextEn?: string;
  ctaLink?: string;
  enabled: boolean;
  order: number;
}

export interface StoreHomeSection {
  id: 'hero' | 'guarantees' | 'promotions' | 'bundles' | 'featured' | 'catalog';
  labelAr: string;
  labelEn: string;
  enabled: boolean;
  order: number;
}

export interface StoreMenuLink {
  id: string;
  labelAr: string;
  labelEn: string;
  target: string;
  enabled: boolean;
}

export interface StoreConfigData {
  // 1. General Settings
  storeEnabled: boolean;
  maintenanceMode: boolean;
  maintenanceMessageAr: string;
  maintenanceMessageEn: string;
  storeNameAr: string;
  storeNameEn: string;
  logoUrl?: string;
  phone: string;
  whatsapp: string;
  email: string;
  addressAr: string;
  addressEn: string;
  hoursWeekdayAr: string;
  hoursWeekdayEn: string;
  hoursFridayAr: string;
  hoursFridayEn: string;
  defaultLanguage: 'ar' | 'en';
  currency: 'BHD';
  socialLinks: {
    instagram?: string;
    facebook?: string;
    tiktok?: string;
    snapchat?: string;
    youtube?: string;
  };
  seo: {
    titleAr: string;
    titleEn: string;
    descriptionAr: string;
    descriptionEn: string;
    keywords?: string;
  };

  // 2. Design & Appearance
  design: {
    primaryColor: string;
    accentColor: string;
    fontFamily: 'Cairo' | 'IBM Plex Sans Arabic' | 'Tajawal';
    productCardStyle: 'luxury' | 'compact' | 'minimal';
    heroTitleAr: string;
    heroTitleHighlightAr: string;
    heroTitleEn: string;
    heroTitleHighlightEn: string;
    heroSubtitleAr: string;
    heroSubtitleEn: string;
    warrantyTextAr: string;
    warrantyTextEn: string;
    deliveryTextAr: string;
    deliveryTextEn: string;
    paymentTextAr: string;
    paymentTextEn: string;
    floatingAskLabelAr: string;
    floatingAskLabelEn: string;
    footerAboutAr: string;
    footerAboutEn: string;
    banners: StoreBanner[];
    homeSections: StoreHomeSection[];
    headerLinks: StoreMenuLink[];
  };

  // 3. Payment & Delivery
  payment: {
    cashOnDeliveryEnabled: boolean;
    benefitPayEnabled: boolean;
    benefitPayNumber?: string;
    cardOnDeliveryEnabled: boolean;
  };
  delivery: {
    deliveryEnabled: boolean;
    showroomPickupEnabled: boolean;
    freeDeliveryEnabled: boolean;
    freeDeliveryThreshold: number; // 0 = always free
    defaultDeliveryFee: number;
    minOrderAmount: number;
    defaultEstimatedTimeAr: string;
    defaultEstimatedTimeEn: string;
    zones: StoreDeliveryZone[];
  };

  // 4. Financial Controls & Notifications
  financial: {
    minProfitMarginPercent: number;
    warnBelowCost: boolean;
    blockBelowCost: boolean;
    vatPercent: number;
  };
  notifications: {
    adminOrderAlertEnabled: boolean;
    lowStockAlertEnabled: boolean;
    expiringPromoAlertEnabled: boolean;
    customerConfirmTemplateAr: string;
    statusUpdateTemplateAr: string;
  };
}

export interface StoreConfigRevision {
  id: string;
  savedAt: string;
  savedBy: string;
  note?: string;
  data: StoreConfigData;
}

export interface StoreConfigDocument {
  id: string; // 'main'
  published: StoreConfigData;
  draft: StoreConfigData;
  hasUnpublishedChanges: boolean;
  scheduledPublishAt?: string | null;
  lastUpdatedAt: string;
  lastUpdatedBy: string;
  lastPublishedAt?: string;
  lastPublishedBy?: string;
  revisions: StoreConfigRevision[];
}

export interface Promotion {
  id: string;
  nameAr: string;
  nameEn: string;
  descriptionAr?: string;
  descriptionEn?: string;
  bannerImageUrl?: string;
  scope: 'product' | 'products' | 'category' | 'all';
  productIds?: string[];
  category?: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  maxDiscountAmount?: number;
  startDate: string;
  endDate: string;
  showCountdown: boolean;
  showHomeBanner: boolean;
  isSeasonal?: boolean;
  priority: number; // higher wins
  stackable: boolean;
  active: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface Coupon {
  id: string;
  code: string;
  nameAr: string;
  nameEn?: string;
  type: 'percentage' | 'fixed' | 'quantity_tier' | 'first_order' | 'bogo';
  discountValue: number;
  minOrderAmount?: number;
  minQuantity?: number;
  buyQuantity?: number; // for BOGO
  getFreeQuantity?: number; // for BOGO
  maxDiscountAmount?: number;
  usageLimit?: number;
  usedCount: number;
  startDate: string;
  endDate: string;
  stackable: boolean;
  priority: number;
  active: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface BundleComponent {
  productId: string;
  quantity: number;
}

export interface ProductBundle {
  id: string;
  nameAr: string;
  nameEn: string;
  descriptionAr?: string;
  descriptionEn?: string;
  imageUrl?: string;
  items: BundleComponent[];
  bundlePrice: number;
  startDate?: string;
  endDate?: string;
  showOnHome: boolean;
  active: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface StorePage {
  id: string;
  slug: string;
  titleAr: string;
  titleEn: string;
  contentAr: string;
  contentEn: string;
  pageType: 'about' | 'contact' | 'faq' | 'privacy' | 'terms' | 'returns' | 'shipping' | 'custom';
  published: boolean;
  updatedAt?: string;
  updatedBy?: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  userId: string;
  userName: string;
  module: 'store_config' | 'design' | 'products' | 'pricing' | 'promotions' | 'coupons' | 'bundles' | 'orders' | 'pages' | 'permissions';
  action: string;
  entityId?: string;
  summary: string;
}
