const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { transformSync } = require('esbuild');

const root = path.resolve(__dirname, '../..');

function loadCryptoModule() {
  const filename = path.join(root, 'lib/invoiceCrypto.ts');
  const code = transformSync(fs.readFileSync(filename, 'utf8'), { loader: 'ts', format: 'cjs' }).code;
  const sandbox = {
    exports: {},
    module: { exports: {} },
    TextEncoder,
    TextDecoder,
    Buffer,
    crypto: require('node:crypto').webcrypto,
    btoa: str => Buffer.from(str, 'binary').toString('base64'),
    atob: str => Buffer.from(str, 'base64').toString('binary'),
    window: { location: { origin: 'https://store.example.com' } },
    encodeURIComponent,
    decodeURIComponent
  };
  vm.runInNewContext(code, sandbox, { filename });
  return sandbox.module.exports;
}

test('encryptInvoicePayload produces opaque token that decrypts cleanly with verifiedSignature', () => {
  const mod = loadCryptoModule();
  const payload = {
    o: 'ORD-1020',
    t: '2026-12-02T12:00:00Z',
    c: 'محمد عبد الله',
    p: '[رقم الهاتف]',
    i: [{ id: 'p1', n: 'فرن بلت إن إيطالي', s: 'OVN-90', q: 1, r: 195.5, img: 'https://example.com/oven.jpg' }],
    sub: 195.5,
    dsc: 0,
    tot: 195.5,
    pm: 'BenefitPay'
  };

  const url = mod.buildEncryptedVerificationUrl('https://store.example.com', payload);
  assert.equal(url.startsWith('https://store.example.com/?verify=MH1.'), true);
  assert.equal(url.includes('ORD-1020'), false);
  assert.equal(url.includes('محمد'), false);

  const token = decodeURIComponent(url.split('verify=')[1]);
  const decrypted = mod.decryptInvoicePayload(token);
  assert.ok(decrypted);
  assert.equal(decrypted.verifiedSignature, true);
  assert.equal(decrypted.o, 'ORD-1020');
  assert.equal(decrypted.c, 'محمد عبد الله');
  assert.equal(decrypted.i[0].n, 'فرن بلت إن إيطالي');
  assert.equal(decrypted.i[0].img, 'https://example.com/oven.jpg');
});

test('decryptInvoicePayload rejects any tampered ciphertext or signature', () => {
  const mod = loadCryptoModule();
  const token = mod.encryptInvoicePayload({
    o: 'ORD-1001',
    c: 'Customer',
    i: [{ n: 'Sink', q: 1, r: 50 }],
    sub: 50,
    dsc: 0,
    tot: 50,
    pm: 'Cash'
  });

  const parts = token.split('.');
  const lastChar = parts[2].slice(-1);
  const flipped = parts[2].slice(0, -1) + (lastChar === 'A' ? 'B' : 'A');
  const tamperedToken = [parts[0], parts[1], flipped, parts[3]].join('.');

  assert.equal(mod.decryptInvoicePayload(tamperedToken), null);
  assert.equal(mod.decryptInvoicePayload('not-a-valid-token'), null);
});

test('buildOrderVerificationUrl creates compact invoice+10char signed link and validates tampering', () => {
  const mod = loadCryptoModule();
  const order = { id: 'doc-1020', orderNumber: 'ORD-1020', total: 26.4 };
  const url = mod.buildOrderVerificationUrl(order, [], [], 'https://store.example.com');

  assert.match(url, /^https:\/\/store\.example\.com\/\?v=ORD-1020-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{10}$/);
  assert.equal(url.length < 70, true);

  const code = decodeURIComponent(url.split('?v=')[1]);
  assert.equal(mod.verifyShortOrderSignature(order, code), true);
  assert.equal(mod.verifyShortOrderSignature({ ...order, total: 99.9 }, code), false);
  assert.equal(mod.verifyShortOrderSignature({ id: 'doc-1019', orderNumber: 'ORD-1019', total: 26.4 }, code), false);
  assert.equal(mod.verifyShortOrderSignature(order, 'ORD-1020-AAAAAAAAAB'), false);
});
