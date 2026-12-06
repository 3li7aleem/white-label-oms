import React, { useState } from 'react';
import { Upload, CheckCircle2, Building2, Phone, Mail, MapPin, Hash, Palette, ArrowRight } from 'lucide-react';
import { StoreConfigService } from '../../src/dataService';
import { DEFAULT_STORE_CONFIG } from '../../contexts/StoreConfigContext';

export const COMPANY_SETUP_FLAG = 'settings:companySetupComplete';

interface CompanySetupScreenProps {
  onComplete: () => void;
}

const inputCls = 'w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-500';
const labelCls = 'block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5';

/**
 * First-run company setup: collects the business identity (logo, names,
 * contacts, registration numbers) and seeds every settings surface with it.
 * Runs once per installation; everything is editable later from Settings.
 */
const CompanySetupScreen: React.FC<CompanySetupScreenProps> = ({ onComplete }) => {
  const [logoDataUrl, setLogoDataUrl] = useState('');
  const [nameAr, setNameAr] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [phone, setPhone] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [email, setEmail] = useState('');
  const [addressAr, setAddressAr] = useState('');
  const [addressEn, setAddressEn] = useState('');
  const [crNumber, setCrNumber] = useState('');
  const [vatNumber, setVatNumber] = useState('');
  const [accentColor, setAccentColor] = useState('#f59e0b');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleLogoPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxSide = 512;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height);
        setLogoDataUrl(canvas.toDataURL('image/png'));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleFinish = async () => {
    if (!nameAr.trim() && !nameEn.trim()) {
      setError('Please enter your company name in Arabic or English.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const invoice = {
        companyNameAr: nameAr.trim() || nameEn.trim(),
        companyNameEn: nameEn.trim() || nameAr.trim(),
        crNumber: crNumber.trim(),
        vatNumber: vatNumber.trim(),
        phone: phone.trim(),
        address: addressEn.trim() || addressAr.trim(),
        email: email.trim(),
        showProductImage: true,
        showWarranty: true,
        showSalesperson: true,
        showDiscount: true,
        showStampSignature: true,
        showQrCode: true,
        publicServerUrl: '',
        footerNote: '',
      };
      localStorage.setItem('settings:invoice', JSON.stringify(invoice));
      if (logoDataUrl) localStorage.setItem('settings:logoUrl', logoDataUrl);
      localStorage.setItem('settings:accentColor', accentColor);

      const storeData = {
        ...DEFAULT_STORE_CONFIG,
        storeNameAr: invoice.companyNameAr,
        storeNameEn: invoice.companyNameEn,
        logoUrl: logoDataUrl,
        phone: phone.trim(),
        whatsapp: whatsapp.trim(),
        email: email.trim(),
        addressAr: addressAr.trim(),
        addressEn: addressEn.trim(),
        design: { ...DEFAULT_STORE_CONFIG.design, accentColor },
      };
      const now = new Date().toISOString();
      const storeDoc = {
        id: 'main',
        published: storeData,
        draft: storeData,
        hasUnpublishedChanges: false,
        scheduledPublishAt: null,
        lastUpdatedAt: now,
        lastUpdatedBy: 'setup',
        lastPublishedAt: now,
        lastPublishedBy: 'setup',
        revisions: [],
      };
      try { localStorage.setItem('wl_store_config_doc_v1', JSON.stringify(storeDoc)); } catch {}
      // Persist to the cloud database when a backend is configured; ignore failures
      // (e.g. offline first run) — settings are saved locally regardless.
      try { await StoreConfigService.upsert('main', storeDoc as any); } catch {}

      localStorage.setItem(COMPANY_SETUP_FLAG, '1');
      onComplete();
    } catch (e: any) {
      setError(e?.message || 'Failed to save settings. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div dir="ltr" className="min-h-screen bg-slate-950 flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-2xl bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-700 p-6 sm:p-8 my-8">
        <div className="flex items-center gap-3 mb-1">
          <div className="w-11 h-11 rounded-2xl bg-[#14213D] flex items-center justify-center shrink-0">
            <Building2 className="w-6 h-6 text-amber-400" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">Welcome — set up your business</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">One-time setup. Everything can be changed later from Settings.</p>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className={labelCls}>Company logo</label>
            <label className="flex items-center gap-3 cursor-pointer rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-600 px-4 py-3 hover:border-amber-500 transition">
              {logoDataUrl ? (
                <img src={logoDataUrl} alt="Company logo" className="h-12 w-auto rounded-lg object-contain" />
              ) : (
                <div className="h-12 w-12 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
                  <Upload className="w-5 h-5 text-slate-400" />
                </div>
              )}
              <span className="text-xs text-slate-500 dark:text-slate-400">{logoDataUrl ? 'Logo selected — click to replace' : 'Upload PNG / JPG / SVG logo (optional)'}</span>
              <input type="file" accept="image/*" className="hidden" onChange={handleLogoPick} />
            </label>
          </div>

          <div>
            <label className={labelCls}>Company name (English) *</label>
            <input className={inputCls} value={nameEn} onChange={e => setNameEn(e.target.value)} placeholder="e.g. Gulf Trading Co." />
          </div>
          <div>
            <label className={labelCls}>اسم الشركة (عربي)</label>
            <input dir="rtl" className={inputCls} value={nameAr} onChange={e => setNameAr(e.target.value)} placeholder="مثال: شركة الخليج التجارية" />
          </div>

          <div>
            <label className={labelCls}><Phone className="inline w-3.5 h-3.5 mr-1 -mt-0.5" />Phone</label>
            <input className={inputCls} value={phone} onChange={e => setPhone(e.target.value)} placeholder="+973 ..." />
          </div>
          <div>
            <label className={labelCls}>WhatsApp</label>
            <input className={inputCls} value={whatsapp} onChange={e => setWhatsapp(e.target.value)} placeholder="973..." />
          </div>
          <div className="sm:col-span-2">
            <label className={labelCls}><Mail className="inline w-3.5 h-3.5 mr-1 -mt-0.5" />Email</label>
            <input type="email" className={inputCls} value={email} onChange={e => setEmail(e.target.value)} placeholder="info@yourcompany.com" />
          </div>

          <div>
            <label className={labelCls}><MapPin className="inline w-3.5 h-3.5 mr-1 -mt-0.5" />Address (English)</label>
            <input className={inputCls} value={addressEn} onChange={e => setAddressEn(e.target.value)} placeholder="Building, Road, Block, City" />
          </div>
          <div>
            <label className={labelCls}>العنوان (عربي)</label>
            <input dir="rtl" className={inputCls} value={addressAr} onChange={e => setAddressAr(e.target.value)} placeholder="مبنى، طريق، مجمع، مدينة" />
          </div>

          <div>
            <label className={labelCls}><Hash className="inline w-3.5 h-3.5 mr-1 -mt-0.5" />CR number (optional)</label>
            <input className={inputCls} value={crNumber} onChange={e => setCrNumber(e.target.value)} placeholder="Commercial registration" />
          </div>
          <div>
            <label className={labelCls}>VAT number (optional)</label>
            <input className={inputCls} value={vatNumber} onChange={e => setVatNumber(e.target.value)} placeholder="VAT registration" />
          </div>

          <div className="sm:col-span-2">
            <label className={labelCls}><Palette className="inline w-3.5 h-3.5 mr-1 -mt-0.5" />Accent color</label>
            <div className="flex items-center gap-3">
              <input type="color" value={accentColor} onChange={e => setAccentColor(e.target.value)} className="h-10 w-16 rounded-lg border border-slate-300 dark:border-slate-600 cursor-pointer bg-transparent" />
              <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">{accentColor}</span>
            </div>
          </div>
        </div>

        {error && (
          <div className="mt-4 text-xs font-bold text-red-600 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 rounded-xl px-4 py-2.5">{error}</div>
        )}

        <button
          type="button"
          onClick={handleFinish}
          disabled={saving}
          className="mt-6 w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-[#14213D] hover:bg-[#1d2c52] text-white text-sm font-extrabold transition disabled:opacity-60"
        >
          <CheckCircle2 className="w-5 h-5 text-amber-400" />
          {saving ? 'Saving...' : 'Save and start'}
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

export default CompanySetupScreen;
