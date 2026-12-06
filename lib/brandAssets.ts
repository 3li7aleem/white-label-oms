import headerPng from '../assets/brand/letterhead_header.png';
import footerPng from '../assets/brand/letterhead_footer.png';
import stampTransparentPng from '../assets/brand/stamp_transparent.png';
import signatureTransparentPng from '../assets/brand/signature_transparent.png';
import blankLetterheadA4Png from '../assets/brand/letterhead_blank_A4.png';

export interface BrandAssets {
  header: string;
  footer: string;
  stamp: string;
  signature: string;
  blankA4: string;
}

const readOverride = (key: string): string | null => {
  try {
    const value = localStorage.getItem(`brand:${key}`);
    return value && value.startsWith('data:image/') ? value : null;
  } catch {
    return null;
  }
};

/**
 * Letterhead assets used by printed invoices, delivery notes and reports.
 * Bundled defaults are generic; companies replace them from Settings
 * (stored as data-URLs in localStorage under `brand:<key>`).
 */
export const getBrandAssets = (): BrandAssets => ({
  header: readOverride('header') ?? headerPng,
  footer: readOverride('footer') ?? footerPng,
  stamp: readOverride('stamp') ?? stampTransparentPng,
  signature: readOverride('signature') ?? signatureTransparentPng,
  blankA4: readOverride('blankA4') ?? blankLetterheadA4Png,
});
