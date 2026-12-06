const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { LocalDatabase } = require('./database.cjs');
const cloudSync = require('./cloudSync.cjs');
const { recordLoginLog } = require('./loginLogger.cjs');

async function withDatabase(run) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'oms-cloudsync-test-'));
  const db = new LocalDatabase(path.join(dir, 'oms.sqlite'));
  try {
    return await run(db);
  } finally {
    db.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

test('normalizeForFirestore enforces integer stock and required product/order fields without stripping optional properties', () => {
  const prod = cloudSync.normalizeForFirestore('products', {
    id: 'p1',
    name: 'Hob',
    stock: '7.4',
    lowStockThreshold: 2.2,
    warrantyMonths: 12,
    imageUrl: 'data:image/png;base64,abc'
  });
  assert.equal(prod.stock, 7);
  assert.equal(prod.lowStockThreshold, 2);
  assert.equal(prod.status, 'Active');
  assert.equal(prod.imageUrl, 'data:image/png;base64,abc');
  assert.equal(prod.id, undefined);

  const firestoreFields = cloudSync.toFirestoreFields(prod);
  assert.deepEqual(firestoreFields.stock, { integerValue: '7' });
  assert.deepEqual(firestoreFields.lowStockThreshold, { integerValue: '2' });

  const order = cloudSync.normalizeForFirestore('orders', {
    id: 'o1',
    orderNumber: 'ORD-1018',
    customerId: 'c1',
    customerName: 'MOHAMED HUSAIN',
    deliveryFee: 2,
    benefitPayRef: 'BP-999',
    splitDetails: { cash: 10, card: 5 },
    items: [{ productId: 'p1', quantity: 2, price: 12, vatPercent: 10, vatAmount: 2.4 }],
    subtotal: 24,
    total: 26.4
  });
  assert.equal(order.customerName, 'MOHAMED HUSAIN');
  assert.equal(order.deliveryFee, 2);
  assert.equal(order.benefitPayRef, 'BP-999');
  assert.deepEqual(order.splitDetails, { cash: 10, card: 5 });

  const parsed = cloudSync.parseFirestoreFields(cloudSync.toFirestoreFields(order));
  assert.equal(parsed.deliveryFee, 2);
  assert.equal(parsed.customerName, 'MOHAMED HUSAIN');
  assert.deepEqual(parsed.splitDetails, { cash: 10, card: 5 });
});

test('recordLoginLog persists read audit notifications safely without storing raw PINs or passwords', async () => {
  await withDatabase(async db => {
    const pushed = [];
    const broadcasted = [];
    const user = { id: 'u-admin', name: 'Master Admin', email: 'admin@example.com', role: 'Admin' };

    const okLog = recordLoginLog({
      db,
      platform: 'Desktop',
      method: 'PIN',
      status: 'Success',
      user,
      broadcastFn: cols => broadcasted.push(cols),
      pushFn: (col, rec) => pushed.push({ col, rec })
    });
    assert.ok(okLog);
    assert.equal(okLog.messageKey, 'auth.login_log');
    assert.equal(okLog.read, true);
    assert.equal(okLog.screen, 'users');
    assert.equal(okLog.messageParams.platform, 'Desktop');
    assert.equal(okLog.messageParams.method, 'PIN');
    assert.equal(okLog.messageParams.status, 'Success');

    const failPin = recordLoginLog({
      db,
      platform: 'Tablet',
      method: 'PIN',
      status: 'Failed',
      identifier: '9876',
      reason: 'Invalid PIN'
    });
    assert.equal(failPin.messageParams.identifier, 'PIN');
    assert.equal(JSON.stringify(failPin).includes('9876'), false);

    const normalized = cloudSync.normalizeForFirestore('notifications', okLog, db);
    assert.equal(normalized.read, true);
    assert.equal(normalized.messageKey, 'auth.login_log');
    assert.equal(normalized.screen, 'users');
    assert.deepEqual(broadcasted, [['notifications']]);
    assert.equal(pushed.length, 1);
  });
});
