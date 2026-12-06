const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { transformSync } = require('esbuild');

const root = path.resolve(__dirname, '../..');

function loadArabicHelpers() {
  const filename = path.join(root, 'lib/arabicHelpers.ts');
  const code = transformSync(fs.readFileSync(filename, 'utf8'), { loader: 'ts', format: 'cjs' }).code;
  const sandbox = {
    require: id => {
      if (id === "./utils") return require("../../lib/utils.ts");
      throw new Error(`Unexpected import ${id}`);
    },
    exports: {},
    module: { exports: {} },
  };
  sandbox.exports = sandbox.module.exports;
  vm.runInNewContext(code, sandbox, { filename });
  return sandbox.module.exports;
}

test('formatArabicCount agrees with singular, dual, plural (3-10), and 11+ forms', () => {
  const { formatArabicCount } = loadArabicHelpers();

  assert.equal(formatArabicCount(8, 'صنف نفد بالكامل', 'صنفان نفدا بالكامل', 'أصناف نفدت بالكامل', 'صنفاً نفد بالكامل'), '8 أصناف نفدت بالكامل');
  assert.equal(formatArabicCount(7, 'عملية مكتملة', 'عمليتان مكتملتان', 'عمليات مكتملة'), '7 عمليات مكتملة');
  assert.equal(formatArabicCount(1, 'عملية مكتملة', 'عمليتان مكتملتان', 'عمليات مكتملة'), '1 عملية مكتملة');
  assert.equal(formatArabicCount(2, 'عملية مكتملة', 'عمليتان مكتملتان', 'عمليات مكتملة'), 'عمليتان مكتملتان');
  assert.equal(formatArabicCount(15, 'صنف نفد بالكامل', 'صنفان نفدا بالكامل', 'أصناف نفدت بالكامل', 'صنفاً نفد بالكامل'), '15 صنفاً نفد بالكامل');
});

test('translateStatusLabel and translateCategoryLabel localize status & category names cleanly', () => {
  const { translateStatusLabel, translateCategoryLabel } = loadArabicHelpers();

  assert.equal(translateStatusLabel('Completed', true), 'مكتملة');
  assert.equal(translateStatusLabel('Pending', true), 'قيد الانتظار');
  assert.equal(translateStatusLabel('Completed', false), 'Completed');

  assert.equal(translateCategoryLabel('Built-in Appliances', true), 'أجهزة مدمجة (Built-in)');
  assert.equal(translateCategoryLabel('Sinks', true), 'أحواض المطابخ');
  assert.equal(translateCategoryLabel('Built-in Appliances', false), 'Built-in Appliances');
});

test('findWarrantyBySerialOrOrder locates sold item by serial number and validates warranty status', () => {
  const { computeWarrantyEndDate, findWarrantyBySerialOrOrder } = loadArabicHelpers();

  const recentDate = new Date();
  recentDate.setMonth(recentDate.getMonth() - 2);
  const recentIso = recentDate.toISOString();

  const oldDate = new Date();
  oldDate.setFullYear(oldDate.getFullYear() - 3);
  const oldIso = oldDate.toISOString();

  const products = [
    { id: 'p1', name: 'Built-in Oven 60cm', warrantyMonths: 12 },
    { id: 'p2', name: 'Gas Hob', warrantyMonths: 12 },
  ];

  const orders = [
    {
      id: 'o1',
      orderNumber: 'ORD-2001',
      date: recentIso,
      customerId: 'c1',
      status: 'Completed',
      items: [{ productId: 'p1', quantity: 1, price: 120, serialNumber: 'SN-OVEN-998' }],
    },
    {
      id: 'o2',
      orderNumber: 'ORD-1001',
      date: oldIso,
      customerId: 'c2',
      status: 'Completed',
      items: [{ productId: 'p2', quantity: 1, price: 85, serialNumber: 'SN-HOB-OLD' }],
    },
  ];

  const validHit = findWarrantyBySerialOrOrder(orders, products, 'sn-oven-998');
  assert.ok(validHit);
  assert.equal(validHit.order.orderNumber, 'ORD-2001');
  assert.equal(validHit.isUnderWarranty, true);
  assert.equal(validHit.warrantyEndDate, computeWarrantyEndDate(recentIso, 12));

  const expiredHit = findWarrantyBySerialOrOrder(orders, products, 'SN-HOB-OLD');
  assert.ok(expiredHit);
  assert.equal(expiredHit.isUnderWarranty, false);

  assert.equal(findWarrantyBySerialOrOrder(orders, products, 'UNKNOWN-999'), null);
});

test('resolvePublicOrigin binds localhost, 127.0.0.1, LAN, and tunnel origins to cloud URL', () => {
  const filename = path.join(root, 'lib/invoiceCrypto.ts');
  const code = transformSync(fs.readFileSync(filename, 'utf8'), { loader: 'ts', format: 'cjs' }).code;
  const loadWithOrigin = (origin) => {
    const sandbox = {
      exports: {},
      module: { exports: {} },
      TextEncoder,
      TextDecoder,
      Buffer,
      crypto: require('node:crypto').webcrypto,
      btoa: str => Buffer.from(str, 'binary').toString('base64'),
      atob: str => Buffer.from(str, 'base64').toString('binary'),
      window: { location: { origin } },
      encodeURIComponent,
      decodeURIComponent
    };
    vm.runInNewContext(code, sandbox, { filename });
    return sandbox.module.exports;
  };

  assert.equal(loadWithOrigin('http://127.0.0.1:4180').resolvePublicOrigin(), '');
  assert.equal(loadWithOrigin('http://localhost:5173').resolvePublicOrigin(), '');
  assert.equal(loadWithOrigin('http://127.0.0.1:4180').resolvePublicOrigin('http://localhost:3050'), '');
  assert.equal(loadWithOrigin('file://').resolvePublicOrigin('https://washer-lines-shop-shark.trycloudflare.com'), '');
  assert.equal(loadWithOrigin('https://store.example.com').resolvePublicOrigin(), 'https://store.example.com');
  assert.equal(loadWithOrigin('https://my-oms.vercel.app').resolvePublicOrigin(), 'https://my-oms.vercel.app');
});

test('appVersion semver comparison and release manifests match package.json cleanly', () => {
  const filename = path.join(root, 'lib/appVersion.ts');
  const code = transformSync(fs.readFileSync(filename, 'utf8'), { loader: 'ts', format: 'cjs' }).code;
  const sandbox = {
    exports: {},
    module: { exports: {} }
  };
  sandbox.exports = sandbox.module.exports;
  vm.runInNewContext(code, sandbox, { filename });
  const { APP_VERSION, isNewerVersion, compareVersions } = sandbox.module.exports;

  assert.equal(isNewerVersion('1.3.1', '1.3.0'), true);
  assert.equal(isNewerVersion('1.3.1', '1.3.1'), false);
  assert.equal(isNewerVersion('1.3.0', '1.3.1'), false);
  assert.equal(compareVersions('v1.10.0', '1.3.1') > 0, true);

  const rootPkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  const desktopPkg = JSON.parse(fs.readFileSync(path.join(root, 'src/desktop/package.json'), 'utf8'));
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'public/version.json'), 'utf8'));
  assert.equal(APP_VERSION, rootPkg.version);
  assert.equal(desktopPkg.version, rootPkg.version);
  assert.equal(manifest.version, rootPkg.version);
  assert.match(manifest.downloadUrl, new RegExp(`v${rootPkg.version.replaceAll('.', '\\.')}`));
});

test('printExportHelper triggers AndroidPrinter, Electron IPC, and browser print cleanly', async () => {
  const filename = path.join(root, 'lib/printExportHelper.ts');
  const code = transformSync(fs.readFileSync(filename, 'utf8'), { loader: 'ts', format: 'cjs' }).code;
  const fakeRequire = id => {
    if (id === 'jspdf') return class FakePdf { constructor() { this.internal = { pageSize: { getWidth: () => 210, getHeight: () => 297 } }; } getImageProperties() { return { width: 794, height: 1122 }; } addImage() {} addPage() {} save() {} output() { return 'data:application/pdf;base64,AAA='; } };
    if (id === 'html2canvas') return async () => ({ width: 1588, height: 2244, toDataURL: () => 'data:image/jpeg;base64,AAA=' });
    throw new Error(`Unexpected import: ${id}`);
  };
  let androidPrinted = false;
  let desktopPrinted = false;
  let browserPrinted = false;

  const runWithWindow = async (winOverrides) => {
    const sandbox = {
      exports: {},
      module: { exports: {} },
      require: fakeRequire,
      setTimeout,
      clearTimeout,
      document: {
        getElementById: () => null,
        documentElement: { dir: 'rtl' },
        body: { classList: { add() {}, remove() {} }, appendChild() {} },
        createElement: () => ({ style: {}, className: '', setAttribute() {}, appendChild() {}, remove() {}, querySelectorAll: () => [] })
      },
      window: {
        addEventListener() {},
        print: () => { browserPrinted = true; },
        ...winOverrides
      }
    };
    sandbox.exports = sandbox.module.exports;
    vm.runInNewContext(code, sandbox, { filename });
    return sandbox.module.exports;
  };

  const androidHelper = await runWithWindow({ AndroidPrinter: { printPage: () => { androidPrinted = true; } } });
  await androidHelper.printDocumentCleanly(null);
  assert.equal(androidPrinted, true);

  const desktopHelper = await runWithWindow({ omsDesktop: { call: async m => { if (m === 'print') { desktopPrinted = true; return { ok: true }; } return { ok: false }; } } });
  await desktopHelper.printDocumentCleanly(null);
  assert.equal(desktopPrinted, true);

  const browserHelper = await runWithWindow({});
  await browserHelper.printDocumentCleanly(null);
  assert.equal(browserPrinted, true);
});

test('letterheadLayout enforces exact PNG aspect ratios, safe body margins, overlay clamping & persistence, and multi-page table pagination', () => {
  const layoutFile = path.join(root, 'lib/letterheadLayout.ts');
  const code = transformSync(fs.readFileSync(layoutFile, 'utf8'), { loader: 'ts', format: 'cjs' }).code;
  const store = {};
  const sandbox = {
    exports: {},
    module: { exports: {} },
    localStorage: {
      getItem: k => (k in store ? store[k] : null),
      setItem: (k, v) => { store[k] = String(v); }
    },
    window: { getComputedStyle: () => ({ marginTop: '0', marginBottom: '0' }) }
  };
  sandbox.exports = sandbox.module.exports;
  vm.runInNewContext(code, sandbox, { filename: layoutFile });

  const {
    MH_A4_METRICS,
    MH_BODY_BOUNDS,
    DEFAULT_OVERLAY_LAYOUT,
    clampOverlayRect,
    loadRememberedOverlays,
    saveRememberedOverlays,
    paginateMeasuredContent
  } = sandbox.module.exports;

  // Verify unmodified brand assets exist cleanly in assets/brand
  for (const name of [
    'letterhead_header.png',
    'letterhead_footer.png',
    'stamp_transparent.png',
    'signature_transparent.png',
    'MH_letterhead_blank_A4.png'
  ]) {
    assert.ok(fs.existsSync(path.join(root, 'assets/brand', name)), `Missing brand asset: ${name}`);
  }

  // Exact aspect ratios at 794px A4 width and safe non-overlapping body zone
  assert.equal(MH_A4_METRICS.pageWidthPx, 794);
  assert.equal(MH_A4_METRICS.pageHeightPx, 1123);
  assert.equal(MH_A4_METRICS.headerHeightPx, 159);
  assert.equal(MH_A4_METRICS.footerHeightPx, 74);
  assert.ok(MH_BODY_BOUNDS.topPx > MH_A4_METRICS.headerHeightPx);
  assert.ok(MH_BODY_BOUNDS.topPx + MH_BODY_BOUNDS.maxHeightPx <= MH_A4_METRICS.pageHeightPx - MH_A4_METRICS.footerHeightPx);

  // Default overlays sit near right side above footer with stamp slightly overlapping signature
  assert.ok(DEFAULT_OVERLAY_LAYOUT.stamp.x + DEFAULT_OVERLAY_LAYOUT.stamp.width > DEFAULT_OVERLAY_LAYOUT.signature.x);
  assert.ok(DEFAULT_OVERLAY_LAYOUT.signature.x > MH_A4_METRICS.pageWidthPx / 2);

  // Clamping keeps overlays out of header/footer and remembered in localStorage
  const moved = clampOverlayRect({ x: 9999, y: -50, width: 140 }, 249, 230);
  assert.ok(moved.y >= MH_A4_METRICS.headerHeightPx + 6);
  assert.ok(moved.x <= MH_A4_METRICS.pageWidthPx - moved.width - 16);
  saveRememberedOverlays({ stamp: moved, signature: DEFAULT_OVERLAY_LAYOUT.signature });
  assert.equal(loadRememberedOverlays().stamp.x, moved.x);

  // Mock DOM table pagination across 2 pages repeating <thead>
  const makeEl = (tag, height, outerHtml) => ({
    tagName: tag.toUpperCase(),
    outerHTML: outerHtml,
    hasAttribute: () => false,
    children: [],
    getBoundingClientRect: () => ({ height }),
    cloneNode(deep) {
      if (deep) return makeEl(tag, height, outerHtml);
      const cloned = makeEl(tag, height, outerHtml);
      cloned._children = [];
      cloned.appendChild = c => cloned._children.push(c);
      Object.defineProperty(cloned, 'outerHTML', {
        get: () => `<${tag}>${cloned._children.map(c => c.outerHTML).join('')}</${tag}>`
      });
      return cloned;
    },
    querySelector: () => null,
  });

  const thead = makeEl('thead', 40, '<thead><tr><th>Col</th></tr></thead>');
  const rows = [1, 2, 3, 4].map(n => makeEl('tr', 250, `<tr><td>Row ${n}</td></tr>`));
  const tableEl = {
    tagName: 'TABLE',
    tHead: thead,
    hasAttribute: attr => attr === 'data-print-table',
    children: [],
    tBodies: [{
      rows,
      cloneNode() {
        const b = { _rows: [], appendChild(r) { b._rows.push(r); }, get outerHTML() { return `<tbody>${b._rows.map(r => r.outerHTML).join('')}</tbody>`; } };
        return b;
      }
    }],
    getBoundingClientRect: () => ({ height: 1040 }),
    cloneNode() {
      const t = { _parts: [], appendChild(p) { t._parts.push(p); }, get outerHTML() { return `<table>${t._parts.map(p => p.outerHTML).join('')}</table>`; } };
      return t;
    },
    querySelector: () => null,
  };
  const headerBlock = {
    tagName: 'DIV',
    outerHTML: '<div data-print-block="meta">Meta</div>',
    hasAttribute: attr => attr === 'data-print-block',
    children: [],
    getBoundingClientRect: () => ({ height: 80 }),
    cloneNode() { return headerBlock; },
    querySelector: () => null,
  };
  const wrapperDiv = {
    tagName: 'DIV',
    hasAttribute: () => false,
    children: [headerBlock, tableEl],
  };
  const fakeMeasure = { children: [wrapperDiv], innerHTML: '' };
  const splitPages = paginateMeasuredContent(fakeMeasure, 858);
  assert.equal(splitPages.length, 2);
  assert.ok(splitPages[0].includes('data-print-block="meta"'));
  assert.ok(splitPages[0].includes('<thead><tr><th>Col</th></tr></thead>'));
  assert.ok(splitPages[1].includes('<thead><tr><th>Col</th></tr></thead>'));
  assert.ok(splitPages[0].includes('Row 1') && splitPages[0].includes('Row 2'));
  assert.ok(splitPages[1].includes('Row 3') && splitPages[1].includes('Row 4'));
});
