import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useSettings, DEFAULT_LOGO_URL } from '../../contexts/SettingsContext';
import { useTranslation } from '../../contexts/LanguageContext';

interface LogoProps {
  className?: string;
  showText?: boolean;
  textColorClass?: string;
  textSizeClass?: string;
}

export const Logo: React.FC<LogoProps> = ({ 
  className = "h-12 w-auto", 
  showText = true,
  textColorClass = "text-text-primary dark:text-dark-text-primary",
  textSizeClass = "text-[11px] sm:text-[12px] font-extrabold tracking-[0.16em]"
}) => {
  const { invoiceSettings, logoUrl } = useSettings();
  const customLogo = logoUrl && logoUrl !== DEFAULT_LOGO_URL ? logoUrl : '';
  const { language } = useTranslation();
  const companyName = language === 'ar'
    ? (invoiceSettings.companyNameAr || invoiceSettings.companyNameEn || 'Your Company')
    : (invoiceSettings.companyNameEn || invoiceSettings.companyNameAr || 'Your Company');

  return (
    <div className={`flex flex-row items-center justify-center gap-2.5 ${className}`}>
      {customLogo ? (
        <img
          src={customLogo}
          alt={companyName}
          className="h-full w-auto max-w-[160px] object-contain"
        />
      ) : (
        <svg 
          id="business-oms-logo-svg"
          viewBox="0 0 200 200" 
          className="h-full w-auto aspect-square"
          xmlns="http://www.w3.org/2000/svg"
        >
          <rect x="10" y="10" width="180" height="180" rx="42" fill="#14213D"/>
          <path d="M55 78 h90 l-9 62 a12 12 0 0 1 -12 10 H76 a12 12 0 0 1 -12 -10 z" fill="#F59E0B"/>
          <path d="M78 78 a22 22 0 0 1 44 0" fill="none" stroke="#F59E0B" strokeWidth="10" strokeLinecap="round"/>
        </svg>
      )}
      <AnimatePresence mode="wait">
        {showText && (
          <motion.span 
            key={companyName}
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -10 }}
            transition={{ duration: 0.3 }}
            className={`${textSizeClass} uppercase whitespace-nowrap ${textColorClass}`}
          >
            {companyName}
          </motion.span>
        )}
      </AnimatePresence>
    </div>
  );
};

export default Logo;
