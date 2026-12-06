


export const formatCurrency = (amount: number | null | undefined, language: 'en' | 'ar' = 'ar') => {
    const num = (typeof amount === 'number' && !isNaN(amount) && isFinite(amount)) ? amount : 0;
    const formatted = new Intl.NumberFormat('en-US', {
        minimumFractionDigits: 3,
        maximumFractionDigits: 3,
    }).format(num);
    return language === 'ar' ? `${formatted} د.ب` : `${formatted} BD`;
};

export const formatNumber = (
    value: number | null | undefined,
    language: 'en' | 'ar' = 'ar',
    options?: Intl.NumberFormatOptions
) => {
    const num = (typeof value === 'number' && !isNaN(value) && isFinite(value)) ? value : 0;
    const locale = language === 'ar' ? 'ar-BH-u-nu-latn' : 'en-US';
    return new Intl.NumberFormat(locale, options).format(num);
};

export const BUSINESS_TIME_ZONE = 'Asia/Bahrain';

const getDateParts = (value: Date = new Date()) => {
    const parts = new Intl.DateTimeFormat('en-GB', {
        timeZone: BUSINESS_TIME_ZONE,
        calendar: 'gregory',
        numberingSystem: 'latn',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23'
    }).formatToParts(value);
    return Object.fromEntries(parts.map(part => [part.type, part.value])) as Record<string, string>;
};

export const getBahrainDateString = (value: Date = new Date()) => {
    const parts = getDateParts(value);
    return `${parts.year}-${parts.month}-${parts.day}`;
};

export const shiftBahrainDateString = (dateString: string, amount: number, unit: 'day' | 'month' = 'day') => {
    const date = new Date(`${dateString}T12:00:00.000Z`);
    if (Number.isNaN(date.getTime())) return dateString;
    if (unit === 'month') date.setUTCMonth(date.getUTCMonth() + amount);
    else date.setUTCDate(date.getUTCDate() + amount);
    return date.toISOString().slice(0, 10);
};

export const getBahrainDateTimeLocalString = (value: Date = new Date()) => {
    const parts = getDateParts(value);
    return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
};

// HTML datetime-local values represent Bahrain wall time in this app. Bahrain has no DST.
export const bahrainDateTimeLocalToISO = (value: string) => {
    if (!value) return value;
    const normalized = value.length === 16 ? `${value}:00` : value;
    return new Date(`${normalized}+03:00`).toISOString();
};

export const formatBahrainDate = (value: Date | string, locale: string, options: Intl.DateTimeFormatOptions = {}) => {
    const date = value instanceof Date ? value : new Date(
        /^\d{4}-\d{2}-\d{2}T/.test(value) && !/(?:Z|[+-]\d{2}:?\d{2})$/i.test(value)
            ? `${value}+03:00`
            : value
    );
    if (Number.isNaN(date.getTime())) return '';
    return new Intl.DateTimeFormat(locale, { timeZone: BUSINESS_TIME_ZONE, ...options }).format(date);
};

export const formatBahrainTime = (value: Date | string, locale: string, options: Intl.DateTimeFormatOptions = {}) => {
    const date = value instanceof Date ? value : new Date(
        /^\d{4}-\d{2}-\d{2}T/.test(value) && !/(?:Z|[+-]\d{2}:?\d{2})$/i.test(value)
            ? `${value}+03:00`
            : value
    );
    if (Number.isNaN(date.getTime())) return '';
    return new Intl.DateTimeFormat(locale, { timeZone: BUSINESS_TIME_ZONE, ...options }).format(date);
};

export const formatBahrainDateTime = (value: Date | string, locale: string, options: Intl.DateTimeFormatOptions = {}) => {
    const date = value instanceof Date ? value : new Date(
        /^\d{4}-\d{2}-\d{2}T/.test(value) && !/(?:Z|[+-]\d{2}:?\d{2})$/i.test(value)
            ? `${value}+03:00`
            : value
    );
    if (Number.isNaN(date.getTime())) return '';
    return new Intl.DateTimeFormat(locale, { timeZone: BUSINESS_TIME_ZONE, ...options }).format(date);
};

export const formatDate = (dateString: string, language: 'en' | 'ar') => {
    const locale = language === 'ar' ? 'ar-BH' : 'en-GB';
    return formatBahrainDate(dateString, locale, {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
    });
};

export const formatTime = (dateString: string, language: 'en' | 'ar') => {
    const locale = language === 'ar' ? 'ar-BH' : 'en-US';
    return formatBahrainTime(dateString, locale, {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
    });
};
