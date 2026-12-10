import assert from 'node:assert/strict';
import test from 'node:test';
import { bundleSlots, findStockAlternatives, recommendDevices, summarizeBundle } from '../src/discovery.mjs';
import { products, productsById } from '../src/products.mjs';

test('recommends scenarios within the budget using available products only', () => {
  assert.deepEqual(recommendDevices('sport', 3000, productsById), []);
  assert.deepEqual(recommendDevices('sport', 8000, productsById).map(product => product.id), ['product-3', 'product-16']);
  const availability = { ...productsById, 'product-10': { ...productsById['product-10'], inStock: false } };
  assert.deepEqual(recommendDevices('travel', 5000, availability).map(product => product.id), ['product-7', 'product-15', 'product-22']);
});

test('prices the entire selected bundle and rejects incomplete or unavailable items', () => {
  const selection = { control: 'product-5', accessory: 'product-6', power: 'product-12' };
  assert.deepEqual(summarizeBundle(bundleSlots('desk', productsById), selection), {
    items: { 'product-5': 1, 'product-6': 1, 'product-12': 1 },
    total: 7670,
  });
  assert.equal(summarizeBundle(bundleSlots('desk', productsById), { control: 'product-5' }), null);
  const availability = { ...productsById, 'product-6': { ...productsById['product-6'], inStock: false } };
  const slots = bundleSlots('desk', availability);
  assert.deepEqual(slots[1].products.map(product => product.id), ['product-11', 'product-21']);
  assert.equal(summarizeBundle(slots, selection), null);
});

test('replaces an unavailable item with available products in the same category by price distance', () => {
  const station = productsById['product-9'];
  assert.deepEqual(findStockAlternatives(station, products).map(product => product.id), ['product-23', 'product-22', 'product-24']);
  assert.deepEqual(findStockAlternatives(productsById['product-7'], products), []);
});
