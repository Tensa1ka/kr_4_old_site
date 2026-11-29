import assert from 'node:assert/strict';
import test from 'node:test';
import { products } from '../src/products.mjs';
import { filterProducts, readCatalogFilters } from '../src/catalog.mjs';

test('keeps all twelve product URLs and IDs unique', () => {
  assert.equal(products.length, 12);
  assert.equal(new Set(products.map(product => product.id)).size, 12);
  assert.equal(new Set(products.map(product => product.page)).size, 12);
  assert.equal(products[0].page, 'product.html');
  assert.equal(products.at(-1).page, 'product-12.html');
});

test('filters the available sale and orders products by price', () => {
  const sale = filterProducts(products, readCatalogFilters('category=sale'));
  assert.deepEqual(sale.map(product => product.id), ['product-7']);
  const sorted = filterProducts(products, readCatalogFilters('sort=price-asc&in-stock=yes'));
  assert.equal(sorted.length, 11);
  assert.equal(sorted[0].id, 'product-12');
  assert.equal(sorted.at(-1).id, 'product-4');
});

test('combines category, search and price filters', () => {
  const result = filterProducts(products, readCatalogFilters('q=%20dOcK%20&type=work&category=new&price-to=3200'));
  assert.deepEqual(result.map(product => product.id), ['product-11']);
  assert.equal(filterProducts(products, readCatalogFilters('price-from=8000&price-to=1000')).length, 0);
});
