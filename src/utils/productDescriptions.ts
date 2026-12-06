import type { Product } from '../../types';

type ProductLanguage = 'ar' | 'en';

const getProductFamily = (product: Product) => {
  const text = `${product.name} ${product.category}`.toLowerCase();

  if (/sink|حوض/.test(text)) return 'sink';
  if (/hood|شفاط/.test(text)) return 'hood';
  if (/hob|موقد|stove|غاز/.test(text)) return 'hob';
  if (/oven|فرن/.test(text)) return 'oven';
  if (/microwave|ميكروويف/.test(text)) return 'microwave';
  if (/hinge|مفصلة/.test(text)) return 'hinge';
  if (/drawer slide|سكة درج/.test(text)) return 'drawer';
  if (/ironing board|لوح كي/.test(text)) return 'ironing';
  if (/trouser|pant rack|clothes hanger|wardrobe|underwear|ملابس|بنطال/.test(text)) return 'wardrobe';
  if (/basket|rack|storage|corner|dish rack|سلة|رف|تخزين/.test(text)) return 'organizer';
  return 'accessory';
};

const familyCopy: Record<string, Record<ProductLanguage, string>> = {
  sink: {
    en: 'A kitchen sink for everyday washing and food preparation. Review the listed series, material grade, finish, and thickness to confirm it suits your countertop and installation space.',
    ar: 'حوض مطبخ للاستخدام اليومي في الغسيل وتحضير الطعام. راجع السلسلة ودرجة الخامة والتشطيب والسماكة المذكورة للتأكد من ملاءمته لسطح العمل ومساحة التركيب.',
  },
  hood: {
    en: 'A kitchen hood designed to help extract cooking odours and air. Check the listed airflow, size, and installation requirements against your kitchen before ordering.',
    ar: 'شفاط مطبخ للمساعدة على سحب روائح وأبخرة الطهي. تحقق من معدل تدفق الهواء والمقاس ومتطلبات التركيب المذكورة ومدى توافقها مع مطبخك قبل الطلب.',
  },
  hob: {
    en: 'A cooking hob for a built-in kitchen setup. Confirm the listed fuel or electrical connection, dimensions, and installation requirements before purchase.',
    ar: 'موقد للطهي ضمن تجهيزات المطبخ المدمجة. تأكد من نوع توصيل الغاز أو الكهرباء والأبعاد ومتطلبات التركيب المذكورة قبل الشراء.',
  },
  oven: {
    en: 'A built-in oven for preparing everyday meals. Review its listed fuel type, power, finish, and electrical requirements to confirm compatibility with your kitchen.',
    ar: 'فرن مدمج لتحضير الوجبات اليومية. راجع نوع الوقود والقدرة والتشطيب ومتطلبات الكهرباء المذكورة للتأكد من توافقه مع تجهيزات مطبخك.',
  },
  microwave: {
    en: 'A microwave for reheating and preparing food. Check the listed input and output power and available settings to make sure they meet your needs.',
    ar: 'ميكروويف لتسخين الطعام وتحضيره. راجع قدرة الإدخال والإخراج ومستويات التشغيل المذكورة للتأكد من ملاءمتها لاستخدامك.',
  },
  hinge: {
    en: 'A cabinet hinge for fitting or replacing kitchen cabinetry hardware. Confirm the cup size, opening type, finish, and overlay style match your cabinet.',
    ar: 'مفصلة للخزائن، مناسبة لتركيب أو استبدال إكسسوارات وحدات المطبخ. تأكد من مقاس الكوب ونوع الفتح والتشطيب وطريقة التغطية بما يلائم الخزانة.',
  },
  drawer: {
    en: 'A drawer-slide accessory for cabinet storage. Check the listed length and cabinet compatibility before ordering.',
    ar: 'إكسسوار سكة درج لوحدات التخزين. تحقق من الطول المذكور وتوافقه مع الخزانة قبل الطلب.',
  },
  ironing: {
    en: 'A cabinet-integrated ironing-board accessory that helps keep laundry equipment organized. Confirm the cabinet dimensions and mounting space before installation.',
    ar: 'إكسسوار لوح كي مدمج في الخزانة يساعد على ترتيب مستلزمات الكي. تحقق من أبعاد الخزانة ومساحة التثبيت قبل التركيب.',
  },
  wardrobe: {
    en: 'A wardrobe storage accessory for organizing clothing and making better use of cabinet space. Check the listed mounting style and cabinet dimensions before installation.',
    ar: 'إكسسوار تخزين للخزانة لتنظيم الملابس والاستفادة من المساحة. تحقق من طريقة التثبيت وأبعاد الخزانة المذكورة قبل التركيب.',
  },
  organizer: {
    en: 'A kitchen or cabinet organizer that helps keep stored items accessible and orderly. Check the listed width, mounting style, and available cabinet space before ordering.',
    ar: 'منظم للمطبخ أو الخزانة يساعد على ترتيب المحتويات وسهولة الوصول إليها. تحقق من العرض وطريقة التثبيت والمساحة المتاحة داخل الخزانة قبل الطلب.',
  },
  accessory: {
    en: 'A practical kitchen or cabinet accessory. Review the product name and listed measurements to confirm its intended use and fit before ordering.',
    ar: 'إكسسوار عملي للمطبخ أو الخزائن. راجع اسم المنتج والمقاسات المذكورة للتأكد من الاستخدام والملاءمة قبل الطلب.',
  },
};

/** Provides a locale-aware, fact-based fallback for legacy products with no saved description. */
export const getProductDescription = (product: Product, language: ProductLanguage): string => {
  const localized = language === 'ar' ? product.descriptionAr : product.descriptionEn;
  if (localized?.trim()) return localized.trim();

  const savedDescription = product.description?.trim();
  if (savedDescription && (language === 'en' || /[\u0600-\u06ff]/.test(savedDescription))) {
    return savedDescription;
  }

  const intro = familyCopy[getProductFamily(product)][language];
  return language === 'ar'
    ? `${intro}\n\nالمواصفات المسجلة: ${product.name}.`
    : `${intro}\n\nListed product details: ${product.name}.`;
};

/** One name per language: Arabic shows nameAr, English shows name; fall back to the other only if missing. */
export const getProductName = (product: Pick<Product, 'name'> & { nameAr?: string }, language: ProductLanguage): string => {
  const en = (product.name || '').trim();
  const ar = (product.nameAr || '').trim();
  return language === 'ar' ? (ar || en) : (en || ar);
};
