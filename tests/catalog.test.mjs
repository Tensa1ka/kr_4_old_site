import assert from 'node:assert/strict';
import test from 'node:test';
import { products } from '../src/products.mjs';
import { filterProducts, readCatalogFilters, searchSuggestions, specOptionsForType } from '../src/catalog.mjs';

test('keeps all 24 product URLs, IDs and SKUs unique', () => {
  assert.equal(products.length, 24);
  assert.equal(new Set(products.map(product => product.id)).size, 24);
  assert.equal(new Set(products.map(product => product.page)).size, 24);
  assert.equal(new Set(products.map(product => product.sku)).size, 24);
  assert.equal(products[0].page, 'product.html');
  assert.equal(products.at(-1).page, 'product-24.html');
});

test('filters the available sale and orders products by price', () => {
  const sale = filterProducts(products, readCatalogFilters('category=sale'));
  assert.deepEqual(sale.map(product => product.id), ['product-7']);
  const sorted = filterProducts(products, readCatalogFilters('sort=price-asc&in-stock=yes'));
  assert.equal(sorted.length, 23);
  assert.equal(sorted[0].id, 'product-12');
  assert.equal(sorted.at(-1).id, 'product-20');
});

test('combines category, search and price filters', () => {
  const result = filterProducts(products, readCatalogFilters('q=%20dOcK%20&type=work&category=new&price-to=3200'));
  assert.deepEqual(result.map(product => product.id), ['product-11']);
  assert.equal(filterProducts(products, readCatalogFilters('price-from=8000&price-to=1000')).length, 0);
});

test('search suggestions and full results match a model, technical terms, and a compact SKU', () => {
  assert.equal(searchSuggestions(products, 'd').length, 0);
  assert.deepEqual(searchSuggestions(products, ' GD1011 ').map(product => product.id), ['product-11']);
  assert.deepEqual(searchSuggestions(products, 'АкТиВнОе Шумоподавление').map(product => product.id), ['product-1', 'product-14']);
  assert.deepEqual(filterProducts(products, readCatalogFilters('q=gd1011')).map(product => product.id), ['product-11']);
});

test('technical facets use product specifications and compose with stock and category', () => {
  assert.deepEqual(specOptionsForType(products, 'wearables', 'feature').map(([value]) => value), ['gps', 'spo2']);
  const charging = readCatalogFilters('type=power&connection=usb-c&feature=usb-pd&in-stock=yes');
  assert.deepEqual(filterProducts(products, charging).map(product => product.id), ['product-12', 'product-24']);
  assert.deepEqual(filterProducts(products, readCatalogFilters('type=audio&feature=anc')).map(product => product.id), ['product-1', 'product-14']);
  assert.deepEqual(filterProducts(products, readCatalogFilters('type=audio&runtime=24h')).map(product => product.id),
    ['product-1', 'product-14']);
  assert.deepEqual(filterProducts(products, readCatalogFilters('type=wearables&screen=1-7')).map(product => product.id), ['product-17']);
  assert.equal(filterProducts(products, readCatalogFilters('type=wearables&connection=qi')).length, 3);
  assert.equal(readCatalogFilters('type=audio&feature=arbitrary').specs.feature, '');
});

test('charging ignores an autonomy filter from a stale URL', () => {
  const filters = readCatalogFilters('type=power&runtime=24h');
  assert.deepEqual(filterProducts(products, filters).map(product => product.id),
    ['product-7', 'product-9', 'product-12', 'product-22', 'product-23', 'product-24']);
});

test('audio connectivity does not count USB-C charging sockets as audio inputs', () => {
  assert.ok(!specOptionsForType(products, 'audio', 'connection').some(([value]) => value === 'usb-c'));
});

test('charging filters by declared power and power bank capacity', () => {
  assert.deepEqual(filterProducts(products, readCatalogFilters('type=power&wattage=30w')).map(product => product.id),
    ['product-12', 'product-24']);
  assert.deepEqual(filterProducts(products, readCatalogFilters('type=power&capacity=20000')).map(product => product.id),
    ['product-7']);
});

test('retains Qi from older charging links that stored it as a connection', () => {
  assert.deepEqual(filterProducts(products, readCatalogFilters('type=power&connection=qi')).map(product => product.id),
    ['product-9', 'product-23']);
});
