const test = require('node:test');
const assert = require('node:assert/strict');
const schema = require('../src/controllers/appControllers/invoiceController/schemaValidate');

const validInvoice = {
  client: 'client-id',
  number: 1,
  year: 2026,
  status: 'draft',
  date: new Date(),
  expiredDate: new Date(),
  items: [{ itemName: 'Service', quantity: 1, price: 10000, total: 10000 }],
  taxRate: 17,
};

test('accepts a manually entered non-negative amount and percentage tax rate', () => {
  assert.equal(schema.validate(validInvoice).error, undefined);
  assert.equal((10000 * 17) / 100, 1700);
  assert.equal(10000 + (10000 * 17) / 100, 11700);
});

test('accepts zero as a valid amount and tax rate', () => {
  const { error } = schema.validate({
    ...validInvoice,
    items: [{ ...validInvoice.items[0], price: 0, total: 0 }],
    taxRate: 0,
  });
  assert.equal(error, undefined);
});

test('rejects negative or non-numeric amounts', () => {
  for (const price of [-1, 'not-a-number']) {
    assert.ok(schema.validate({
      ...validInvoice,
      items: [{ ...validInvoice.items[0], price }],
    }).error);
  }
});

test('rejects tax rates outside the percentage range', () => {
  for (const taxRate of [-1, 101]) {
    assert.ok(schema.validate({ ...validInvoice, taxRate }).error);
  }
});
