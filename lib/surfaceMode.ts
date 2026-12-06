export type SurfaceMode = 'storefront' | 'oms';

const env = (import.meta as any).env || {};

// Optional build-time overrides (see .env.example). When unset, the current
// origin is used, so the same build works on any domain.
export const STOREFRONT_ORIGIN: string = String(env.VITE_STOREFRONT_ORIGIN || '').trim().replace(/\/$/, '');
export const OMS_ORIGIN: string = String(env.VITE_OMS_ORIGIN || '').trim().replace(/\/$/, '');

/** Best public origin for customer-facing links (invoices, tracking). */
export function getPublicOrigin(): string {
  if (typeof window !== 'undefined' && /^https?:/.test(window.location.origin)) {
    return window.location.origin.replace(/\/$/, '');
  }
  return STOREFRONT_ORIGIN || OMS_ORIGIN;
}

/**
 * Determines whether the current runtime should present the public E-Commerce Storefront
 * or the internal OMS Dashboard / Staff Login.
 *
 * Rules:
 * - Electron Desktop (`window.omsDesktop`) ALWAYS runs in `'oms'` mode.
 * - Explicit `?surface=store` or `?surface=oms` query overrides (great for local/preview testing).
 * - Subdomains `app.*`, `oms.*`, `admin.*`, `*.vercel.app`, and `localhost` / `127.0.0.1` run in `'oms'` mode.
 * - Any other host (your apex or `www` domain) runs in `'storefront'` mode.
 */
export function getSurfaceMode(): SurfaceMode {
  if (typeof window === 'undefined') return 'oms';
  if ((window as any).omsDesktop) return 'oms';

  try {
    const params = new URLSearchParams(window.location.search);
    const override = (params.get('surface') || '').toLowerCase();
    if (override === 'store' || override === 'storefront') return 'storefront';
    if (override === 'oms' || override === 'app' || override === 'admin') return 'oms';
  } catch {
    // ignore malformed URLSearchParams
  }

  const host = (window.location.hostname || '').toLowerCase();
  if (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host.endsWith('.vercel.app') ||
    host.startsWith('app.') ||
    host.startsWith('oms.') ||
    host.startsWith('admin.')
  ) {
    return 'oms';
  }

  return 'storefront';
}

export function isStorefrontSurface(): boolean {
  return getSurfaceMode() === 'storefront';
}
