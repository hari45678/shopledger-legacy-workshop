'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const pricing = require('../lib/pricing');
const invoice = require('../lib/invoice');
const reports = require('../lib/reports');

function riceOrder(overrides) {
  return Object.assign({
    id: 7,
    date: '01/03/2022',
    customer: 'Test customer',
    paymentMode: 'cash',
    status: 'completed',
    items: [{
      id: 1,
      sku: 'GRN-001',
      name: 'Rice',
      hsn: '1006',
      price: 600,
      qty: 1
    }],
    coupon: '',
    subtotal: 600,
    discount: 0,
    tax: 30,
    total: 630
  }, overrides || {});
}

test('invoice figures match billed HSN slab GST and totals', function () {
  const order = riceOrder();
  const billed = pricing.computeTotals(order.items, order.coupon);
  const printed = invoice.computeInvoiceFigures(order);

  assert.deepEqual(
    { subtotal: billed.subtotal, discount: billed.discount, tax: billed.tax, total: billed.total },
    { subtotal: 600, discount: 0, tax: 30, total: 630 }
  );
  assert.deepEqual(
    { subtotal: printed.subtotal, discount: printed.discount, tax: printed.tax, total: printed.total },
    { subtotal: 600, discount: 0, tax: 30, total: 630 }
  );
  assert.equal(printed.rows[0].gstPercent, 5);
  assert.equal(printed.rows[0].lineTax, 30);
  assert.equal(printed.cgst, 15);
  assert.equal(printed.sgst, 15);
  assert.equal(printed.cgst + printed.sgst, printed.tax);
});

test('invoice figures match billed coupon discount and GST basis', function () {
  const order = riceOrder({ coupon: 'SAVE10' });
  const billed = pricing.computeTotals(order.items, order.coupon);
  order.discount = billed.discount;
  order.tax = billed.tax;
  order.total = billed.total;
  const printed = invoice.computeInvoiceFigures(order);

  assert.deepEqual(
    { discount: billed.discount, tax: billed.tax, total: billed.total },
    { discount: 60, tax: 27, total: 567 }
  );
  assert.deepEqual(
    { discount: printed.discount, tax: printed.tax, total: printed.total },
    { discount: 60, tax: 27, total: 567 }
  );
});

test('GST reconciliation matches the in-memory billed order', function () {
  const order = riceOrder();
  const result = reports.getGstReconciliation({
    orders: [order],
    products: [],
    customers: []
  });

  assert.equal(result.totalChecked, 1);
  assert.equal(result.mismatchCount, 0);
  assert.equal(result.totalDelta, 0);
  assert.equal(result.rows[0].ledgerTax, 30);
  assert.equal(result.rows[0].invoiceTax, 30);
  assert.equal(result.rows[0].matched, true);
});
