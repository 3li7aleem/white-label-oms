

import React from 'react';
import { Screen, UserRole } from './types';
import { 
    Home, 
    MonitorSmartphone, 
    FileText, 
    Box, 
    DollarSign, 
    Users, 
    Briefcase, 
    Truck, 
    Settings, 
    BarChart, 
    ShoppingCart,
    PhoneCall,
    Wrench,
    MessageCircle,
    FileSpreadsheet
} from 'lucide-react';

export const ROLE_PERMISSIONS: Record<UserRole, Screen[]> = {
    'Admin': ['dashboard', 'orders', 'pos', 'quotations', 'inventory', 'finance', 'customers', 'suppliers', 'delivery', 'requests', 'purchaseOrders', 'reports', 'users', 'settings', 'marketing', 'maintenance'],
    'Sales Manager': ['dashboard', 'orders', 'pos', 'quotations', 'inventory', 'customers', 'suppliers', 'requests', 'purchaseOrders', 'reports', 'marketing', 'maintenance'],
    'Salesperson': ['orders', 'pos', 'quotations', 'customers', 'requests', 'maintenance'],
    'Accountant': ['dashboard', 'finance', 'quotations', 'reports', 'purchaseOrders'],
    'Warehouse Staff': ['dashboard', 'inventory', 'purchaseOrders', 'delivery'],
    'Delivery': ['delivery'],
    'Maintenance': ['maintenance', 'customers'],
};

// Labels are now handled by the translation context in the Sidebar component.
export const NAV_ITEMS: { screen: Screen; icon: React.ReactElement }[] = [
    { screen: 'dashboard', icon: <Home className="h-5 w-5" /> },
    { screen: 'pos', icon: <MonitorSmartphone className="h-5 w-5" /> },
    { screen: 'orders', icon: <FileText className="h-5 w-5" /> },
    { screen: 'quotations', icon: <FileSpreadsheet className="h-5 w-5" /> },
    { screen: 'inventory', icon: <Box className="h-5 w-5" /> },
    { screen: 'finance', icon: <DollarSign className="h-5 w-5" /> },
    { screen: 'customers', icon: <Users className="h-5 w-5" /> },
    { screen: 'marketing', icon: <MessageCircle className="h-5 w-5" /> },
    { screen: 'suppliers', icon: <Briefcase className="h-5 w-5" /> },
    { screen: 'delivery', icon: <Truck className="h-5 w-5" /> },
    { screen: 'requests', icon: <PhoneCall className="h-5 w-5" /> },
    { screen: 'maintenance', icon: <Wrench className="h-5 w-5" /> },
    { screen: 'purchaseOrders', icon: <ShoppingCart className="h-5 w-5" /> },
    { screen: 'reports', icon: <BarChart className="h-5 w-5" /> },
    { screen: 'users', icon: <Users className="h-5 w-5" /> },
    { screen: 'settings', icon: <Settings className="h-5 w-5" /> },
];
