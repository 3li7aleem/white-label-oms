import React, { createContext, useState, useContext, useEffect, useMemo } from 'react';
import { WhatsAppConfig, DEFAULT_WHATSAPP_CONFIG, getStoredWhatsAppConfig, saveStoredWhatsAppConfig } from '../lib/whatsappService';
import { VoiceConfig, DEFAULT_VOICE_CONFIG, loadVoiceConfig, saveVoiceConfig, getVoiceStorageKey } from '../lib/voiceGreeting';

const RAW_SVG_LOGO = `<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg">
  <rect x="10" y="10" width="180" height="180" rx="42" fill="#14213D"/>
  <path d="M55 78 h90 l-9 62 a12 12 0 0 1 -12 10 H76 a12 12 0 0 1 -12 -10 z" fill="#F59E0B"/>
  <path d="M78 78 a22 22 0 0 1 44 0" fill="none" stroke="#F59E0B" stroke-width="10" stroke-linecap="round"/>
</svg>`;

export const DEFAULT_LOGO_URL = 'data:image/svg+xml;base64,' + btoa(RAW_SVG_LOGO);
const DEFAULT_FOOTER_TEXT = '';
const DEFAULT_ACCENT_COLOR = '#4a5568'; // gray-700
const DEFAULT_DELIVERY_NOTICE = "IMPORTANT NOTICE:\n1. PLEASE CHECK THE ITEMS BEFORE SIGNING.\n2. ITEMS SOLD ARE NOT REFUNDABLE.\n3. FOR WARRANTY CLAIMS, PLEASE PRESENT THIS DELIVERY NOTE.";
const DEFAULT_DELIVERY_CONTACT = "Contact us: ";
const DEFAULT_DELIVERY_THANK_YOU = "THANK YOU FOR YOUR BUSINESS";
const DEFAULT_HERO_IMAGE_URL = "https://images.unsplash.com/photo-1584622650111-993a426fbf0a?q=80&w=2070&auto=format&fit=crop";


export interface InvoiceSettings {
    companyNameAr: string;
    companyNameEn: string;
    crNumber: string;
    vatNumber: string;
    phone: string;
    address: string;
    email?: string;
    instagram?: string;
    showProductImage?: boolean;
    showWarranty: boolean;
    showSalesperson: boolean;
    showDiscount: boolean;
    showStampSignature: boolean;
    showQrCode: boolean;
    publicServerUrl: string;
    footerNote: string;
    warrantyTerms?: string;
}

export const DEFAULT_INVOICE_SETTINGS: InvoiceSettings = {
    companyNameAr: 'متجرنا',
    companyNameEn: 'Your Company',
    crNumber: '',
    vatNumber: '',
    phone: '',
    address: '',
    email: '',
    instagram: '',
    showProductImage: true,
    showWarranty: true,
    showSalesperson: true,
    showDiscount: true,
    showStampSignature: true,
    showQrCode: true,
    publicServerUrl: '',
    footerNote: 'البضاعة المباعة تخضع لشروط الضمان المعتمدة. يُرجى الاحتفاظ بالفاتورة الأصلية.',
    warrantyTerms: 'ضمان شامل على الأجهزة حسب بطاقة الوكيل المعتمدة'
};

interface SettingsContextType {
    logoUrl: string;
    updateLogoUrl: (url: string) => void;
    footerText: string;
    updateFooterText: (text: string) => void;
    accentColor: string;
    updateAccentColor: (color: string) => void;
    invoiceSettings: InvoiceSettings;
    updateInvoiceSettings: (settings: Partial<InvoiceSettings>) => void;
    deliveryNoteNotice: string;
    updateDeliveryNoteNotice: (text: string) => void;
    deliveryNoteContact: string;
    updateDeliveryNoteContact: (text: string) => void;
    deliveryNoteThankYou: string;
    updateDeliveryNoteThankYou: (text: string) => void;
    heroImageUrl: string;
    updateHeroImageUrl: (url: string) => void;
    voiceGreetingEnabled: boolean;
    updateVoiceGreetingEnabled: (enabled: boolean) => void;
    voiceConfig: VoiceConfig;
    updateVoiceConfig: (partial: Partial<VoiceConfig>, userId?: string | null) => void;
    resetVoiceConfig: (userId?: string | null) => void;
    reloadVoiceConfigForUser: (userId?: string | null) => void;
    whatsAppSettings: WhatsAppConfig;
    updateWhatsAppSettings: (settings: Partial<WhatsAppConfig>) => void;
    settings: SettingsContextType; // For easy passing
}

const SettingsContext = createContext<SettingsContextType | undefined>(undefined);

export const SettingsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [logoUrl, setLogoUrl] = useState(DEFAULT_LOGO_URL);
    const [footerText, setFooterText] = useState(DEFAULT_FOOTER_TEXT);
    const [accentColor, setAccentColor] = useState(DEFAULT_ACCENT_COLOR);
    const [invoiceSettings, setInvoiceSettings] = useState<InvoiceSettings>(DEFAULT_INVOICE_SETTINGS);
    const [deliveryNoteNotice, setDeliveryNoteNotice] = useState(DEFAULT_DELIVERY_NOTICE);
    const [deliveryNoteContact, setDeliveryNoteContact] = useState(DEFAULT_DELIVERY_CONTACT);
    const [deliveryNoteThankYou, setDeliveryNoteThankYou] = useState(DEFAULT_DELIVERY_THANK_YOU);
    const [heroImageUrl, setHeroImageUrl] = useState(DEFAULT_HERO_IMAGE_URL);
    const [voiceGreetingEnabled, setVoiceGreetingEnabled] = useState(true);
    const [voiceConfig, setVoiceConfig] = useState<VoiceConfig>(DEFAULT_VOICE_CONFIG);
    const [whatsAppSettings, setWhatsAppSettings] = useState<WhatsAppConfig>(DEFAULT_WHATSAPP_CONFIG);

    useEffect(() => {
        setWhatsAppSettings(getStoredWhatsAppConfig());
        setVoiceConfig(loadVoiceConfig());
        const savedLogo = localStorage.getItem('settings:logoUrl');
        const savedFooter = localStorage.getItem('settings:footerText');
        const savedColor = localStorage.getItem('settings:accentColor');
        const savedInvoiceSettings = localStorage.getItem('settings:invoice');
        const savedNotice = localStorage.getItem('settings:deliveryNotice');
        const savedContact = localStorage.getItem('settings:deliveryContact');
        const savedThankYou = localStorage.getItem('settings:deliveryThankYou');
        const savedHeroImage = localStorage.getItem('settings:heroImageUrl');
        const savedVoiceGreeting = localStorage.getItem('settings:voiceGreetingEnabled');

        if (savedLogo) setLogoUrl(savedLogo);
        if (savedFooter) setFooterText(savedFooter);
        if (savedColor) setAccentColor(savedColor);
        if (savedInvoiceSettings) {
            try {
                const parsed = JSON.parse(savedInvoiceSettings);
                setInvoiceSettings({ ...DEFAULT_INVOICE_SETTINGS, ...parsed });
            } catch {
                setInvoiceSettings(DEFAULT_INVOICE_SETTINGS);
            }
        }
        if (savedNotice) setDeliveryNoteNotice(savedNotice);
        if (savedContact) setDeliveryNoteContact(savedContact);
        if (savedThankYou) setDeliveryNoteThankYou(savedThankYou);
        if (savedHeroImage && savedHeroImage !== 'https://images.unsplash.com/photo-1582213782179-e0d53f98f2ca?q=80&w=2070&auto=format&fit=crop') {
            setHeroImageUrl(savedHeroImage);
        } else {
            setHeroImageUrl(DEFAULT_HERO_IMAGE_URL);
            localStorage.setItem('settings:heroImageUrl', DEFAULT_HERO_IMAGE_URL);
        }
        if (savedVoiceGreeting !== null) {
            setVoiceGreetingEnabled(savedVoiceGreeting === 'true');
        }
    }, []);

    const updateLogoUrl = (url: string) => {
        setLogoUrl(url);
        localStorage.setItem('settings:logoUrl', url);
    };
    
    const updateFooterText = (text: string) => {
        setFooterText(text);
        localStorage.setItem('settings:footerText', text);
    };

    const updateAccentColor = (color: string) => {
        setAccentColor(color);
        localStorage.setItem('settings:accentColor', color);
    };

    const updateInvoiceSettings = (newSettings: Partial<InvoiceSettings>) => {
        setInvoiceSettings(prev => {
            const updated = { ...prev, ...newSettings };
            localStorage.setItem('settings:invoice', JSON.stringify(updated));
            return updated;
        });
    };

    const updateDeliveryNoteNotice = (text: string) => {
        setDeliveryNoteNotice(text);
        localStorage.setItem('settings:deliveryNotice', text);
    };
    const updateDeliveryNoteContact = (text: string) => {
        setDeliveryNoteContact(text);
        localStorage.setItem('settings:deliveryContact', text);
    };
    const updateDeliveryNoteThankYou = (text: string) => {
        setDeliveryNoteThankYou(text);
        localStorage.setItem('settings:deliveryThankYou', text);
    };

    const updateHeroImageUrl = (url: string) => {
        setHeroImageUrl(url);
        localStorage.setItem('settings:heroImageUrl', url);
    };

    const updateVoiceGreetingEnabled = (enabled: boolean) => {
        setVoiceGreetingEnabled(enabled);
        localStorage.setItem('settings:voiceGreetingEnabled', String(enabled));
    };

    const updateVoiceConfig = (partial: Partial<VoiceConfig>, userId?: string | null) => {
        const updated = saveVoiceConfig(partial, userId);
        setVoiceConfig(updated);
    };

    const resetVoiceConfig = (userId?: string | null) => {
        if (typeof window !== 'undefined') {
            localStorage.removeItem(getVoiceStorageKey(userId));
        }
        const defaults = saveVoiceConfig(DEFAULT_VOICE_CONFIG, userId);
        setVoiceConfig(defaults);
    };

    const reloadVoiceConfigForUser = (userId?: string | null) => {
        setVoiceConfig(loadVoiceConfig(userId));
    };

    const updateWhatsAppSettings = (newSettings: Partial<WhatsAppConfig>) => {
        const updated = saveStoredWhatsAppConfig(newSettings);
        setWhatsAppSettings(updated);
    };

    const value = useMemo(() => {
        const self: SettingsContextType = {
            logoUrl,
            updateLogoUrl,
            footerText,
            updateFooterText,
            accentColor,
            updateAccentColor,
            invoiceSettings,
            updateInvoiceSettings,
            deliveryNoteNotice,
            updateDeliveryNoteNotice,
            deliveryNoteContact,
            updateDeliveryNoteContact,
            deliveryNoteThankYou,
            updateDeliveryNoteThankYou,
            heroImageUrl,
            updateHeroImageUrl,
            voiceGreetingEnabled,
            updateVoiceGreetingEnabled,
            voiceConfig,
            updateVoiceConfig,
            resetVoiceConfig,
            reloadVoiceConfigForUser,
            whatsAppSettings,
            updateWhatsAppSettings,
            get settings() { return self; }
        };
        return self;
    }, [
        logoUrl,
        footerText,
        accentColor,
        invoiceSettings,
        deliveryNoteNotice,
        deliveryNoteContact,
        deliveryNoteThankYou,
        heroImageUrl,
        voiceGreetingEnabled,
        voiceConfig,
        whatsAppSettings
    ]);

    return (
        <SettingsContext.Provider value={value}>
            {children}
        </SettingsContext.Provider>
    );
};

export const useSettings = () => {
    const context = useContext(SettingsContext);
    if (context === undefined) {
        throw new Error('useSettings must be used within a SettingsProvider');
    }
    return context;
};