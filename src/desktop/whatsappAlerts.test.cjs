const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { transformSync } = require('esbuild');

const root = path.resolve(__dirname, '../..');

function loadWhatsAppModule() {
  const filename = path.join(root, 'lib/whatsappService.ts');
  const code = transformSync(fs.readFileSync(filename, 'utf8'), { loader: 'ts', format: 'cjs' }).code;
  const openedUrls = [];
  const storage = new Map();
  const sandbox = {
    exports: {},
    module: { exports: {} },
    window: {
      location: { origin: 'https://store.example.com' },
      open: url => openedUrls.push(url)
    },
    localStorage: {
      getItem: k => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => storage.set(k, String(v))
    },
    fetch: async () => ({ ok: false }),
    URLSearchParams,
    encodeURIComponent
  };
  vm.runInNewContext(code, sandbox, { filename });
  return { mod: sandbox.module.exports, openedUrls };
}

test('cleanPhoneForWhatsApp normalizes 8-digit Bahrain numbers to +973 format', () => {
  const { mod } = loadWhatsAppModule();
  assert.equal(mod.cleanPhoneForWhatsApp('[رقم الهاتف]'), '973[رقم الهاتف]');
  assert.equal(mod.cleanPhoneForWhatsApp('+973 3596-5477'), '973[رقم الهاتف]');
  assert.equal(mod.cleanPhoneForWhatsApp('00973[رقم الهاتف]'), '973[رقم الهاتف]');
});

test('sendOrderReadyWhatsApp opens wa.me with customer name, order number and invoice link', async () => {
  const { mod, openedUrls } = loadWhatsAppModule();
  const res = await mod.sendOrderReadyWhatsApp({
    phone: '[رقم الهاتف]',
    customerName: 'محمد علي',
    orderNumber: 'ORD-1020',
    totalFormatted: '125.000 د.ب',
    language: 'ar'
  });
  assert.equal(res.success, true);
  assert.equal(res.method, 'wa.me');
  assert.equal(openedUrls.length, 1);
  assert.match(decodeURIComponent(openedUrls[0]), /973[رقم الهاتف]/);
  assert.match(decodeURIComponent(openedUrls[0]), /ORD-1020/);
  assert.match(decodeURIComponent(openedUrls[0]), /125\.000/);
  assert.match(decodeURIComponent(openedUrls[0]), /\?invoice=ORD-1020/);
});

test('sendDeliveryAlertWhatsApp renders tracking link and driver details for Out for Delivery', async () => {
  const { mod, openedUrls } = loadWhatsAppModule();
  await mod.sendDeliveryAlertWhatsApp({
    phone: '33112233',
    customerName: 'سارة',
    orderNumber: 'ORD-1021',
    status: 'Out for Delivery',
    address: 'الرفاع الشرقي',
    driverName: 'خالد',
    driverPhone: '39990000',
    language: 'ar'
  });
  const decoded = decodeURIComponent(openedUrls[0]);
  assert.match(decoded, /97333112233/);
  assert.match(decoded, /ORD-1021/);
  assert.match(decoded, /خالد/);
  assert.match(decoded, /\?track=ORD-1021/);
});

test('sendOverduePaymentWhatsApp includes overdue amount, due date and reference', async () => {
  const { mod, openedUrls } = loadWhatsAppModule();
  await mod.sendOverduePaymentWhatsApp({
    phone: '36667788',
    customerName: 'شركة المدار',
    referenceNumber: 'عقد المطبخ K-101',
    amountDueFormatted: '450.000 د.ب',
    dueDate: '2026-12-01',
    language: 'ar'
  });
  const decoded = decodeURIComponent(openedUrls[0]);
  assert.match(decoded, /97336667788/);
  assert.match(decoded, /450\.000/);
  assert.match(decoded, /K-101/);
  assert.match(decoded, /2026-12-01/);
});
