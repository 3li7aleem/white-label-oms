import React, { createContext, useState, useContext, useMemo, useCallback, useEffect, useRef } from 'react';
import {
  Product, Order, Customer, Expense, Supplier, Employee, Delivery, User, Driver, PurchaseOrder, Screen, AppNotification, LoginLog, OrderItem, PurchaseOrderItem, Request, UserRole, RepairInvoice, Quotation, QuotationItem, KitchenContract
} from '../types';
import { ROLE_PERMISSIONS } from '../constants';
import { 
  subscribeToCollection, 
  ProductService, 
  OrderService, 
  CustomerService, 
  ExpenseService, 
  SupplierService, 
  DriverService, 
  DeliveryService, 
  PurchaseOrderService,
  RequestService,
  RepairService,
  QuotationService,
  KitchenContractService,
  NotificationService,
  UserService,
  authService
} from '../src/dataService';
import { compressAndResizeImage } from '../src/utils/imageUtils';
import { getBahrainDateString } from '../lib/utils';
import { supabaseStaffAuth } from '../src/supabaseStaffAuth';

export interface NavigationFilter {
  screen: Screen;
  filter: string;
  payload?: any;
}

interface AppContextType {
  // State
  isLoading: boolean;
  currentUser: User | null;
  view: 'website' | 'oms';
  activeScreen: Screen;
  selectedItemId: string | null;
  navigationFilter: NavigationFilter | null;
  globalSearchQuery: string;
  isSidebarOpen: boolean;
  isMobileMenuOpen: boolean;
  products: Product[];
  orders: Order[];
  customers: Customer[];
  expenses: Expense[];
  suppliers: Supplier[];
  employees: Employee[];
  drivers: Driver[];
  deliveries: Delivery[];
  users: User[];
  purchaseOrders: PurchaseOrder[];
  notifications: AppNotification[];
  loginLogs: LoginLog[];
  requests: Request[];
  repairs: RepairInvoice[];
  quotations: Quotation[];
  contracts: KitchenContract[];
  
  // Actions
  setView: (view: 'website' | 'oms') => void;
  setActiveScreen: (screen: Screen) => void;
  setSelectedItemId: (id: string | null) => void;
  setNavigationFilter: (nav: NavigationFilter | null) => void;
  navigateWithFilter: (screen: Screen, filter: string, payload?: any) => void;
  setGlobalSearchQuery: (query: string) => void;
  toggleSidebar: () => void;
  toggleMobileMenu: () => void;
  
  // Auth
  login: (email: string, password: string) => Promise<any>;
  loginWithPin: (pin: string) => Promise<User>;
  logout: () => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<any>;
  sendPasswordResetEmail: (email: string) => Promise<void>;
  
  // Data mutations
  addOrder: (newOrderData: Omit<Order, 'id' | 'orderNumber' | 'status'>, deliveryOption: 'none' | 'charge' | 'free', creatingFromRequestId?: string) => Promise<string | void>;
  getOrderById?: (orderId: string) => Promise<Order | null>;
  updateOrder: (orderId: string, updatedOrderData: Omit<Order, 'id' | 'orderNumber' | 'status'>, originalOrderItems: OrderItem[]) => Promise<void>;
  updateOrderStatus: (orderId: string, status: Order['status']) => Promise<void>;
  deleteOrder: (orderId: string) => Promise<void>;
  addProduct: (newProductData: Omit<Product, 'id'>) => Promise<void>;
  updateProduct: (productId: string, updatedProductData: Partial<Omit<Product, 'id'>>) => Promise<void>;
  deleteProduct: (productId: string) => Promise<void>;
  toggleProductStatus: (productId: string) => Promise<void>;
  addCustomer: (newCustomerData: Omit<Customer, 'id' | 'joinDate'>) => Promise<string | void>;
  updateCustomer: (customerId: string, updatedCustomerData: Partial<Customer>) => Promise<void>;
  deleteCustomer: (customerId: string) => Promise<void>;
  addExpense: (newExpenseData: Omit<Expense, 'id'>) => Promise<void>;
  updateExpense: (expenseId: string, updatedExpenseData: Partial<Expense>) => Promise<void>;
  deleteExpense: (expenseId: string) => Promise<void>;
  addSupplier: (newSupplierData: Omit<Supplier, 'id'>) => Promise<void>;
  updateSupplier: (supplierId: string, updatedSupplierData: Partial<Supplier>) => Promise<void>;
  deleteSupplier: (supplierId: string) => Promise<void>;
  addDelivery: (orderId: string, driverId?: string, customAddress?: string, notes?: string) => Promise<void>;
  updateDelivery: (deliveryId: string, updatedData: Partial<Delivery>) => Promise<void>;
  updateDeliveryStatus: (deliveryId: string, status: Delivery['status']) => Promise<void>;
  deleteDelivery: (deliveryId: string) => Promise<void>;
  addDriver: (name: string, phone?: string, vehicle?: string) => Promise<void>;
  deleteDriver: (driverId: string) => Promise<void>;
  importCustomers: (newCustomers: Omit<Customer, 'id' | 'joinDate'>[]) => Promise<void>;
  importProducts: (newProducts: Omit<Product, 'id' | 'status'>[]) => Promise<void>;
  addUser: (newUserData: Omit<User, 'id'> & { password?: string }) => Promise<void>;
  updateUser: (userId: string, updatedUserData: Partial<Omit<User, 'id'>>) => Promise<void>;
  uploadProfilePicture: (userId: string, file: File) => Promise<string>;
  uploadProductImage: (file: File, productId?: string) => Promise<string>;
  deleteUser: (userId: string) => Promise<void>;
  addPurchaseOrder: (newPOData: Omit<PurchaseOrder, 'id' | 'poNumber'>) => Promise<void>;
  receivePurchaseOrder: (orderId: string) => Promise<void>;
  addNotification: (messageKey: string, screen: Screen, messageParams?: { [key: string]: string | number }, relatedId?: string) => Promise<void>;
  markNotificationAsRead: (notificationId: string) => Promise<void>;
  addRequest: (requestData: Omit<Request, 'id' | 'date' | 'status'>) => Promise<string | void>;
  submitStorefrontOrder: (payload: {
    items: OrderItem[];
    customerName: string;
    customerPhone: string;
    customerAddress: string;
    paymentMethod: 'Cash' | 'BenefitPay';
    deliveryFee: number;
  }) => Promise<{ orderId: string; orderNumber: string }>;
  updateRequestStatus: (requestId: string, status: Request['status']) => Promise<void>;
  deleteRequest: (requestId: string) => Promise<void>;
  updateRequest: (requestId: string, updatedData: Partial<Request>) => Promise<void>;
  addRepair: (repairData: Omit<RepairInvoice, 'id' | 'repairNumber'>) => Promise<void>;
  updateRepairStatus: (repairId: string, status: RepairInvoice['status']) => Promise<void>;
  deleteRepair: (repairId: string) => Promise<void>;
  updateRepair: (repairId: string, updatedData: Partial<RepairInvoice>) => Promise<void>;
  addQuotation: (quotationData: Omit<Quotation, 'id'>) => Promise<string | void>;
  updateQuotation: (quotationId: string, updatedData: Partial<Quotation>) => Promise<void>;
  updateQuotationStatus: (quotationId: string, status: Quotation['status']) => Promise<void>;
  deleteQuotation: (quotationId: string) => Promise<void>;
  convertQuotationToOrder: (quotationId: string, deliveryOption?: 'none' | 'charge' | 'free') => Promise<string | void>;
  addContract: (contractData: Omit<KitchenContract, 'id' | 'contractNumber' | 'paidAmount' | 'remainingAmount'>) => Promise<string | void>;
  updateContract: (contractId: string, updatedData: Partial<KitchenContract>) => Promise<void>;
  deleteContract: (contractId: string) => Promise<void>;
  recordMilestonePayment: (contractId: string, milestoneId: string, paymentMethod: 'Cash' | 'Card' | 'BenefitPay' | 'BankTransfer', notes?: string) => Promise<void>;
  updateCustomerLoyalty: (customerId: string, pointsDelta: number) => Promise<void>;
  hasPermission: (screen: Screen) => boolean;
  isAdmin: () => boolean;
}

export const AppContext = createContext<AppContextType | undefined>(undefined);

const generateId = () => Math.random().toString(36).substring(2, 9);
const PENDING_WEB_LOGIN_LOGS_KEY = 'oms_pending_web_login_logs';

const readPendingWebLoginLogs = (): LoginLog[] => {
  try {
    if (typeof localStorage === 'undefined' || typeof localStorage.getItem !== 'function') return [];
    const raw = localStorage.getItem(PENDING_WEB_LOGIN_LOGS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const writePendingWebLoginLogs = (logs: LoginLog[]) => {
  try {
    if (typeof localStorage === 'undefined' || typeof localStorage.setItem !== 'function') return;
    localStorage.setItem(PENDING_WEB_LOGIN_LOGS_KEY, JSON.stringify(logs.slice(0, 150)));
  } catch {}
};

const buildLoginLogNotificationPayload = (entry: Omit<LoginLog, 'id' | 'date'> & { date?: string }) => {
  const date = entry.date || new Date().toISOString();
  return {
    userId: entry.userId || 'system',
    messageKey: 'auth.login_log',
    screen: 'users' as Screen,
    read: true,
    date,
    relatedId: entry.userId || '',
    messageParams: {
      userId: entry.userId || '',
      userName: entry.userName || 'Unknown',
      userEmail: entry.userEmail || '',
      userRole: entry.userRole || '',
      method: entry.method,
      status: entry.status,
      platform: entry.platform || 'Web',
      identifier: entry.identifier || entry.userEmail || '',
      reason: entry.reason || '',
      date
    }
  };
};

const recordWebLoginLog = async (entry: Omit<LoginLog, 'id' | 'date' | 'platform'> & { platform?: LoginLog['platform'] }) => {
  const isDesktopEnv = typeof window !== 'undefined' && Boolean((window as any).omsDesktop);
  if (isDesktopEnv) return;
  const date = new Date().toISOString();
  const payload = buildLoginLogNotificationPayload({ ...entry, platform: entry.platform || 'Web', date });
  try {
    if (NotificationService && typeof NotificationService.add === 'function') {
      await NotificationService.add(payload as any);
      return;
    }
  } catch {}
  const localEntry: LoginLog = {
    id: `local_log_${Date.now()}_${generateId()}`,
    userId: entry.userId || 'system',
    userName: entry.userName || 'Unknown',
    userEmail: entry.userEmail || '',
    userRole: entry.userRole || '',
    method: entry.method,
    status: entry.status,
    platform: entry.platform || 'Web',
    identifier: entry.identifier || entry.userEmail || '',
    reason: entry.reason || '',
    date
  };
  writePendingWebLoginLogs([localEntry, ...readPendingWebLoginLogs()]);
};

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Mock initial data
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [drivers, setDrivers] = useState<Driver[]>([{ id: 'd1', name: 'Alaa' }, { id: 'd2', name: 'Hassan' }]);
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrder[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [requests, setRequests] = useState<Request[]>([]);
  const [repairs, setRepairs] = useState<RepairInvoice[]>([]);
  const [quotations, setQuotations] = useState<Quotation[]>([]);

  const [view, setView] = useState<'website' | 'oms'>('website');
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [activeScreen, setActiveScreen] = useState<Screen>('dashboard');
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [navigationFilter, setNavigationFilter] = useState<NavigationFilter | null>(null);
  const [globalSearchQuery, setGlobalSearchQuery] = useState('');

  const navigateWithFilter = useCallback((screen: Screen, filter: string, payload?: any) => {
    setNavigationFilter({ screen, filter, payload });
    setActiveScreen(screen);
  }, []);
  const [contracts, setContracts] = useState<KitchenContract[]>([]);

  const sessionGenerationRef = useRef(0);
  const deferredWebSubscriptions = useRef(new Map<string, () => void>());
  const handleSessionRef = useRef<((firebaseUser: any) => Promise<void>) | null>(null);

  useEffect(() => {
    let unsubs: (() => void)[] = [];

    const handleSession = async (firebaseUser: any) => {
        const currentGen = ++sessionGenerationRef.current;
        deferredWebSubscriptions.current.forEach(unsubscribe => unsubscribe());
        deferredWebSubscriptions.current.clear();
        const isDesktop = typeof window !== 'undefined' && Boolean((window as any).omsDesktop);
        if (!firebaseUser || firebaseUser.isAnonymous) {
            setCurrentUser(null);
            setView('website');
            setIsLoading(false);
            unsubs.forEach(unsub => { if (unsub) unsub(); });
            unsubs = [];
            if (isDesktop) setProducts([]);
            setOrders([]);
            setCustomers([]);
            setExpenses([]);
            setSuppliers([]);
            setDrivers([]);
            setDeliveries([]);
            setUsers([]);
            setPurchaseOrders([]);
            setNotifications([]);
            setRequests([]);
            setRepairs([]);
            setQuotations([]);
            setContracts([]);
            if (!isDesktop) {
                unsubs.push(subscribeToCollection<Product>('products', setProducts, 'createdAt'));
            }
            return;
        }

        try {
            // Unsubscribe existing
            unsubs.forEach(unsub => { if (unsub) unsub(); });
            unsubs = [];

            const guarded = <T,>(setter: (data: T) => void) => (data: T) => {
                if (currentGen === sessionGenerationRef.current) {
                    setter(data);
                }
            };

            // subscribe to normal things
            unsubs.push(subscribeToCollection<Product>('products', guarded(setProducts), 'createdAt'));
            unsubs.push(subscribeToCollection<Order>('orders', guarded(setOrders), 'date'));
            unsubs.push(subscribeToCollection<Customer>('customers', guarded(setCustomers), 'joinDate'));
            if (isDesktop) unsubs.push(subscribeToCollection<Expense>('expenses', guarded(setExpenses), 'date'));
            if (isDesktop) unsubs.push(subscribeToCollection<Supplier>('suppliers', guarded(setSuppliers)));
            unsubs.push(subscribeToCollection<Driver>('drivers', guarded(setDrivers)));
            unsubs.push(subscribeToCollection<Delivery>('deliveries', guarded(setDeliveries)));
            if (isDesktop) unsubs.push(subscribeToCollection<PurchaseOrder>('purchase_orders', guarded(setPurchaseOrders as any), 'date'));
            if (isDesktop) unsubs.push(subscribeToCollection<Request>('requests', guarded(setRequests), 'date'));
            unsubs.push(subscribeToCollection<RepairInvoice>('repairs', guarded(setRepairs), 'date'));
            unsubs.push(subscribeToCollection<Quotation>('quotations', guarded(setQuotations), 'date'));
            if (isDesktop) unsubs.push(subscribeToCollection<KitchenContract>('contracts', guarded(setContracts), 'contractDate'));
            unsubs.push(subscribeToCollection<AppNotification>('notifications', guarded(setNotifications), 'date'));
            unsubs.push(subscribeToCollection<User>('users', guarded(setUsers)));

            // Fetch the logged-in user's profile
            const supabaseIdentity = firebaseUser?.supabaseStaffIdentity;
            const activeUid = (firebaseUser && !firebaseUser.isAnonymous)
              ? firebaseUser.uid
              : (firebaseUser?.uid || null);
            let profile: User | null = null;
            try {
              profile = supabaseIdentity
                ? await UserService.getProfile(supabaseIdentity.legacy_staff_id)
                : activeUid ? await UserService.getProfile(activeUid) : null;
            } catch (profileError) {
              // A verified Supabase identity is authoritative for the employee role.
              // A missing or temporarily unreadable profile row must not leave the
              // employee stranded on the login screen after successful sign-in.
              if (!supabaseIdentity) throw profileError;
              console.warn('Supabase staff profile unavailable; using verified identity details.');
            }
            if (!profile && supabaseIdentity) {
              const appRole = supabaseIdentity.staff_role === 'Seller' ? 'Salesperson' : 'Admin';
              profile = {
                id: supabaseIdentity.legacy_staff_id,
                name: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'موظف',
                email: firebaseUser.email || '',
                role: appRole,
                permissions: ROLE_PERMISSIONS[appRole] || [],
                status: 'Active',
              } as any;
            }

            if (currentGen !== sessionGenerationRef.current) {
                unsubs.forEach(unsub => { if (unsub) unsub(); });
                unsubs = [];
                return;
            }
            
            if (currentGen !== sessionGenerationRef.current) {
                unsubs.forEach(unsub => { if (unsub) unsub(); });
                unsubs = [];
                return;
            }

            if (profile) {
                // Supabase only knows Admin vs Seller. A Seller may use any non-Admin
                // role label stored on its profile (UI only; data access stays Seller-level).
                const profileRole = String((profile as any).role || '');
                const appRole: UserRole = supabaseIdentity
                    ? (supabaseIdentity.staff_role === 'Admin'
                        ? 'Admin'
                        : ((profileRole && profileRole !== 'Admin' && ROLE_PERMISSIONS[profileRole]) ? profileRole : 'Salesperson') as UserRole)
                    : (((profile as any).role || 'Admin') as UserRole);
                setCurrentUser({
                    id: profile.id,
                    name: profile.name,
                    email: profile.email,
                    role: appRole,
                    permissions: (() => {
                        const defaultPerms = ROLE_PERMISSIONS[appRole] || [];
                        // Supabase's active staff identity is authoritative. Do not
                        // let a stale or mismatched profile role hide Seller screens
                        // or retain permissions from a previous Admin role.
                        if (supabaseIdentity) return defaultPerms;
                        const userPerms = (profile as any).permissions || defaultPerms;
                        return Array.from(new Set([...userPerms, ...defaultPerms]));
                    })(),
                    status: (profile as any).status || 'Active',
                    imageUrl: (profile as any).imageUrl,
                    pin: (profile as any).pin
                });
                setView('oms');
            } else if (isDesktop) {
                setCurrentUser(null);
                unsubs.forEach(unsub => { if (unsub) unsub(); });
                unsubs = [];
            }
        } catch (err) {
            console.error("Session handling error", err);
        } finally {
            if (currentGen === sessionGenerationRef.current) {
                setIsLoading(false);
            }
        }
    };

    handleSessionRef.current = handleSession;
    const unsubAuth = authService.onAuthStateChanged(handleSession);

    return () => {
        sessionGenerationRef.current++;
        handleSessionRef.current = null;
        unsubAuth();
        unsubs.forEach(unsub => { if (unsub) unsub(); });
    };
  }, []);

  useEffect(() => {
    const subscriptions = deferredWebSubscriptions.current;
    return () => {
      subscriptions.forEach(unsubscribe => unsubscribe());
      subscriptions.clear();
    };
  }, [currentUser?.id, view]);

  useEffect(() => {
    if (typeof window === 'undefined' || (window as any).omsDesktop || !currentUser || view !== 'oms') return;
    const subscriptions = deferredWebSubscriptions.current;
    const generation = sessionGenerationRef.current;
    const listen = <T,>(collection: string, screens: Screen[], apply: (rows: T[]) => void, orderBy?: string) => {
      if (!screens.includes(activeScreen) || subscriptions.has(collection)) return;
      subscriptions.set(collection, subscribeToCollection<T>(collection, rows => {
        if (generation === sessionGenerationRef.current) apply(rows);
      }, orderBy));
    };

    listen('expenses', ['finance', 'reports', 'settings'], setExpenses, 'date');
    listen('suppliers', ['inventory', 'suppliers', 'purchaseOrders', 'settings'], setSuppliers);
    listen('purchase_orders', ['purchaseOrders', 'reports', 'settings'], setPurchaseOrders, 'date');
    listen('requests', ['requests', 'settings'], setRequests, 'date');
    listen('contracts', ['customers', 'contracts', 'settings'], setContracts, 'contractDate');
  }, [activeScreen, currentUser, view]);

  const recordAndShowWebLoginLog = async (
    entry: Omit<LoginLog, 'id' | 'date' | 'platform'> & { platform?: LoginLog['platform'] }
  ) => {
    const isDesktopEnv = typeof window !== 'undefined' && Boolean((window as any).omsDesktop);
    if (isDesktopEnv) return;
    const date = new Date().toISOString();
    const tempId = `temp_log_${Date.now()}_${generateId()}`;
    const payload = buildLoginLogNotificationPayload({ ...entry, platform: entry.platform || 'Web', date });
    setNotifications(prev => [{ id: tempId, ...payload }, ...prev]);
    try {
      if (NotificationService && typeof NotificationService.add === 'function') {
        const saved = await NotificationService.add(payload as any);
        if (saved && saved.id) {
          setNotifications(prev => {
            const withoutTemp = prev.filter(n => n.id !== tempId && n.id !== saved.id);
            return [{ id: saved.id, ...payload }, ...withoutTemp];
          });
          return;
        }
      }
    } catch {}
    const localEntry: LoginLog = {
      id: tempId,
      userId: entry.userId || 'system',
      userName: entry.userName || 'Unknown',
      userEmail: entry.userEmail || '',
      userRole: entry.userRole || '',
      method: entry.method,
      status: entry.status,
      platform: entry.platform || 'Web',
      identifier: entry.identifier || entry.userEmail || '',
      reason: entry.reason || '',
      date
    };
    writePendingWebLoginLogs([localEntry, ...readPendingWebLoginLogs()]);
    setNotifications(prev => [...prev]);
  };

  useEffect(() => {
    const bridge = typeof window !== 'undefined' && (window as any).omsDesktop;
    if (!bridge?.setCloudSession || typeof authService.onIdTokenChanged !== 'function') return;
    let revision = 0;
    const unsubscribe = authService.onIdTokenChanged(async user => {
      const current = ++revision;
      try {
        const token = user && !user.isAnonymous ? await user.getIdToken() : null;
        if (current === revision) await bridge.setCloudSession(token);
      } catch {
        if (current === revision) void bridge.setCloudSession(null).catch(() => {});
      }
    });
    return () => {
      revision++;
      unsubscribe();
      void bridge.setCloudSession(null).catch(() => {});
    };
  }, []);

  const login = async (email: string, password: string) => {
    setIsLoading(true);
    const isDesktopEnv = typeof window !== 'undefined' && Boolean((window as any).omsDesktop);
    try {
      const res = await authService.login(email, password);
      if (!isDesktopEnv && res?.user) {
        const cleanEmail = String(email || '').trim().toLowerCase();
        const matched = users.find(u => u.id === res.user.uid || (u.email && u.email.toLowerCase() === cleanEmail));
        await recordAndShowWebLoginLog({
          userId: res.user.uid || matched?.id || 'web-user',
          userName: matched?.name || res.user.displayName || cleanEmail.split('@')[0] || 'User',
          userEmail: res.user.email || cleanEmail,
          userRole: matched?.role || 'Admin',
          method: 'Password',
          status: 'Success'
        });
      }
      return res;
    } catch (err: any) {
      if (!isDesktopEnv) {
        const cleanEmail = String(email || '').trim().toLowerCase();
        void recordAndShowWebLoginLog({
          userId: 'system',
          userName: cleanEmail ? cleanEmail.split('@')[0] : 'غير معروف',
          userEmail: cleanEmail,
          method: 'Password',
          status: 'Failed',
          identifier: cleanEmail,
          reason: err?.code || err?.message || 'Login failed'
        });
      }
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  const loginWithPin = async (pin: string): Promise<User> => {
    if (!window.omsDesktop) {
      throw new Error('استخدم شاشة دخول البائع المرتبطة بسوبابيز.');
    }
    const cleanPin = pin.trim();
    if (!cleanPin) {
      throw new Error("PIN code is required");
    }

    if (window.omsDesktop) {
      const { authService: localAuthService } = await import('../src/desktop/localService');
      const user = await localAuthService.loginWithPin(cleanPin);
      if (user) {
        const defaultPerms = ROLE_PERMISSIONS[user.role] || [];
        const mergedPermissions = Array.from(new Set([...(user.permissions || defaultPerms), ...defaultPerms]));
        const authenticatedUser: User = { ...user, permissions: mergedPermissions };
        setCurrentUser(authenticatedUser);
        setView('oms');
        return authenticatedUser;
      }
      return user;
    }

    throw new Error('Invalid PIN code. Please try again.');
  };

  const logout = async () => {
      sessionGenerationRef.current++;
      const loggedOutUser = currentUser;
      const isDesktop = typeof window !== 'undefined' && Boolean((window as any).omsDesktop);
      if (!isDesktop && loggedOutUser) {
        await Promise.race([
          recordWebLoginLog({
            userId: loggedOutUser.id,
            userName: loggedOutUser.name,
            userEmail: loggedOutUser.email,
            userRole: loggedOutUser.role,
            method: 'Logout',
            status: 'Success'
          }),
          new Promise(resolve => setTimeout(resolve, 350))
        ]);
      }
      setCurrentUser(null);
      setView('website');
      if (isDesktop) {
          setProducts([]);
          setOrders([]);
          setCustomers([]);
          setExpenses([]);
          setSuppliers([]);
          setDrivers([]);
          setDeliveries([]);
          setUsers([]);
          setPurchaseOrders([]);
          setNotifications([]);
          setRequests([]);
          setRepairs([]);
          setQuotations([]);
          setContracts([]);
      }
      await authService.logout();
  };
  const sendPasswordResetEmail = async (email: string) => {
    await authService.sendPasswordResetEmail(email);
  };
  const register = async (name: string, email: string, password: string) => {
    const cred = await authService.register(email, password);
    if (cred.user) {
      await UserService.add({
        uid: cred.user.uid,
        name,
        email,
        role: 'Admin',
        permissions: ROLE_PERMISSIONS['Admin'],
        status: 'Active'
      } as any);
    }
    return cred;
  };

  const addOrder = async (newOrderData: Omit<Order, 'id' | 'orderNumber' | 'status'>, deliveryOption: 'none' | 'charge' | 'free', creatingFromRequestId?: string) => {
      try {
          if (window.omsDesktop) {
              const savedOrder: Order = await window.omsDesktop.call('saveOrder', newOrderData, {
                  deliveryOption,
                  requestId: creatingFromRequestId
              });
              if (savedOrder?.id) {
                  setOrders(prev => prev.some(o => o.id === savedOrder.id) ? prev : [savedOrder, ...prev]);
              }
              return savedOrder.id;
          }
          // Sanitize undefined fields for Firestore
          const sanitizedOrderData = Object.fromEntries(
              Object.entries(newOrderData).filter(([_, v]) => v !== undefined)
          );

          // Compute clean sequential order number from Firestore server (ORD-1001, ORD-1002, ...)
          let cleanOrderNumber = (newOrderData as Partial<Order>).orderNumber;
          if (!cleanOrderNumber) {
            if (typeof (OrderService as any).allocateNextOrderNumber === 'function') {
              cleanOrderNumber = await (OrderService as any).allocateNextOrderNumber(orders);
            } else {
              let maxOrderSeq = 1000;
              orders.forEach(o => {
                if (o.orderNumber) {
                  const m = String(o.orderNumber).match(/(\d+)/);
                  if (m) {
                    const n = parseInt(m[1], 10);
                    if (n >= maxOrderSeq && n < 999999) maxOrderSeq = n;
                  }
                }
              });
              cleanOrderNumber = `ORD-${maxOrderSeq + 1}`;
            }
          }

          // Never sell more than is in stock: the stock update clamps at 0, which would later inflate stock on cancel.
          for (const item of newOrderData.items) {
              const product = products.find(p => p.id === item.productId || (item.productId && p.sku === item.productId));
              if (product && Number(item.quantity) > Number(product.stock || 0)) {
                  throw new Error(`المخزون غير كافٍ للصنف "${product.name}": المتوفر ${product.stock || 0} والمطلوب ${item.quantity}.`);
              }
          }

          const customer = customers.find(c => c.id === newOrderData.customerId);
          const resolvedCustomerName = customer?.name || (sanitizedOrderData as any).customerName || 'عميل نقدي';

          const newOrder = {
              ...sanitizedOrderData,
              customerName: resolvedCustomerName,
              orderNumber: cleanOrderNumber,
              status: 'Completed' as const
          };
          const data = await OrderService.add(newOrder as any); 
          if (!data) throw new Error("Failed to create order in database");

          const createdOrder: Order = {
              ...(newOrder as any),
              id: data.id,
          };
          setOrders(prev => prev.some(o => o.id === createdOrder.id) ? prev : [createdOrder, ...prev]);
          
          const stockUpdates: Record<string, number> = {};
          for (const item of newOrderData.items) {
              const product = products.find(p => p.id === item.productId || (item.productId && p.sku === item.productId));
              if (product) {
                  const newStock = typeof (ProductService as any).adjustStock === 'function'
                    ? await (ProductService as any).adjustStock(product.id, -item.quantity, product.stock || 0)
                    : Math.max(0, (product.stock || 0) - item.quantity);
                  if (typeof (ProductService as any).adjustStock !== 'function') {
                    await ProductService.update(product.id, { stock: newStock });
                  }
                  stockUpdates[product.id] = newStock;
                  
                  if (newStock <= product.lowStockThreshold) {
                      await addNotification(
                          'header.notifications.low_stock_item',
                          'inventory',
                          { name: product.name, stock: newStock.toString() },
                          product.id
                      );
                  }
              }
          }
          if (Object.keys(stockUpdates).length > 0) {
              setProducts(prev => prev.map(p => (p.id in stockUpdates ? { ...p, stock: stockUpdates[p.id] } : p)));
          }
          
          const notificationParams = { orderNumber: newOrder.orderNumber, customerName: resolvedCustomerName };
          
          try {
            await addNotification(
                'header.notifications.new_order', 
                'orders', 
                notificationParams, 
                data.id
            );

            if (deliveryOption === 'charge' || deliveryOption === 'free') {
                await DeliveryService.add({
                    orderId: data.id,
                    status: 'Pending',
                    customerId: newOrderData.customerId,
                    address: customer?.address || (sanitizedOrderData as any).customerAddress || 'Unknown Address',
                    recipientPhone: customer?.phone || (sanitizedOrderData as any).customerPhone || '',
                    deliveryFee: deliveryOption === 'charge' ? ((newOrderData as any).deliveryFee ?? 2) : 0
                } as any);
                
                await addNotification(
                    'header.notifications.new_delivery_request', 
                    'delivery', 
                    notificationParams, 
                    data.id
                );
            }

            if (creatingFromRequestId) {
                await RequestService.update(creatingFromRequestId, { status: 'Completed' } as any);
            }
          } catch (postSaveErr) {
            console.warn('Order saved, post-save notification/delivery sync deferred:', postSaveErr);
          }
          
          return data.id;
      } catch (e: any) {
          console.error("Failed to add order", e);
          throw e;
      }
  };

  const updateOrder = async (orderId: string, updatedOrderData: Omit<Order, 'id' | 'orderNumber' | 'status'>, originalOrderItems: OrderItem[]) => {
      try {
          if (window.omsDesktop) {
              await window.omsDesktop.call('saveOrder', updatedOrderData, { id: orderId });
              return;
          }
          // Calculate stock differences
          const stockChanges: Record<string, number> = {};
          
          // Add back original quantities
          for (const origItem of originalOrderItems) {
              stockChanges[origItem.productId] = (stockChanges[origItem.productId] || 0) + origItem.quantity;
          }
          
          // Deduct new quantities
          for (const newItem of updatedOrderData.items) {
              stockChanges[newItem.productId] = (stockChanges[newItem.productId] || 0) - newItem.quantity;
          }
          
          // Apply changes to products
          for (const productId in stockChanges) {
              const diff = stockChanges[productId];
              if (diff !== 0) {
                  const product = products.find(p => p.id === productId || (productId && p.sku === productId));
                  if (product) {
                      if (typeof (ProductService as any).adjustStock === 'function') {
                        await (ProductService as any).adjustStock(product.id, diff, product.stock || 0);
                      } else {
                        const newStock = Math.max(0, (product.stock || 0) + diff);
                        await ProductService.update(product.id, { stock: newStock });
                      }
                  }
              }
          }
          
          // Sanitize undefined fields for Firestore
          const sanitizedOrderData = Object.fromEntries(
              Object.entries(updatedOrderData).filter(([_, v]) => v !== undefined)
          );
          
          await OrderService.update(orderId, sanitizedOrderData as any);
      } catch (e: any) {
          console.error("Failed to update order", e);
          throw e;
      }
  };

  const updateOrderStatus = async (orderId: string, status: Order['status']) => {
      try {
          const existingOrder = orders.find(o => o.id === orderId);
          const isOnlineStoreOrder = Boolean(existingOrder && (existingOrder.source === 'Online Store' || existingOrder.employeeId === 'online_store'));
          const wasCancelled = existingOrder?.status === 'Cancelled';
          const willBeCancelled = status === 'Cancelled';

          let nextStockDeducted = existingOrder?.stockDeducted;
          let stockDeltaSign = 0;

          if (isOnlineStoreOrder && existingOrder) {
              const alreadyDeducted = Boolean(existingOrder.stockDeducted);
              if ((status === 'Completed' || status === 'Shipped') && !alreadyDeducted) {
                  stockDeltaSign = -1;
                  nextStockDeducted = true;
              } else if (willBeCancelled && alreadyDeducted) {
                  stockDeltaSign = 1;
                  nextStockDeducted = false;
              }
          } else if (!window.omsDesktop && existingOrder && wasCancelled !== willBeCancelled) {
              stockDeltaSign = willBeCancelled ? 1 : -1;
          }

          const orderPatch: Partial<Order> = { status };
          if (isOnlineStoreOrder) {
              orderPatch.stockDeducted = Boolean(nextStockDeducted);
              orderPatch.storeStatus = status === 'Completed' ? 'Completed' : status === 'Cancelled' ? 'Cancelled' : status === 'Shipped' ? 'Out for Delivery' : 'Under Review';
          }

          await OrderService.update(orderId, orderPatch);
          setOrders(prev => prev.map(o => (o.id === orderId ? { ...o, ...orderPatch } : o)));

          // Adjust stock safely (approval deducts once; cancel restores only if previously deducted)
          if (existingOrder && stockDeltaSign !== 0) {
              const stockUpdates: Record<string, number> = {};
              for (const item of existingOrder.items || []) {
                  const product = products.find(p => p.id === item.productId || (item.productId && p.sku === item.productId));
                  if (product) {
                      const delta = stockDeltaSign * item.quantity;
                      const nextStock = typeof (ProductService as any).adjustStock === 'function'
                        ? await (ProductService as any).adjustStock(product.id, delta, product.stock || 0)
                        : Math.max(0, (product.stock || 0) + delta);
                      if (typeof (ProductService as any).adjustStock !== 'function') {
                        await ProductService.update(product.id, { stock: nextStock });
                      }
                      stockUpdates[product.id] = nextStock;
                  }
              }
              if (Object.keys(stockUpdates).length > 0) {
                  setProducts(prev => prev.map(p => (p.id in stockUpdates ? { ...p, stock: stockUpdates[p.id] } : p)));
              }
          }
      } catch (e: any) {
          console.error("Failed to update order status", e);
          throw e;
      }
  };

  const deleteOrder = async (orderId: string) => {
      try {
          if (window.omsDesktop) {
              await window.omsDesktop.call('deleteOrder', orderId);
              setOrders(prev => prev.filter(o => o.id !== orderId));
              return;
          }
          const order = orders.find(o => o.id === orderId);
          // Only restore stock if the order was not already Cancelled/Voided (avoids double restoration)
          if (order && order.status !== 'Cancelled') {
              const stockUpdates: Record<string, number> = {};
              for (const item of order.items) {
                  const product = products.find(p => p.id === item.productId || (item.productId && p.sku === item.productId));
                  if (product) {
                      const nextStock = typeof (ProductService as any).adjustStock === 'function'
                        ? await (ProductService as any).adjustStock(product.id, item.quantity, product.stock || 0)
                        : (product.stock || 0) + item.quantity;
                      if (typeof (ProductService as any).adjustStock !== 'function') {
                        await ProductService.update(product.id, { stock: nextStock });
                      }
                      stockUpdates[product.id] = nextStock;
                  }
              }
              if (Object.keys(stockUpdates).length > 0) {
                  setProducts(prev => prev.map(p => (p.id in stockUpdates ? { ...p, stock: stockUpdates[p.id] } : p)));
              }
          }
          await OrderService.delete(orderId);
          setOrders(prev => prev.filter(o => o.id !== orderId));
      } catch (e) {
          console.error("Failed to delete order", e);
          throw e;
      }
  };

  const addProduct = async (newProductData: Omit<Product, 'id'>) => {
      try {
          const sanitized = Object.fromEntries(
              Object.entries(newProductData).filter(([_, v]) => v !== undefined)
          ) as Omit<Product, 'id'>;
          const created = await ProductService.add(sanitized as any);
          if (created?.id) {
              setProducts(prev => prev.some(p => p.id === created.id) ? prev : [{ ...sanitized, id: created.id } as Product, ...prev]);
          }
          return created;
      } catch (e) {
          console.error("Failed to add product", e);
          throw e;
      }
  };
  const updateProduct = async (productId: string, updatedProductData: Partial<Omit<Product, 'id'>>) => {
      try {
          await ProductService.update(productId, updatedProductData);
          setProducts(prev => prev.map(p => (p.id === productId ? { ...p, ...updatedProductData } : p)));
      } catch (e) {
          console.error("Failed to update product", e);
          throw e;
      }
  };
  const deleteProduct = async (productId: string) => {
      try {
          await ProductService.delete(productId);
      } catch (e) {
          console.error("Failed to delete product", e);
          throw e;
      }
  };
  const toggleProductStatus = async (productId: string) => {
      const product = products.find(p => p.id === productId);
      if (!product) return;
      try {
          await ProductService.update(productId, { status: product.status === 'Active' ? 'Inactive' : 'Active' });
      } catch (e) {
          console.error("Failed to toggle status", e);
      }
  };
  const addCustomer = async (newCustomerData: Omit<Customer, 'id' | 'joinDate'>) => {
      try {
          const payload = { ...newCustomerData, joinDate: new Date().toISOString() };
          const data = await CustomerService.add(payload as any);
          if (data?.id) {
              setCustomers(prev => prev.some(c => c.id === data.id) ? prev : [{ ...payload, ...data } as Customer, ...prev]);
          }
          return data.id;
      } catch (e) { console.error("Failed to add customer", e); throw e; }
  };
  const updateCustomer = async (customerId: string, updatedCustomerData: Partial<Customer>) => {
      try {
          await CustomerService.update(customerId, updatedCustomerData);
          setCustomers(prev => prev.map(c => c.id === customerId ? { ...c, ...updatedCustomerData } : c));
      } catch (e) { console.error("Failed to update customer", e); throw e; }
  };
  const deleteCustomer = async (customerId: string) => {
      try {
          await CustomerService.delete(customerId);
          setCustomers(prev => prev.filter(c => c.id !== customerId));
      } catch (e) { console.error("Failed to delete customer", e); throw e; }
  };
  const addExpense = async (newExpenseData: Omit<Expense, 'id'>) => {
      try {
          await ExpenseService.add(newExpenseData as any);
      } catch (e) { console.error("Failed to add expense", e); }
  };
  const updateExpense = async (expenseId: string, updatedExpenseData: Partial<Expense>) => {
      try {
          await ExpenseService.update(expenseId, updatedExpenseData);
      } catch (e) {
          console.error("Failed to update expense", e); throw e;
      }
  };
  const deleteExpense = async (expenseId: string) => {
      try {
          await ExpenseService.delete(expenseId);
      } catch (e) {
          console.error("Failed to delete expense", e); throw e;
      }
  };
  const addSupplier = async (newSupplierData: Omit<Supplier, 'id'>) => {
      try {
          const sanitized = Object.fromEntries(
              Object.entries(newSupplierData).filter(([_, v]) => v !== undefined)
          ) as Omit<Supplier, 'id'>;
          const created = await SupplierService.add(sanitized as any);
          if (created?.id) {
              setSuppliers(prev => prev.some(s => s.id === created.id) ? prev : [{ ...sanitized, id: created.id }, ...prev]);
          }
          return created;
      } catch (e) {
          console.error("Failed to add supplier", e);
          throw e;
      }
  };
  const updateSupplier = async (supplierId: string, updatedSupplierData: Partial<Supplier>) => {
      try {
          const sanitized = Object.fromEntries(
              Object.entries(updatedSupplierData).filter(([_, v]) => v !== undefined)
          ) as Partial<Supplier>;
          const res = await SupplierService.update(supplierId, sanitized);
          setSuppliers(prev => prev.map(s => (s.id === supplierId ? { ...s, ...sanitized } : s)));
          return res;
      } catch (e) {
          console.error("Failed to update supplier", e);
          throw e;
      }
  };
  const deleteSupplier = async (supplierId: string) => {
      try {
          const res = await SupplierService.delete(supplierId);
          setSuppliers(prev => prev.filter(s => s.id !== supplierId));
          return res;
      } catch (e) {
          console.error("Failed to delete supplier", e);
          throw e;
      }
  };
  const addDelivery = async (orderId: string, driverId?: string, customAddress?: string, notes?: string) => {
      try {
          const order = orders.find(o => o.id === orderId);
          const customer = customers.find(c => c.id === order?.customerId);
          const address = customAddress || customer?.address || 'Bahrain';
          const customerId = order?.customerId || customer?.id || 'Walk-in';
          await DeliveryService.add({
              orderId,
              driverId: driverId || '',
              status: 'Pending',
              customerId,
              address,
              notes: notes || '',
              createdAt: new Date().toISOString()
          } as any);
      } catch (e) { console.error("Failed to add delivery", e); }
  };
  const updateDelivery = async (deliveryId: string, updatedData: Partial<Delivery>) => {
      try {
          await DeliveryService.update(deliveryId, updatedData);
      } catch (e) {
          console.error("Failed to update delivery", e);
          throw e;
      }
  };
  const updateDeliveryStatus = async (deliveryId: string, status: Delivery['status']) => {
      try {
          const updateData: any = { status };
          if (status === 'Delivered') {
              updateData.deliveryDate = new Date().toISOString();
          } else {
              updateData.deliveryDate = null;
          }
          await DeliveryService.update(deliveryId, updateData);
      } catch (e) {
          console.error("Failed to update delivery status", e);
      }
  };
  
  const deleteDelivery = async (deliveryId: string) => {
      try {
          await DeliveryService.delete(deliveryId);
      } catch (e) {
          console.error("Failed to delete delivery", e);
          throw e; // rethrow to handle in component
      }
  };

  const addDriver = async (name: string, phone?: string, vehicle?: string) => {
      try {
          await DriverService.add({ name, phone: phone || '', vehicle: vehicle || '', status: 'Available' } as any);
      } catch (e) {
          console.error("Failed to add driver", e);
          throw e;
      }
  };

  const deleteDriver = async (driverId: string) => {
      try {
          await DriverService.delete(driverId);
      } catch (e) {
          console.error("Failed to delete driver", e);
          throw e;
      }
  };

  const importCustomers = async (newCustomers: Omit<Customer, 'id' | 'joinDate'>[]) => {
      try {
          const promises = newCustomers.map(c => CustomerService.add({ ...c, joinDate: new Date().toISOString() }));
          await Promise.all(promises);
      } catch (e) { console.error("Failed to import customers", e); }
  };
  const importProducts = async (newProducts: Omit<Product, 'id' | 'status'>[]) => {
      try {
          const promises = newProducts.map(p => ProductService.add({ ...p, status: 'Active' }));
          await Promise.all(promises);
      } catch (e) {
          console.error("Failed to import products", e);
      }
  };
  const addUser = async (newUserData: Omit<User, 'id'> & { password?: string }) => {
      try {
          await UserService.add(newUserData);
      } catch (e: any) { 
          console.error("Failed to add user", e); 
          throw new Error(e.message || "Failed to add user");
      }
  };
  const updateUser = async (userId: string, updatedUserData: Partial<Omit<User, 'id'>>) => {
      try {
          const sanitizedUserData = { ...updatedUserData };
          // Guard: if imageUrl is an oversized data URL, compress it to keep under 80KB
          if (sanitizedUserData.imageUrl && sanitizedUserData.imageUrl.startsWith('data:image') && sanitizedUserData.imageUrl.length > 80000) {
              sanitizedUserData.imageUrl = await compressAndResizeImage(sanitizedUserData.imageUrl, {
                  maxWidth: 320,
                  maxHeight: 320,
                  quality: 0.8,
                  maxBytes: 80 * 1024
              });
          }
          await UserService.update(userId, sanitizedUserData);
          setCurrentUser(prev => (prev && prev.id === userId ? { ...prev, ...sanitizedUserData } : prev));
      } catch (e) { 
          console.error("Failed to update user", e);
          throw e;
      }
  };
  const uploadProfilePicture = async (userId: string, file: File): Promise<string> => {
      return compressAndResizeImage(file, {
          maxWidth: 320,
          maxHeight: 320,
          quality: 0.8,
          maxBytes: 80 * 1024
      });
  };
  const uploadProductImage = async (file: File, productId?: string): Promise<string> => {
      return compressAndResizeImage(file, {
          maxWidth: 900,
          maxHeight: 900,
          quality: 0.75,
          maxBytes: 90 * 1024
      });
  };
  const deleteUser = async (userId: string) => {
      try {
          await UserService.delete(userId);
      } catch (e) { console.error("Failed to delete user", e); }
  };
  const addPurchaseOrder = async (newPOData: Omit<PurchaseOrder, 'id' | 'poNumber'>) => {
      try {
          await PurchaseOrderService.add({ ...newPOData, poNumber: `PO-${Date.now()}` } as any);
      } catch (e) { console.error("Failed to add PO", e); }
  };
  const receivePurchaseOrder = async (orderId: string) => {
      try {
          if (window.omsDesktop) {
              await window.omsDesktop.call('receivePurchaseOrder', orderId);
              return;
          }
          const po = purchaseOrders.find(p => p.id === orderId);
          if (po && po.status !== 'Received') {
              for (const item of po.items) {
                  const product = products.find(p => p.id === item.productId || (item.productId && p.sku === item.productId));
                  if (product) {
                      const newStock = (product.stock || 0) + item.quantity;
                      await ProductService.update(product.id, { stock: newStock });
                  }
              }
          }
          await PurchaseOrderService.update(orderId, { status: 'Received' } as any);
      } catch (e) { console.error("Failed to receive PO", e); throw e; }
  };
  const addNotification = async (messageKey: string, screen: Screen, messageParams?: { [key: string]: string | number }, relatedId?: string) => {
      try {
          await NotificationService.add({ messageKey, screen, messageParams, date: new Date().toISOString(), read: false, relatedId } as any);
      } catch (e) { console.error("Failed to add notification", e); }
  };
  const markNotificationAsRead = async (notificationId: string) => {
      try {
          await NotificationService.update(notificationId, { read: true } as any);
      } catch (e) { console.error("Failed to mark notification", e); }
  };
  const addRequest = async (requestData: Omit<Request, 'id' | 'date' | 'status'>) => {
      try {
          const sanitizedItems = (requestData.items || []).map(item =>
              Object.fromEntries(Object.entries(item).filter(([_, v]) => v !== undefined))
          );
          const sanitizedRequest = Object.fromEntries(
              Object.entries({ ...requestData, items: sanitizedItems }).filter(([_, v]) => v !== undefined)
          );
          const newRequest = await RequestService.add({ ...sanitizedRequest, date: new Date().toISOString(), status: 'Pending' } as any);
          // Public storefront orders get their staff notification from the database function.
          if (!(requestData.source === 'website' && requestData.requestType === 'store_order' && !(await supabaseStaffAuth.getSession())))
          await addNotification(
              requestData.source === 'showroom'
                  ? 'header.notifications.new_customer_request'
                  : 'header.notifications.new_website_request',
              'requests',
              { customerName: requestData.customerName },
              newRequest?.id || ''
          );
      return newRequest?.id;
      } catch (e) { 
          console.error("Failed to add request", e); 
          throw e;
      }
  };
  const updateRequestStatus = async (requestId: string, status: Request['status']) => {
      try {
          await RequestService.update(requestId, { status } as any);
      } catch (e) { console.error("Failed to update request", e); }
  };
  const deleteRequest = async (requestId: string) => {
      try {
          await RequestService.delete(requestId);
      } catch (e) {
          console.error("Failed to delete request", e);
          throw e;
      }
  };
  const updateRequest = async (requestId: string, updatedData: Partial<Request>) => {
      try {
          const payload = { ...updatedData };
          if (payload.items) {
              payload.items = payload.items.map(item =>
                  Object.fromEntries(Object.entries(item).filter(([_, v]) => v !== undefined))
              ) as any;
          }
          const sanitized = Object.fromEntries(
              Object.entries(payload).filter(([_, v]) => v !== undefined)
          );
          await RequestService.update(requestId, sanitized as any);
      } catch (e) {
          console.error("Failed to update request", e);
          throw e;
      }
  };

  const addRepair = async (repairData: Omit<RepairInvoice, 'id' | 'repairNumber'>) => {
      try {
          await RepairService.add({ ...repairData, repairNumber: `REP-${Date.now()}` } as any);
      } catch (e) { console.error("Failed to add repair", e); }
  };
  const updateRepairStatus = async (repairId: string, status: RepairInvoice['status']) => {
      try {
          await RepairService.update(repairId, { status } as any);
      } catch (e) { console.error("Failed to update repair status", e); }
  };
  const deleteRepair = async (repairId: string) => {
      try {
          await RepairService.delete(repairId);
      } catch (e) { console.error("Failed to delete repair", e); }
  };
  const updateRepair = async (repairId: string, updatedData: Partial<RepairInvoice>) => {
      try {
          await RepairService.update(repairId, updatedData);
      } catch (e) { console.error("Failed to update repair", e); }
  };

  const addQuotation = async (quotationData: Omit<Quotation, 'id'>) => {
      try {
          const sanitized = Object.fromEntries(
              Object.entries(quotationData).filter(([_, v]) => v !== undefined)
          );
          const res = await QuotationService.add(sanitized as any);
          return res?.id;
      } catch (e) {
          console.error("Failed to add quotation", e);
          throw e;
      }
  };

  const updateQuotation = async (quotationId: string, updatedData: Partial<Quotation>) => {
      try {
          const sanitized = Object.fromEntries(
              Object.entries(updatedData).filter(([_, v]) => v !== undefined)
          );
          await QuotationService.update(quotationId, sanitized as any);
      } catch (e) {
          console.error("Failed to update quotation", e);
          throw e;
      }
  };

  const updateQuotationStatus = async (quotationId: string, status: Quotation['status']) => {
      try {
          await QuotationService.update(quotationId, { status });
          // Reflect the change immediately; the live subscription confirms it on the next poll.
          setQuotations(prev => prev.map(q => q.id === quotationId ? { ...q, status } : q));
      } catch (e) {
          console.error("Failed to update quotation status", e);
          throw e;
      }
  };

  const deleteQuotation = async (quotationId: string) => {
      try {
          await QuotationService.delete(quotationId);
      } catch (e) {
          console.error("Failed to delete quotation", e);
          throw e;
      }
  };

  const convertQuotationToOrder = async (quotationId: string, deliveryOption: 'none' | 'charge' | 'free' = 'none') => {
      try {
          const quotation = quotations.find(q => q.id === quotationId);
          if (!quotation) throw new Error("Quotation not found");
          if (quotation.convertedOrderId) return quotation.convertedOrderId;

          const orderItems: import('../types').OrderItem[] = quotation.items.map(item => ({
              productId: item.productId || `custom_${Date.now()}`,
              ...(item.name ? { name: item.name } : {}),
              quantity: item.quantity,
              price: item.unitPrice,
              vatPercent: item.vatPercent || 0,
              vatAmount: item.vatAmount || 0,
          }));


          let customerId = quotation.customerId;
          if (!customerId) {
              const existingCustomer = customers.find(c => 
                  c.name.toLowerCase() === quotation.customerName.toLowerCase() || 
                  (quotation.customerPhone && c.phone === quotation.customerPhone)
              );
              if (existingCustomer) {
                  customerId = existingCustomer.id;
              } else {
                  const newCust = await CustomerService.add({
                      name: quotation.customerName,
                      phone: quotation.customerPhone,
                      email: quotation.customerEmail || '',
                      address: quotation.customerAddress || '',
                      joinDate: new Date().toISOString()
                  });
                  customerId = newCust?.id || 'guest_customer';
              }
          }

          const orderData: Omit<Order, 'id' | 'orderNumber' | 'status'> = {
              customerId: customerId || 'guest_customer',
              date: new Date().toISOString(),
              items: orderItems,
              subtotal: quotation.subtotal,
              discount: quotation.discount ?? 0,
              total: quotation.total,
              paymentMethod: 'Cash',
              employeeId: currentUser?.id || 'local-admin',
          };

          if (window.omsDesktop) {
              const savedOrder: Order = await window.omsDesktop.call('saveOrder', orderData, {
                  deliveryOption,
                  quotationId
              });
              return savedOrder.id;
          }

          const orderId = await addOrder(orderData, deliveryOption);
          
          await QuotationService.update(quotationId, {
              status: 'Converted',
              convertedOrderId: typeof orderId === 'string' ? orderId : undefined
          });

          return orderId;
      } catch (e) {
          console.error("Failed to convert quotation to order", e);
          throw e;
      }
  };

  const addContract = async (contractData: Omit<KitchenContract, 'id' | 'contractNumber' | 'paidAmount' | 'remainingAmount'>) => {
    try {
      const paidAmount = (contractData.milestones || [])
        .filter(m => m.status === 'Paid')
        .reduce((sum, m) => sum + (Number(m.amount) || 0), 0);
      const remainingAmount = Math.max(0, (Number(contractData.totalAmount) || 0) - paidAmount);
      const contractNumber = `KTC-${Date.now().toString().slice(-6)}`;
      const payload: Omit<KitchenContract, 'id'> = {
        ...contractData,
        contractNumber,
        paidAmount,
        remainingAmount,
        status: contractData.status || 'Active',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      const sanitized = Object.fromEntries(
        Object.entries(payload).filter(([_, v]) => v !== undefined)
      );
      const res = await KitchenContractService.add(sanitized as any);
      return res?.id;
    } catch (e) {
      console.error("Failed to add contract", e);
      throw e;
    }
  };

  const updateContract = async (contractId: string, updatedData: Partial<KitchenContract>) => {
    try {
      const existing = contracts.find(c => c.id === contractId);
      const merged = { ...existing, ...updatedData };
      if (merged.milestones) {
        merged.paidAmount = merged.milestones
          .filter(m => m.status === 'Paid')
          .reduce((sum, m) => sum + (Number(m.amount) || 0), 0);
        merged.remainingAmount = Math.max(0, (Number(merged.totalAmount) || 0) - (merged.paidAmount || 0));
      }
      merged.updatedAt = new Date().toISOString();
      const sanitized = Object.fromEntries(
        Object.entries(merged).filter(([_, v]) => v !== undefined)
      );
      await KitchenContractService.update(contractId, sanitized as any);
    } catch (e) {
      console.error("Failed to update contract", e);
      throw e;
    }
  };

  const deleteContract = async (contractId: string) => {
    try {
      await KitchenContractService.delete(contractId);
    } catch (e) {
      console.error("Failed to delete contract", e);
      throw e;
    }
  };

  const recordMilestonePayment = async (contractId: string, milestoneId: string, paymentMethod: 'Cash' | 'Card' | 'BenefitPay' | 'BankTransfer', notes?: string) => {
    try {
      const contract = contracts.find(c => c.id === contractId);
      if (!contract) throw new Error("Contract not found");
      const updatedMilestones = contract.milestones.map(m => {
        if (m.id === milestoneId) {
          return {
            ...m,
            status: 'Paid' as const,
            paidDate: new Date().toISOString(),
            paidMethod: paymentMethod,
            notes: notes || m.notes
          };
        }
        return m;
      });
      await updateContract(contractId, { milestones: updatedMilestones });
    } catch (e) {
      console.error("Failed to record milestone payment", e);
      throw e;
    }
  };

  const updateCustomerLoyalty = async (customerId: string, pointsDelta: number) => {
    try {
      const customer = customers.find(c => c.id === customerId);
      if (!customer) return;
      const currentPoints = customer.loyaltyPoints || 0;
      const newPoints = Math.max(0, currentPoints + pointsDelta);
      await CustomerService.update(customerId, { loyaltyPoints: newPoints });
    } catch (e) {
      console.error("Failed to update customer loyalty points", e);
    }
  };

  const hasPermission = useCallback((screen: Screen) => currentUser?.permissions.includes(screen) || false, [currentUser]);
  const isAdminFlag = useCallback(() => currentUser?.role === 'Admin', [currentUser]);
  const getOrderById = useCallback(async (orderId: string): Promise<Order | null> => {
    const inMemory = orders.find(o => o.id === orderId);
    if (inMemory) return inMemory;
    if (window.omsDesktop) {
      return await window.omsDesktop.call('get', 'orders', orderId);
    }
    if (typeof (OrderService as any).getById === 'function') {
      return await (OrderService as any).getById(orderId);
    }
    return null;
  }, [orders]);

  const toggleSidebar = useCallback(() => setIsSidebarOpen(prev => !prev), []);
  const toggleMobileMenu = useCallback(() => setIsMobileMenuOpen(prev => !prev), []);

  const employees = useMemo(() => {
    const mapped = users.map(user => ({ id: user.id, name: user.name }));
    // Ensure Mahmoud is available if not present in users list
    if (!mapped.some(e => e.name === 'محمود' || e.name === 'Mahmoud')) {
        mapped.push({ id: 'mahmoud_fixed_id', name: 'محمود' });
    }
    return mapped;
  }, [users]);

  // Flush any offline/pending Web login logs once authenticated
  useEffect(() => {
    const isDesktopEnv = typeof window !== 'undefined' && Boolean((window as any).omsDesktop);
    if (isDesktopEnv || !currentUser || typeof NotificationService?.add !== 'function') return;
    const pending = readPendingWebLoginLogs();
    if (!pending.length) return;
    let cancelled = false;
    (async () => {
      const remaining: LoginLog[] = [];
      for (const item of pending) {
        if (cancelled) return;
        try {
          await NotificationService.add(buildLoginLogNotificationPayload(item) as any);
        } catch {
          remaining.push(item);
        }
      }
      writePendingWebLoginLogs(remaining);
    })();
    return () => { cancelled = true; };
  }, [currentUser?.id]);

  const loginLogs = useMemo<LoginLog[]>(() => {
    const fromNotifications: LoginLog[] = (notifications || [])
      .filter(n => n && n.messageKey === 'auth.login_log')
      .map(n => {
        const p: Record<string, any> = n.messageParams || {};
        return {
          id: n.id,
          userId: String(p.userId || n.relatedId || ''),
          userName: String(p.userName || 'Unknown'),
          userEmail: String(p.userEmail || p.identifier || ''),
          userRole: String(p.userRole || ''),
          method: (p.method === 'PIN' || p.method === 'Logout' ? p.method : 'Password'),
          status: (p.status === 'Failed' ? 'Failed' : 'Success'),
          platform: (p.platform === 'Desktop' || p.platform === 'Tablet' ? p.platform : 'Web'),
          identifier: String(p.identifier || ''),
          reason: String(p.reason || ''),
          date: String(p.date || n.date || '')
        };
      });

    const isDesktopEnv = typeof window !== 'undefined' && Boolean((window as any).omsDesktop);
    const pendingWeb = isDesktopEnv ? [] : readPendingWebLoginLogs();
    const merged = [...fromNotifications, ...pendingWeb];
    const seen = new Set<string>();
    return merged
      .filter(item => {
        if (!item.id || seen.has(item.id)) return false;
        seen.add(item.id);
        return true;
      })
      .sort((a, b) => (Date.parse(b.date || '') || 0) - (Date.parse(a.date || '') || 0));
  }, [notifications]);

  const submitStorefrontOrder = async (payload: {
    items: OrderItem[];
    customerName: string;
    customerPhone: string;
    customerAddress: string;
    paymentMethod: 'Cash' | 'BenefitPay';
    deliveryFee: number;
  }): Promise<{ orderId: string; orderNumber: string }> => {
    const subtotal = payload.items.reduce((sum, it) => sum + (Number(it.price) || 0) * (Number(it.quantity) || 1), 0);
    const deliveryFee = Math.max(0, Number(payload.deliveryFee) || 0);
    const total = Math.round((subtotal + deliveryFee) * 1000) / 1000;
    // Match an existing customer without creating a permanent customer record before staff approve the order.
    const cleanPhone = payload.customerPhone.replace(/[^\d]/g, '');
    let resolvedCustomerId = 'online_customer';
    const existingCustomer = customers.find(c => {
      const cDigits = String(c.phone || '').replace(/[^\d]/g, '');
      return cDigits && cleanPhone && (cDigits === cleanPhone || cDigits.endsWith(cleanPhone) || cleanPhone.endsWith(cDigits));
    });
    if (existingCustomer) resolvedCustomerId = existingCustomer.id;

    const storefrontSequence = globalThis.crypto?.randomUUID?.().slice(0, 8).toUpperCase() || Date.now().toString(36).toUpperCase();
    const cleanOrderNumber = `WEB-${getBahrainDateString().replace(/-/g, '')}-${storefrontSequence}`;
    const requestId = await addRequest({
      source: 'website',
      requestType: 'store_order',
      orderNumber: cleanOrderNumber,
      customerId: resolvedCustomerId,
      customerName: payload.customerName.trim(),
      customerPhone: payload.customerPhone.trim(),
      customerAddress: payload.customerAddress.trim(),
      items: payload.items.map(item => {
        const product = products.find(p => p.id === item.productId);
        return {
          productId: item.productId,
          quantity: item.quantity,
          name: item.name || product?.name,
          sku: product?.sku,
          estimatedPrice: item.price,
        };
      }),
      subtotal,
      deliveryFee,
      total,
      paymentMethod: payload.paymentMethod,
      deliveryMethod: /^(استلام من المعرض|Showroom Pickup)/i.test(payload.customerAddress.trim()) ? 'pickup' : 'delivery',
      notes: `طلب متجر إلكتروني — ${payload.paymentMethod}`,
    } as any);
    if (!requestId) throw new Error('Failed to submit online store order');
    return { orderId: requestId, orderNumber: cleanOrderNumber };
  };

  const value = useMemo(() => ({
    isLoading, currentUser, view, setView, activeScreen, setActiveScreen, selectedItemId, setSelectedItemId,
    navigationFilter, setNavigationFilter, navigateWithFilter,
    globalSearchQuery, setGlobalSearchQuery,
    isSidebarOpen, toggleSidebar, isMobileMenuOpen, toggleMobileMenu,
    products, orders, customers, expenses, suppliers, employees, drivers, deliveries, users, purchaseOrders, notifications, loginLogs, requests, repairs, quotations, contracts,
    login, loginWithPin, logout, register, sendPasswordResetEmail,
    addOrder, getOrderById, updateOrder, updateOrderStatus, deleteOrder, addProduct, updateProduct, deleteProduct, toggleProductStatus,
    addCustomer, updateCustomer, deleteCustomer, addExpense, updateExpense, deleteExpense, addSupplier, updateSupplier, deleteSupplier, addDelivery, updateDelivery, updateDeliveryStatus, deleteDelivery, addDriver, deleteDriver,
    importCustomers, importProducts, addUser, updateUser, uploadProfilePicture, uploadProductImage, deleteUser,
    addPurchaseOrder, receivePurchaseOrder, addNotification, markNotificationAsRead,
    addRequest, submitStorefrontOrder, updateRequestStatus, deleteRequest, updateRequest, addRepair, updateRepairStatus, deleteRepair, updateRepair,
    addQuotation, updateQuotation, updateQuotationStatus, deleteQuotation, convertQuotationToOrder,
    addContract, updateContract, deleteContract, recordMilestonePayment, updateCustomerLoyalty,
    hasPermission, isAdmin: isAdminFlag
  }), [
    isLoading, currentUser, view, activeScreen, selectedItemId, navigationFilter, navigateWithFilter, globalSearchQuery, isSidebarOpen, isMobileMenuOpen,
    products, orders, customers, expenses, suppliers, employees, drivers, deliveries, users, purchaseOrders, notifications, loginLogs, requests, repairs, quotations, contracts,
    toggleSidebar, toggleMobileMenu, hasPermission, isAdminFlag
  ]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export const useAppContext = () => {
  const context = useContext(AppContext);
  if (!context) throw new Error('useAppContext must be used within an AppProvider');
  return context;
};
