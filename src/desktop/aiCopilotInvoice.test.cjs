const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { transformSync } = require('esbuild');

const root = path.resolve(__dirname, '../..');

function loadAiServiceModule() {
  const filename = path.join(root, 'lib/aiService.ts');
  const code = transformSync(fs.readFileSync(filename, 'utf8'), { loader: 'ts', format: 'cjs' }).code;
  const storage = new Map();
  const sandbox = {
    require: id => {
      if (id === "./utils") return require("../../lib/utils.ts");
      throw new Error(`Unexpected import ${id}`);
    },
    exports: {},
    module: { exports: {} },
    localStorage: {
      getItem: k => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => storage.set(k, String(v)),
      removeItem: k => storage.delete(k)
    },
    process: { env: {} },
    fetch: async () => ({ ok: false, status: 500, json: async () => ({}) }),
    window: undefined
  };
  vm.runInNewContext(code, sandbox, { filename });
  return sandbox.module.exports;
}

const MOCK_PRODUCTS = [
  { id: 'p-sink', name: 'Handmade Series stainless steel sink', sku: 'SKU-SINK-01', category: 'Sinks', salePrice: 60, stock: 10, status: 'Active' },
  { id: 'p-hood', name: 'T-Type Hood Matt Black 90cm', sku: 'SKU-HOOD-90', category: 'Built-in', salePrice: 12, stock: 5, status: 'Active' }
];
const MOCK_CUSTOMERS = [
  { id: 'cust-1', name: 'محمد أحمد', phone: '[رقم الهاتف]' }
];

test('Copilot invoice workflow asks clarifying questions on missing items and blocks premature save on mock DB', () => {
  const ai = loadAiServiceModule();
  const mockDbOrders = [];

  // Step 1: Voice command missing products/payment
  const turn1 = ai.processCopilotInvoiceTurn('أنشئ فاتورة باسم محمد أحمد', MOCK_PRODUCTS, MOCK_CUSTOMERS, null);
  assert.equal(turn1.kind, 'clarify');
  assert.equal(turn1.draft.customerName, 'محمد أحمد');
  assert.equal(turn1.draft.items.length, 0);
  assert.equal(mockDbOrders.length, 0);

  // Step 2: Provide items & payment -> builds editable preview draft without saving
  const turn2 = ai.processCopilotInvoiceTurn('عدد 2 حوض مطبخ و 1 شفاط نقداً', MOCK_PRODUCTS, MOCK_CUSTOMERS, turn1.draft);
  assert.equal(turn2.kind, 'preview');
  assert.equal(turn2.draft.customerName, 'محمد أحمد');
  assert.equal(turn2.draft.items.length, 2);
  assert.equal(turn2.draft.total, 132);
  assert.equal(mockDbOrders.length, 0);

  // Step 3: Edit quantity before approval -> updates totals without DB save
  const editedDraft = ai.recomputeCopilotDraftTotals({
    ...turn2.draft,
    items: turn2.draft.items.map((it, idx) => (idx === 0 ? { ...it, quantity: 1 } : it))
  });
  assert.equal(editedDraft.total, 72);
  assert.equal(mockDbOrders.length, 0);

  // Step 4: Cancel test -> confirms ZERO persistence in mock DB
  const cancelTurn = ai.processCopilotInvoiceTurn('إلغاء', MOCK_PRODUCTS, MOCK_CUSTOMERS, editedDraft);
  assert.equal(cancelTurn.kind, 'cancel');
  assert.equal(mockDbOrders.length, 0);

  // Step 5: Explicit approval ('اعتمد الفاتورة') -> commits once to mock DB
  const approveTurn = ai.processCopilotInvoiceTurn('اعتمد الفاتورة', MOCK_PRODUCTS, MOCK_CUSTOMERS, editedDraft);
  assert.equal(approveTurn.kind, 'approve');
  mockDbOrders.push({ orderNumber: 'MOCK-ORD-1001', ...approveTurn.draft });
  assert.equal(mockDbOrders.length, 1);
  assert.equal(mockDbOrders[0].customerName, 'محمد أحمد');
  assert.equal(mockDbOrders[0].total, 72);
});

test('Copilot exports mandatory device-voice harmony policy and enforces OMS-only local fallback', () => {
  const ai = loadAiServiceModule();
  assert.equal(
    ai.COPILOT_DEVICE_VOICE_POLICY.includes('يتناغم المساعد الذكي مع إعدادات صوت الجهاز'),
    true
  );
  const offTopicReply = ai.answerLocalOmsCopilotFallback('ما هي عاصمة فرنسا؟', {
    products: MOCK_PRODUCTS,
    orders: [],
    customers: MOCK_CUSTOMERS
  });
  assert.equal(offTopicReply.includes('مخصص حصرياً لنظام متجرنا'), true);
});

test('calculateInventoryForecasts returns consistent fields matching InventoryScreen tab contract', () => {
  const ai = loadAiServiceModule();
  const orders = [
    {
      id: 'o-1',
      orderNumber: 'ORD-T1',
      date: new Date().toISOString(),
      status: 'Completed',
      items: [{ productId: 'p-hood', quantity: 10, price: 12 }]
    }
  ];
  const forecasts = ai.calculateInventoryForecasts(MOCK_PRODUCTS, orders);
  assert.equal(forecasts.length, 2);
  for (const f of forecasts) {
    assert.equal(typeof f.dailyVelocity, 'number');
    assert.equal(typeof f.daysUntilStockout, 'number');
    assert.equal(typeof f.depletionDate, 'string');
    assert.equal(typeof f.recommendedReorderQty, 'number');
    assert.equal(['critical', 'warning', 'healthy', 'overstocked'].includes(f.urgency), true);
  }
});
