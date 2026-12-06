const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { build } = require('esbuild');

async function loadPricingEngine() {
  const entry = path.join(__dirname, '..', '..', 'lib', 'pricingEngine.ts');
  const bundled = await build({
    entryPoints: [entry],
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node'
  });
  return import('data:text/javascript;base64,' + Buffer.from(bundled.outputFiles[0].text).toString('base64'));
}

const sampleProducts = [
  { id: 'p1', name: 'Built-in Oven', sku: 'OV-1', barcode: '1', category: 'Built-in Appliances', supplierId: 's1', purchasePrice: 80, salePrice: 120, stock: 6, lowStockThreshold: 2, status: 'Active' },
  { id: 'p2', name: 'Nano Sink', sku: 'SK-1', barcode: '2', category: 'Sinks', supplierId: 's1', purchasePrice: 30, salePrice: 50, stock: 3, lowStockThreshold: 2, status: 'Active' },
];

test('pricingEngine applies scheduled product/category promotions with priority and financial warnings', async () => {
  const { getProductPricing } = await loadPricingEngine();
  const now = new Date('2026-12-04T12:00:00Z');
  const promos = [
    { id: 'pr1', nameAr: 'خصم 10%', nameEn: '10% Off', scope: 'category', category: 'Built-in Appliances', discountType: 'percentage', discountValue: 10, startDate: '2026-12-01T00:00:00Z', endDate: '2026-12-31T23:59:59Z', showCountdown: true, showHomeBanner: true, priority: 5, stackable: false, active: true },
    { id: 'pr2', nameAr: 'خصم 50 د.ب', nameEn: '50 BHD Off', scope: 'product', productIds: ['p1'], discountType: 'fixed', discountValue: 50, startDate: '2026-12-01T00:00:00Z', endDate: '2026-12-31T23:59:59Z', showCountdown: false, showHomeBanner: false, priority: 10, stackable: false, active: true },
  ];

  const res = getProductPricing(sampleProducts[0], promos, now, 10);
  // Higher priority (10) wins and stops stacking: 120 - 50 = 70 (below cost 80!)
  assert.equal(res.finalPrice, 70);
  assert.equal(res.savingsAmount, 50);
  assert.equal(res.belowCost, true);
  assert.equal(res.appliedPromotions.length, 1);
  assert.equal(res.appliedPromotions[0].id, 'pr2');
});

test('pricingEngine evaluates bundles: original price, savings, cost, profit margin, and min component stock', async () => {
  const { evaluateBundle } = await loadPricingEngine();
  const bundle = {
    id: 'b1',
    nameAr: 'باقة المطبخ',
    nameEn: 'Kitchen Bundle',
    items: [
      { productId: 'p1', quantity: 1 }, // stock 6 => 6 bundles
      { productId: 'p2', quantity: 2 }, // stock 3 => floor(3/2) = 1 bundle
    ],
    bundlePrice: 190,
    showOnHome: true,
    active: true,
  };
  const res = evaluateBundle(bundle, sampleProducts, 10);
  assert.equal(res.originalPrice, 220); // 120 + 2*50
  assert.equal(res.savingsAmount, 30);
  assert.equal(res.totalCost, 140); // 80 + 2*30
  assert.equal(res.profit, 50);
  assert.equal(res.availableStock, 1);
  assert.equal(res.belowCost, false);
});

test('pricingEngine validates coupons (percentage cap, non-stackable guard, BOGO, usage limit)', async () => {
  const { evaluateCartPricing } = await loadPricingEngine();
  const now = new Date('2026-12-04T12:00:00Z');
  const coupons = [
    { id: 'c1', code: 'SAVE20', nameAr: 'خصم 20%', type: 'percentage', discountValue: 20, maxDiscountAmount: 15, usageLimit: 10, usedCount: 2, startDate: '2026-12-01T00:00:00Z', endDate: '2026-12-31T23:59:59Z', stackable: false, priority: 1, active: true },
    { id: 'c2', code: 'BOGO', nameAr: 'اشترِ 1 واحصل على 1', type: 'bogo', discountValue: 0, buyQuantity: 1, getFreeQuantity: 1, usedCount: 0, startDate: '2026-12-01T00:00:00Z', endDate: '2026-12-31T23:59:59Z', stackable: true, priority: 1, active: true },
    { id: 'c3', code: 'EXHAUSTED', nameAr: 'منتهي', type: 'fixed', discountValue: 5, usageLimit: 1, usedCount: 1, startDate: '2026-12-01T00:00:00Z', endDate: '2026-12-31T23:59:59Z', stackable: true, priority: 1, active: true },
  ];

  // 1) Percentage coupon capped at 15 BHD
  const r1 = evaluateCartPricing({ items: [{ product: sampleProducts[0], quantity: 1 }], promotions: [], coupons, couponCode: 'save20', now });
  assert.equal(r1.couponDiscount, 15);
  assert.equal(r1.netSubtotal, 105);
  assert.equal(r1.couponError, null);

  // 2) BOGO: 1 Oven (120) + 1 Sink (50) => cheapest item (50) free
  const r2 = evaluateCartPricing({ items: [{ product: sampleProducts[0], quantity: 1 }, { product: sampleProducts[1], quantity: 1 }], promotions: [], coupons, couponCode: 'BOGO', now });
  assert.equal(r2.couponDiscount, 50);
  assert.equal(r2.netSubtotal, 120);

  // 3) Exhausted coupon rejected
  const r3 = evaluateCartPricing({ items: [{ product: sampleProducts[0], quantity: 1 }], promotions: [], coupons, couponCode: 'EXHAUSTED', now });
  assert.equal(r3.couponDiscount, 0);
  assert.ok(r3.couponError);
});
