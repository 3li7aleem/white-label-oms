// Supabase-only data layer for the web app. The desktop build swaps this module for src/desktop/localService.ts.
import { compressAndResizeImage } from './utils/imageUtils';
import { buildOrderVerificationToken } from '../lib/invoiceCrypto';
import {
  createSupabaseStaffAccount,
  deactivateSupabaseStaff,
  setSupabaseStaffPassword,
  setSupabaseStaffRole,
  sellerPin,
  signInSupabaseStaff,
  supabaseStaffAuth,
} from './supabaseStaffAuth';
import {
  createSupabaseRecord,
  deleteSupabaseRecord,
  getSupabaseRecord,
  getPublicInvoiceShare,
  callSupabaseRpc,
  uploadSupabaseObject,
  listSupabaseRecords,
  saveSupabaseRecord,
  subscribeSupabaseCollection,
} from './supabaseRecords';
import { 
  Product, Order, Customer, Expense, Supplier, Driver, Delivery, User, PurchaseOrder, AppNotification, Request, RepairInvoice, Quotation, KitchenContract 
} from '../types';

// Operation Types for error handling
enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

function toError(error: unknown, operationType: OperationType, path: string | null): never {
  const message = error instanceof Error ? error.message : String(error);
  console.error('Data error:', operationType, path, message);
  throw error instanceof Error ? error : new Error(message);
}

/**
 * Loading user's data (polling subscription against Supabase)
 */
export const subscribeToCollection = <T,>(
  collectionName: string,
  setter: (data: T[]) => void,
  _orderField?: string,
  _maxDocuments?: number
) => subscribeSupabaseCollection<T>(collectionName, setter);

/** Active staff id from the Supabase session (falls back to the payload id). */
export const getActiveUserId = (payloadUserId?: string): string => {
  if (payloadUserId && typeof payloadUserId === 'string' && payloadUserId.trim()) return payloadUserId.trim();
  return 'system';
};

/** Removes undefined values deeply so records serialize cleanly to JSON. */
export const sanitizeRecordData = <T = any>(data: T): T => {
  if (data === undefined || data === null) return null as any;
  if (Array.isArray(data)) return data.filter(item => item !== undefined).map(item => sanitizeRecordData(item)) as any;
  if (data instanceof Date) return data;
  if (typeof data === 'object') {
    const clean: Record<string, any> = {};
    for (const [key, value] of Object.entries(data as Record<string, any>)) {
      if (value !== undefined) clean[key] = sanitizeRecordData(value);
    }
    return clean as any;
  }
  return data;
};

/**
 * Ensures that any data URL image in the payload is compressed down to a safe size (< 90KB)
 * so that the Firestore document never approaches the 1MB document limit.
 */
export const ensureSafePayloadImages = async <T extends Record<string, any>>(obj: T): Promise<T> => {
  if (!obj || typeof obj !== 'object') return obj;
  for (const key of Object.keys(obj)) {
    const val = obj[key];
    if (typeof val === 'string' && val.startsWith('data:image') && val.length > 70000) {
      try {
        const isAvatar = key === 'imageUrl' || key === 'profileImage';
        obj[key as keyof T] = await compressAndResizeImage(val, {
          maxWidth: isAvatar ? 320 : 800,
          maxHeight: isAvatar ? 320 : 800,
          quality: 0.8,
          maxBytes: isAvatar ? 80 * 1024 : 180 * 1024,
        }) as any;
      } catch (err) {
        console.warn('Image payload optimization skipped:', err);
      }
    }
  }
  return obj;
};

/**
 * CRUD Helpers
 */
const touchesSync = (collectionName: string) => ['orders', 'requests'].includes(collectionName);

export const createItem = async (collectionName: string, payload: any) => {
  try {
    const safePayload = await ensureSafePayloadImages({ ...(payload || {}) });
    const now = new Date().toISOString();
    return await createSupabaseRecord(collectionName, {
      ...safePayload,
      createdAt: safePayload.createdAt || now,
      updatedAt: now,
      ...(touchesSync(collectionName) ? { syncUpdatedAt: now } : {}),
    });
  } catch (error) {
    toError(error, OperationType.CREATE, collectionName);
  }
};

export const updateItem = async (collectionName: string, id: string, payload: any) => {
  try {
    const safePayload = await ensureSafePayloadImages({ ...payload });
    const now = new Date().toISOString();
    return await saveSupabaseRecord(collectionName, id, {
      ...safePayload,
      updatedAt: now,
      ...(touchesSync(collectionName) ? { syncUpdatedAt: now } : {}),
    });
  } catch (error) {
    toError(error, OperationType.UPDATE, `${collectionName}/${id}`);
  }
};

const bahrainDay = (date = new Date()) => {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Bahrain', calendar: 'gregory', numberingSystem: 'latn', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date);
  const v = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return `${v.year}-${v.month}-${v.day}`;
};

export const StoreVisitorService = {
  recordVisit: async () => {
    const day = bahrainDay();
    const storageKey = `mh_store_visit_${day}`;
    try { if (localStorage.getItem(storageKey)) return false; } catch {}
    let visitorId: string | null = null;
    try { visitorId = localStorage.getItem('mh_store_visitor_id'); } catch {}
    if (!visitorId) {
      visitorId = crypto.randomUUID().replaceAll('-', '');
      try { localStorage.setItem('mh_store_visitor_id', visitorId); } catch {}
    }
    const counted = await callSupabaseRpc<boolean>('record_store_visit', { p_visitor_id: visitorId, p_day: day });
    try { localStorage.setItem(storageKey, '1'); } catch {}
    return counted === true;
  },
  getStats: async () => {
    const result = await callSupabaseRpc<{ total?: number; today?: number }>('store_visitor_stats', { p_day: bahrainDay() });
    return { total: Number(result?.total || 0), today: Number(result?.today || 0) };
  }
};

export const deleteItem = async (collectionName: string, id: string) => {
  try {
    return await deleteSupabaseRecord(collectionName, id);
  } catch (error) {
    toError(error, OperationType.DELETE, `${collectionName}/${id}`);
  }
};

/**
 * Storage (Supabase Storage). Buckets are created by supabase/migrations/202612050007_visitors_storage.sql.
 */
const uploadImage = async (bucket: string, folder: string, file: File | Blob, name: string): Promise<string> => {
  const safeFolder = folder.replace(/[^a-zA-Z0-9_-]/g, '_');
  return uploadSupabaseObject(bucket, `${safeFolder}/${name}`, file);
};

export const uploadFile = async (file: File, featureName: string, itemId: string) => {
  if (!file.type.startsWith('image/')) throw new Error('Please select an image file.');
  const blob = await compressAndResizeImage(file, { maxWidth: 1600, maxHeight: 1600, quality: 0.82, maxBytes: 400 * 1024 })
    .then(url => fetch(url).then(r => r.blob()));
  return uploadImage('product-images', `${featureName}/${itemId}`, blob, `${Date.now()}.jpg`);
};

export const uploadStoreBannerImage = async (file: File, bannerId: string): Promise<string> => {
  if (!file.type.startsWith('image/')) throw new Error('Please select an image file.');
  const compressedDataUrl = await compressAndResizeImage(file, { maxWidth: 1800, maxHeight: 1000, quality: 0.82, maxBytes: 350 * 1024 });
  const imageBlob = await fetch(compressedDataUrl).then(response => response.blob());
  return uploadImage('store-banners', bannerId, imageBlob, `${Date.now()}.jpg`);
};

export const deleteFile = async (_path: string) => {};

export const getSignedUrl = async (path: string | undefined | null) => path || null;

const recentOrdersCache = new Map<string, Order>();

/**
 * Specific Services
 */
export const ProductService = {
  add: (product: Omit<Product, 'id'>) => createItem('products', product),
  update: (id: string, product: Partial<Product>) => updateItem('products', id, product),
  adjustStock: async (id: string, delta: number, fallbackStock = 0): Promise<number> => {
    try {
      const product = await getSupabaseRecord<any>('products', id);
      const next = Math.max(0, Math.round(Number(product?.stock ?? fallbackStock) + Number(delta || 0)));
      await saveSupabaseRecord('products', id, { stock: next, updatedAt: new Date().toISOString() });
      return next;
    } catch (error) {
      toError(error, OperationType.UPDATE, `products/${id}`);
    }
  },
  delete: (id: string) => deleteItem('products', id),
};

export const OrderService = {
  add: async (order: Omit<Order, 'id'>) => {
    if (!(await supabaseStaffAuth.getSession())) {
      throw Object.assign(new Error('Sign in as staff before creating a sale.'), {
        code: 'staff-sign-in-required'
      });
    }
    const verificationToken =
      (order as Partial<Order>).verificationToken ||
      buildOrderVerificationToken(order as any);
    const created = await createItem('orders', { ...order, verificationToken });
    if (created && created.id) {
      recentOrdersCache.set(created.id, created as Order);
      try {
        if (typeof localStorage !== 'undefined' && typeof localStorage.getItem === 'function') {
          const prev = JSON.parse(localStorage.getItem('oms_recent_verified_orders') || '[]');
          const next = [created, ...(Array.isArray(prev) ? prev.filter((o: any) => o?.id !== created.id) : [])].slice(0, 20);
          localStorage.setItem('oms_recent_verified_orders', JSON.stringify(next));
        }
      } catch {}
    }
    return created;
  },
  allocateNextOrderNumber: async (fallbackOrders: Order[] = []): Promise<string> => {
    let docsToScan: Array<{ orderNumber?: string }> = fallbackOrders || [];
    if (!docsToScan.length) {
      try {
        docsToScan = await listSupabaseRecords<{ orderNumber?: string }>('orders');
      } catch {}
    }
    let maxOrderSeq = 1000;
    for (const o of docsToScan) {
      if (o?.orderNumber) {
        const m = String(o.orderNumber).match(/(\d+)/);
        if (m) {
          const n = parseInt(m[1], 10);
          if (n >= maxOrderSeq && n < 999999) maxOrderSeq = n;
        }
      }
    }
    return `ORD-${maxOrderSeq + 1}`;
  },
  getById: async (id: string): Promise<Order | null> => {
    if (!id) return null;
    if (recentOrdersCache.has(id)) return recentOrdersCache.get(id)!;
    try {
      const loaded = await getSupabaseRecord<Order>('orders', id);
      if (loaded) recentOrdersCache.set(id, loaded);
      return loaded;
    } catch {}
    return null;
  },
  update: (id: string, order: Partial<Order>) => updateItem('orders', id, order),
  delete: (id: string) => {
    recentOrdersCache.delete(id);
    return deleteItem('orders', id);
  },
};

export const CustomerService = {
  add: (customer: Omit<Customer, 'id'>) => createItem('customers', customer),
  update: (id: string, customer: Partial<Customer>) => updateItem('customers', id, customer),
  delete: (id: string) => deleteItem('customers', id),
};

export const ExpenseService = {
  add: (expense: Omit<Expense, 'id'>) => createItem('expenses', expense),
  update: (id: string, expense: Partial<Expense>) => updateItem('expenses', id, expense),
  delete: (id: string) => deleteItem('expenses', id),
};

export const SupplierService = {
  add: (supplier: Omit<Supplier, 'id'>) => createItem('suppliers', supplier),
  update: (id: string, supplier: Partial<Supplier>) => updateItem('suppliers', id, supplier),
  delete: (id: string) => deleteItem('suppliers', id),
};

export const DriverService = {
  add: (driver: Omit<Driver, 'id'>) => createItem('drivers', driver),
  update: (id: string, driver: Partial<Driver>) => updateItem('drivers', id, driver),
  delete: (id: string) => deleteItem('drivers', id),
};

export const DeliveryService = {
  add: (delivery: Omit<Delivery, 'id'>) => createItem('deliveries', delivery),
  update: (id: string, delivery: Partial<Delivery>) => updateItem('deliveries', id, delivery),
  delete: (id: string) => deleteItem('deliveries', id),
};

export const PurchaseOrderService = {
  add: (po: Omit<PurchaseOrder, 'id'>) => createItem('purchase_orders', po),
  update: (id: string, po: Partial<PurchaseOrder>) => updateItem('purchase_orders', id, po),
  delete: (id: string) => deleteItem('purchase_orders', id),
};

export const publishInvoiceShare = (token: string, snapshot: object): Promise<void> =>
  saveSupabaseRecord('invoice_shares', token, { snapshot }).then(() => undefined);

export const getSupabaseInvoiceShare = (token: string) => getPublicInvoiceShare(token);

export const RequestService = {
  add: (req: Omit<Request, 'id'>) => createItem('requests', req),
  update: (id: string, req: Partial<Request>) => updateItem('requests', id, req),
  delete: (id: string) => deleteItem('requests', id),
};

export const RepairService = {
  add: (repair: Omit<RepairInvoice, 'id'>) => createItem('repairs', repair),
  update: (id: string, repair: Partial<RepairInvoice>) => updateItem('repairs', id, repair),
  delete: (id: string) => deleteItem('repairs', id),
};

export const QuotationService = {
  add: (quotation: Omit<Quotation, 'id'>) => createItem('quotations', quotation),
  update: (id: string, quotation: Partial<Quotation>) => updateItem('quotations', id, quotation),
  delete: (id: string) => deleteItem('quotations', id),
};

export const KitchenContractService = {
  add: (contract: Omit<KitchenContract, 'id'>) => createItem('contracts', contract),
  update: (id: string, contract: Partial<KitchenContract>) => updateItem('contracts', id, contract),
  delete: (id: string) => deleteItem('contracts', id),
};

export const NotificationService = {
  add: (notification: Omit<AppNotification, 'id'>) => createItem('notifications', notification),
  update: (id: string, notification: Partial<AppNotification>) => updateItem('notifications', id, notification),
  delete: (id: string) => deleteItem('notifications', id),
};

export const StoreConfigService = {
  get: async (id: string = 'main') => {
    try {
      return await getSupabaseRecord<any>('store_config', id);
    } catch (error) {
      console.warn('StoreConfigService.get failed:', error);
      return null;
    }
  },
  upsert: async (id: string, data: any) => {
    try {
      return await saveSupabaseRecord('store_config', id, { ...data, updatedAt: new Date().toISOString() });
    } catch (error) {
      toError(error, OperationType.WRITE, `store_config/${id}`);
    }
  },
};

export const PromotionService = {
  add: (promo: any) => createItem('promotions', promo),
  update: (id: string, promo: any) => updateItem('promotions', id, promo),
  delete: (id: string) => deleteItem('promotions', id),
};

export const CouponService = {
  add: (coupon: any) => createItem('coupons', coupon),
  update: (id: string, coupon: any) => updateItem('coupons', id, coupon),
  delete: (id: string) => deleteItem('coupons', id),
};

export const BundleService = {
  add: (bundle: any) => createItem('bundles', bundle),
  update: (id: string, bundle: any) => updateItem('bundles', id, bundle),
  delete: (id: string) => deleteItem('bundles', id),
};

export const StorePageService = {
  add: (page: any) => createItem('store_pages', page),
  update: (id: string, page: any) => updateItem('store_pages', id, page),
  delete: (id: string) => deleteItem('store_pages', id),
};

export const AuditLogService = {
  add: (entry: any) => createItem('audit_logs', entry),
};

export const authService = {
  login: (email: string, password: string) => signInSupabaseStaff(email, password),
  register: async (_email: string, _password: string): Promise<any> => {
    throw new Error('Employee accounts must be created and assigned a role by an Admin.');
  },
  logout: () => supabaseStaffAuth.logout(),
  signInAnonymously: async () => null,
  sendPasswordResetEmail: (email: string) => supabaseStaffAuth.sendPasswordResetEmail(email),
  onIdTokenChanged: (callback: (user: any) => void) => supabaseStaffAuth.onIdTokenChanged(callback),
  onAuthStateChanged: (callback: (user: any) => void) => supabaseStaffAuth.onAuthStateChanged(callback),
  ensureAuth: async () => (await supabaseStaffAuth.getSession()) ?? null
};

const pinFitsRole = (pin: string, role: 'Admin' | 'Seller') => (role === 'Admin' ? /^\d{8}$/ : /^\d{6}$/).test(pin);

export const UserService = {
  add: async (user: Omit<User, 'id'> & { password?: string; uid?: string }) => {
    const { password, uid: _uid, ...userProfile } = user;
    if (!password) throw new Error('A password is required to create a staff login.');
    const staffRole = userProfile.role === 'Admin' ? 'Admin' : 'Seller';
    if (userProfile.pin && !pinFitsRole(String(userProfile.pin), staffRole)) {
      throw new Error(staffRole === 'Admin' ? 'رمز المدير يجب أن يتكون من ثمانية أرقام.' : 'رمز البائع يجب أن يتكون من ستة أرقام.');
    }
    const created = await createSupabaseStaffAccount(userProfile.email, password, userProfile.name, staffRole);
    const { pin, ...publicProfile } = userProfile;
    const safeProfile = await ensureSafePayloadImages(publicProfile);
    const now = new Date().toISOString();
    const userData = sanitizeRecordData({ ...safeProfile, userId: created.id, createdAt: now, updatedAt: now });
    await saveSupabaseRecord('users', created.id, userData, false);
    if (pin) await sellerPin('assign', String(pin), created.id);
    return { id: created.id, ...safeProfile };
  },
  update: async (id: string, user: Partial<User>) => {
    if (user.pin && user.role && !pinFitsRole(String(user.pin), user.role === 'Admin' ? 'Admin' : 'Seller')) {
      throw new Error(user.role === 'Admin' ? 'رمز المدير يجب أن يتكون من ثمانية أرقام.' : 'رمز البائع يجب أن يتكون من ستة أرقام.');
    }
    if (user.role) await setSupabaseStaffRole(id, user.role === 'Admin' ? 'Admin' : 'Seller');
    if ((user as any).password) {
      await setSupabaseStaffPassword(id, String((user as any).password));
      const { password: _pw, ...rest } = user as any;
      user = rest;
    }
    if (user.pin) {
      const { pin, ...profile } = user;
      await sellerPin('assign', String(pin), id);
      return updateItem('users', id, { ...profile, pin: null });
    }
    return updateItem('users', id, user);
  },
  delete: async (id: string) => {
    await deactivateSupabaseStaff(id);
    return deleteItem('users', id);
  },
  getProfile: async (id: string) => getSupabaseRecord<User>('users', id),
};
