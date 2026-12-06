import React from 'react';
import LoginModal from '../components/auth/LoginModal';
import Logo from '../components/layout/Logo';
import { useTranslation } from '../contexts/LanguageContext';
import { APP_VERSION, DEVELOPER_INFO } from '../lib/appVersion';

const AuthScreen: React.FC = () => {
  const { language } = useTranslation();
  const isAr = language === 'ar';

  return (
    <div 
      className="min-h-screen bg-[#F8FAFC] dark:bg-[#0B132B] flex flex-col justify-center items-center p-4 relative overflow-hidden font-sans selection:bg-amber-500 selection:text-slate-950 transition-colors" 
      dir={isAr ? 'rtl' : 'ltr'}
    >
      {/* Unified Light & Deep Navy/Gold Architectural Backdrop */}
      <div className="absolute top-0 inset-x-0 h-2 bg-gradient-to-r from-[#14213D] via-amber-500 to-[#14213D] pointer-events-none" />
      <div className="absolute inset-0 pointer-events-none opacity-[0.06] dark:opacity-20 bg-[radial-gradient(#14213D_1.2px,transparent_1.2px)] dark:bg-[radial-gradient(#d97706_1px,transparent_1px)] [background-size:24px_24px]" />
      <div className="absolute -top-28 -right-28 w-96 h-96 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-28 -left-28 w-96 h-96 bg-[#14213D]/10 dark:bg-amber-500/5 rounded-full blur-3xl pointer-events-none" />

      {/* Your Company Unified Branding Header */}
      <div className="mb-6 flex flex-col items-center text-center z-10">
        <div className="mb-3 p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm transform hover:scale-105 transition-transform duration-300">
          <Logo className="h-12 w-auto" showText={false} />
        </div>
        <h1 className="text-2xl md:text-3xl font-black text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
          <span>{isAr ? 'متجرنا' : 'Your Company'}</span>
          <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#14213D] text-amber-400 border border-amber-500/30 font-bold">
            OMS
          </span>
        </h1>
        <p className="text-xs md:text-sm text-slate-500 dark:text-slate-400 font-medium mt-1.5">
          {isAr 
            ? 'إدارة مبيعات متجرنا • أجهزة Built-in • إكسسوارات وأحواض المطابخ استانلس ستيل' 
            : 'Your Company Sales Management • Built-in Appliances • Kitchen Accessories & Stainless Sinks'}
        </p>
      </div>

      {/* Main Login Card Container */}
      <div className="w-full max-w-md z-10">
        <LoginModal 
          onClose={() => {}} 
          onLoginSuccess={() => {}} 
          isStandalone={true}
        />
      </div>

      {/* Footer System Info */}
      <div className="mt-8 text-center text-[11px] text-slate-500 z-10 flex flex-col items-center gap-1">
        <div className="flex flex-wrap items-center justify-center gap-2">
          <span>Business OMS v{APP_VERSION}</span>
          <span>•</span>
          <span>{isAr ? 'قاعدة بيانات محلية مؤمنة' : 'Secure Local Database'}</span>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-1.5 font-semibold text-slate-600 dark:text-slate-400">
          <span>{isAr ? 'تطوير:' : 'Developed by:'}</span>
          <span className="font-black text-slate-800 dark:text-amber-400">{DEVELOPER_INFO.name}</span>
          <span>•</span>
          <a
            href={DEVELOPER_INFO.whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            dir="ltr"
            className="font-mono font-bold hover:text-amber-600 dark:hover:text-amber-400 transition"
          >
            {DEVELOPER_INFO.phone}
          </a>
        </div>
      </div>
    </div>
  );
};

export default AuthScreen;
