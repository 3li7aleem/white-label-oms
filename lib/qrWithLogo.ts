import QRCode from 'qrcode';

export const RAW_BRAND_SVG_LOGO = `<svg viewBox="0 0 400 360" xmlns="http://www.w3.org/2000/svg">
  <polygon points="200,30 70,250 200,250" fill="#dfb175" stroke="#dfb175" stroke-width="1" />
  <polygon points="200,30 200,250 330,250" fill="#bc955d" stroke="#bc955d" stroke-width="1" />
  <line x1="200" y1="30" x2="200" y2="250" stroke="#a47d47" stroke-width="2" opacity="0.2" />
  <polygon points="70,251 200,251 330,251 200,254" fill="#3e2d14" opacity="0.3" />
  <g>
    <path d="M 132,215 L 132,142 L 158,170 L 184,142 L 184,215 L 172,215 L 172,168 L 158,182 L 144,168 L 144,215 Z" fill="#ffffff" stroke="#111111" stroke-width="5" stroke-linejoin="miter" />
    <path d="M 196,215 L 196,155 L 210,135 L 224,155 L 224,185 L 238,185 L 238,142 L 250,142 L 250,215 L 238,215 L 238,197 L 224,197 L 224,215 Z" fill="#ffffff" stroke="#111111" stroke-width="5" stroke-linejoin="miter" />
    <rect x="203" y="160" width="14" height="14" fill="#ffffff" stroke="#111111" stroke-width="2.5" />
    <line x1="210" y1="160" x2="210" y2="174" stroke="#111111" stroke-width="1.5" />
    <line x1="203" y1="167" x2="217" y2="167" stroke="#111111" stroke-width="1.5" />
  </g>
</svg>`;

export const DEFAULT_BRAND_LOGO_DATA_URL = 'data:image/svg+xml;base64,' + (
  typeof btoa === 'function' ? btoa(RAW_BRAND_SVG_LOGO) : Buffer.from(RAW_BRAND_SVG_LOGO, 'utf8').toString('base64')
);

export interface BrandedQrOptions {
  logoUrl?: string;
  size?: number;
  margin?: number;
  darkColor?: string;
  lightColor?: string;
  borderColor?: string;
  includeLogo?: boolean;
}

function loadImageSafe(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src || typeof Image === 'undefined') {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

/**
 * Generates a high-contrast, phone-camera-friendly QR code data URL
 * with ECC level Q and a clean centered company logo shield (~20% area).
 */
export async function generateBrandedQrDataUrl(
  value: string,
  options: BrandedQrOptions = {}
): Promise<string> {
  const {
    logoUrl,
    size = 420,
    margin = 3,
    darkColor = '#0f172a',
    lightColor = '#ffffff',
    borderColor = '#cbd5e1',
    includeLogo = true
  } = options;

  if (!value) return '';

  // Pure string fallback in non-DOM test environments
  if (typeof document === 'undefined') {
    return QRCode.toDataURL(value, {
      width: size,
      margin,
      errorCorrectionLevel: 'Q',
      color: { dark: darkColor, light: lightColor }
    });
  }

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;

  await QRCode.toCanvas(canvas, value, {
    width: size,
    margin,
    errorCorrectionLevel: 'Q',
    color: { dark: darkColor, light: lightColor }
  });

  if (!includeLogo) {
    return canvas.toDataURL('image/png');
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return canvas.toDataURL('image/png');
  }

  // Keep center emblem within ~20% so Q-level ECC (25%) decodes reliably on phone cameras
  const boxSize = Math.round(size * 0.21);
  const boxX = Math.round((size - boxSize) / 2);
  const boxY = Math.round((size - boxSize) / 2);
  const cornerRadius = Math.max(8, Math.round(boxSize * 0.18));

  ctx.save();
  drawRoundedRectPath(ctx, boxX - 3, boxY - 3, boxSize + 6, boxSize + 6, cornerRadius + 2);
  ctx.fillStyle = lightColor;
  ctx.fill();

  drawRoundedRectPath(ctx, boxX, boxY, boxSize, boxSize, cornerRadius);
  ctx.fillStyle = lightColor;
  ctx.fill();
  ctx.lineWidth = Math.max(1.5, Math.round(size * 0.005));
  ctx.strokeStyle = borderColor;
  ctx.stroke();

  let logoImg = logoUrl ? await loadImageSafe(logoUrl) : null;
  if (!logoImg && logoUrl !== DEFAULT_BRAND_LOGO_DATA_URL) {
    logoImg = await loadImageSafe(DEFAULT_BRAND_LOGO_DATA_URL);
  }

  const pad = Math.round(boxSize * 0.14);
  if (logoImg) {
    ctx.drawImage(logoImg, boxX + pad, boxY + pad, boxSize - pad * 2, boxSize - pad * 2);
  } else {
    ctx.fillStyle = darkColor;
    ctx.font = `900 ${Math.round(boxSize * 0.42)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('MH', size / 2, size / 2 + 1);
  }
  ctx.restore();

  return canvas.toDataURL('image/png');
}
