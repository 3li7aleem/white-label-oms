declare const __APP_VERSION__: string | undefined;

export const APP_VERSION: string =
  typeof __APP_VERSION__ !== 'undefined' && __APP_VERSION__
    ? __APP_VERSION__
    : '1.3.27';

export const DEVELOPER_INFO = {
  name: '3li7aleem',
  phone: '33029006',
  telHref: 'tel:+97333029006',
  whatsappHref: 'https://wa.me/97333029006',
} as const;

/**
 * Compare two semantic version strings (e.g. "1.3.1" vs "1.3.0").
 * Returns a positive number when `latest > current`, negative when `<`, or `0` when equal.
 */
export function compareVersions(a: string, b: string): number {
  const parse = (v: string) =>
    String(v || '')
      .trim()
      .replace(/^v/i, '')
      .split('.')
      .map(part => Number.parseInt(part, 10) || 0);

  const pa = parse(a);
  const pb = parse(b);
  const len = Math.max(pa.length, pb.length, 3);
  for (let i = 0; i < len; i++) {
    const da = pa[i] ?? 0;
    const db = pb[i] ?? 0;
    if (da !== db) return da - db;
  }
  return 0;
}

export function isNewerVersion(latest: string, current: string): boolean {
  return compareVersions(latest, current) > 0;
}
