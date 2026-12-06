/**
 * Encrypted & Tamper-Evident Invoice Verification Token Utility
 * Produces URL-safe encrypted verification tokens (`MH1.<iv>.<cipher>.<mac>`)
 * so invoice QR codes protect customer/price data and work offline without relying on REST lookups.
 */

const TOKEN_PREFIX = 'MH1';
const VERIFICATION_SECRET = 'MH-OMS-Bahrain-Verified-2026!#973';

// Standard FIPS 180-4 SHA-256 (synchronous across HTTP LAN tablets, Electron, Web, and Node tests)
const K256 = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
]);

function rotr(x: number, n: number): number {
  return (x >>> n) | (x << (32 - n));
}

function sha256Bytes(data: Uint8Array): Uint8Array {
  const len = data.length;
  const bitLen = len * 8;
  const paddedLen = Math.ceil((len + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(data);
  padded[len] = 0x80;

  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  const H = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19
  ]);
  const w = new Uint32Array(64);

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(offset + i * 4, false);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K256[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;
      h = g; g = f; f = e; e = (d + temp1) >>> 0;
      d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
    }
    H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0;
    H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0;
    H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
  }

  const out = new Uint8Array(32);
  const outView = new DataView(out.buffer);
  for (let i = 0; i < 8; i++) outView.setUint32(i * 4, H[i], false);
  return out;
}

const utf8Encode = (str: string): Uint8Array => {
  if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(str);
  const utf8 = unescape(encodeURIComponent(str));
  const arr = new Uint8Array(utf8.length);
  for (let i = 0; i < utf8.length; i++) arr[i] = utf8.charCodeAt(i);
  return arr;
};

const utf8Decode = (bytes: Uint8Array): string => {
  if (typeof TextDecoder !== 'undefined') return new TextDecoder().decode(bytes);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return decodeURIComponent(escape(bin));
};

function toBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  const b64 = typeof btoa === 'function' ? btoa(bin) : Buffer.from(bytes).toString('base64');
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(b64u: string): Uint8Array {
  const padded = b64u.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64u.length + 3) % 4);
  if (typeof atob === 'function') {
    const bin = atob(padded);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  return new Uint8Array(Buffer.from(padded, 'base64'));
}

function generateIvBytes(length = 8): Uint8Array {
  const out = new Uint8Array(length);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(out);
    return out;
  }
  for (let i = 0; i < length; i++) out[i] = Math.floor(Math.random() * 256);
  return out;
}

function deriveKeystream(ivB64: string, length: number): Uint8Array {
  const result = new Uint8Array(length);
  let block = 0;
  let offset = 0;
  while (offset < length) {
    const digest = sha256Bytes(utf8Encode(`${VERIFICATION_SECRET}:enc:${ivB64}:${block}`));
    const take = Math.min(digest.length, length - offset);
    result.set(digest.subarray(0, take), offset);
    offset += take;
    block++;
  }
  return result;
}

function computeAuthTag(ivB64: string, cipherB64: string): string {
  const macBytes = sha256Bytes(utf8Encode(`${VERIFICATION_SECRET}:mac:${ivB64}.${cipherB64}`));
  return toBase64Url(macBytes.subarray(0, 12));
}

export interface CompactVerificationItem {
  id?: string;
  n: string;
  s?: string;
  q: number;
  r: number;
  v?: number;
  img?: string;
}

export interface CompactVerificationPayload {
  o: string;
  t?: string;
  cId?: string;
  c: string;
  p?: string;
  i: CompactVerificationItem[];
  sub: number;
  dsc: number;
  tot: number;
  pm: string;
}

export function encryptInvoicePayload(payload: CompactVerificationPayload): string {
  const plainBytes = utf8Encode(JSON.stringify(payload));
  const ivB64 = toBase64Url(generateIvBytes(8));
  const stream = deriveKeystream(ivB64, plainBytes.length);
  const cipher = new Uint8Array(plainBytes.length);
  for (let idx = 0; idx < plainBytes.length; idx++) {
    cipher[idx] = plainBytes[idx] ^ stream[idx];
  }
  const cipherB64 = toBase64Url(cipher);
  const mac = computeAuthTag(ivB64, cipherB64);
  return `${TOKEN_PREFIX}.${ivB64}.${cipherB64}.${mac}`;
}

export function decryptInvoicePayload(token: string): (CompactVerificationPayload & { verifiedSignature: boolean }) | null {
  try {
    const trimmed = decodeURIComponent(String(token || '').trim());
    const parts = trimmed.split('.');
    if (parts.length !== 4 || parts[0] !== TOKEN_PREFIX) return null;
    const [, ivB64, cipherB64, mac] = parts;
    const expectedMac = computeAuthTag(ivB64, cipherB64);
    if (mac !== expectedMac) return null;

    const cipher = fromBase64Url(cipherB64);
    const stream = deriveKeystream(ivB64, cipher.length);
    const plain = new Uint8Array(cipher.length);
    for (let idx = 0; idx < cipher.length; idx++) {
      plain[idx] = cipher[idx] ^ stream[idx];
    }
    const parsed = JSON.parse(utf8Decode(plain));
    if (!parsed || typeof parsed !== 'object' || !parsed.o) return null;
    return { ...parsed, verifiedSignature: true };
  } catch {
    return null;
  }
}

export function expandCompactVerificationOrder(compact: CompactVerificationPayload & { verifiedSignature?: boolean }): any {
  return {
    id: compact.o,
    orderNumber: compact.o,
    date: compact.t,
    customerId: compact.cId,
    customerName: compact.c,
    customerPhone: compact.p,
    items: (compact.i || []).map(it => ({
      productId: it.id || '',
      name: it.n,
      sku: it.s || '',
      quantity: Number(it.q || 1),
      price: Number(it.r || 0),
      vatAmount: Number(it.v || 0),
      imageUrl: it.img || ''
    })),
    subtotal: Number(compact.sub || compact.tot || 0),
    discount: Number(compact.dsc || 0),
    total: Number(compact.tot || 0),
    paymentMethod: compact.pm || 'Cash',
    verifiedSignature: Boolean(compact.verifiedSignature)
  };
}

// Last-resort public origin for verification links. Resolution order is:
// 1. the configured public server URL (Settings), 2. the current public origin.
// A fixed fallback domain can be baked in here when shipping a branded build.
export const DEFAULT_CLOUD_ORIGIN = '';

export function isNonPublicOrigin(url?: string): boolean {
  const val = String(url || '').trim().toLowerCase();
  if (!val) return true;
  if (val.startsWith('file:')) return true;
  if (val.includes('trycloudflare.com')) return true;
  return /^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\]|192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/i.test(val);
}

export function resolvePublicOrigin(publicServerUrl?: string): string {
  const configured = publicServerUrl?.trim() || '';
  if (configured && !isNonPublicOrigin(configured)) {
    return configured.replace(/\/+$/, '');
  }

  if (typeof window !== 'undefined' && window.location?.origin && !isNonPublicOrigin(window.location.origin)) {
    return window.location.origin.replace(/\/+$/, '');
  }

  return DEFAULT_CLOUD_ORIGIN;
}

export function buildEncryptedVerificationUrl(
  baseOrigin: string,
  payload: CompactVerificationPayload,
  maxTokenLength = 1550
): string {
  const cleanOrigin = resolvePublicOrigin(baseOrigin);
  let token = encryptInvoicePayload(payload);

  if (token.length > maxTokenLength) {
    // Drop embedded HTTP image URLs to guarantee crisp scannable QR code size (receiver still resolves images by productId)
    const pruned: CompactVerificationPayload = {
      ...payload,
      i: payload.i.map(({ img: _img, ...rest }) => rest)
    };
    token = encryptInvoicePayload(pruned);
  }

  return `${cleanOrigin}/?verify=${encodeURIComponent(token)}`;
}

export interface InvoiceSourceOrder {
  id?: string;
  orderNumber?: string;
  date?: string;
  customerId?: string;
  customerName?: string;
  customerPhone?: string;
  subtotal?: number;
  discount?: number;
  total?: number;
  paymentMethod?: string;
  verificationToken?: string;
  items?: Array<{
    productId?: string;
    name?: string;
    sku?: string;
    quantity?: number;
    price?: number;
    vatAmount?: number;
    imageUrl?: string;
  }>;
}

export function buildCompactVerificationPayload(
  order: InvoiceSourceOrder,
  customers: Array<{ id?: string; name?: string; phone?: string }> = [],
  products: Array<{ id?: string; name?: string; sku?: string; imageUrl?: string }> = []
): CompactVerificationPayload {
  const customer = customers.find(c => c.id === order.customerId);
  const invoiceNum = order.orderNumber || order.id || 'INV';
  return {
    o: invoiceNum,
    t: order.date,
    cId: order.customerId,
    c: customer?.name || order.customerName || 'عميل نقدي',
    p: customer?.phone || order.customerPhone || '',
    i: (order.items || []).map(it => {
      const prod = products.find(p => p.id === it.productId || (it.productId && p.sku === it.productId));
      const candidateImg = prod?.imageUrl || it.imageUrl;
      const safeHttpImg =
        candidateImg && /^https?:\/\//i.test(candidateImg) && candidateImg.length < 220
          ? candidateImg
          : undefined;
      return {
        id: it.productId || prod?.id,
        n: prod?.name || it.name || 'صنف',
        s: prod?.sku || it.sku || '',
        q: Number(it.quantity || 1),
        r: Number(it.price || 0),
        ...(it.vatAmount ? { v: Number(it.vatAmount) } : {}),
        ...(safeHttpImg ? { img: safeHttpImg } : {})
      };
    }),
    sub: Number(order.subtotal ?? order.total ?? 0),
    dsc: Number(order.discount ?? 0),
    tot: Number(order.total ?? 0),
    pm: order.paymentMethod || 'Cash'
  };
}

const SHORT_SIG_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

export function computeShortOrderSignature(orderNumber: string, total: number = 0): string {
  const normNum = String(orderNumber || '').trim().toUpperCase();
  const totalFils = Math.round(Number(total || 0) * 1000);
  const hash = sha256Bytes(utf8Encode(`${VERIFICATION_SECRET}:v3:${normNum}:${totalFils}`));
  let code = '';
  for (let i = 0; i < 10; i++) {
    code += SHORT_SIG_ALPHABET[hash[i] & 31];
  }
  return code;
}

export function buildShortOrderVerificationCode(order: InvoiceSourceOrder): string {
  const existing = String(order.verificationToken || '').trim();
  const parsedExisting = parseShortVerificationCode(existing);
  const expectedOrderNum = String(order.orderNumber || order.id || 'INV').trim();
  if (parsedExisting && parsedExisting.orderNumber.toUpperCase() === expectedOrderNum.toUpperCase()) {
    return `${expectedOrderNum}-${parsedExisting.sig}`;
  }
  return `${expectedOrderNum}-${computeShortOrderSignature(expectedOrderNum, order.total)}`;
}

export function parseShortVerificationCode(raw: string): { orderNumber: string; sig: string } | null {
  try {
    const clean = decodeURIComponent(String(raw || '').trim());
    const match = clean.match(/^(.+)-([23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{10})$/i);
    if (!match) return null;
    return {
      orderNumber: match[1].trim(),
      sig: match[2].toUpperCase()
    };
  } catch {
    return null;
  }
}

export function verifyShortOrderSignature(order: InvoiceSourceOrder | null | undefined, rawCode: string): boolean {
  if (!order) return false;
  const parsed = parseShortVerificationCode(rawCode);
  if (!parsed) return false;
  const actualOrderNum = String(order.orderNumber || order.id || '').trim();
  if (!actualOrderNum || actualOrderNum.toUpperCase() !== parsed.orderNumber.toUpperCase()) {
    return false;
  }
  if (order.verificationToken && order.verificationToken.trim().toUpperCase() === `${actualOrderNum.toUpperCase()}-${parsed.sig}`) {
    return true;
  }
  const expected = computeShortOrderSignature(actualOrderNum, order.total);
  return parsed.sig === expected;
}

export function buildOrderVerificationToken(
  order: InvoiceSourceOrder,
  _customers: Array<{ id?: string; name?: string; phone?: string }> = [],
  _products: Array<{ id?: string; name?: string; sku?: string; imageUrl?: string }> = []
): string {
  return buildShortOrderVerificationCode(order);
}

export function buildOrderVerificationUrl(
  order: InvoiceSourceOrder,
  _customers: Array<{ id?: string; name?: string; phone?: string }> = [],
  _products: Array<{ id?: string; name?: string; sku?: string; imageUrl?: string }> = [],
  publicServerUrl?: string
): string {
  const cleanOrigin = resolvePublicOrigin(publicServerUrl);
  const code = buildShortOrderVerificationCode(order);
  return `${cleanOrigin}/?v=${encodeURIComponent(code)}`;
}
