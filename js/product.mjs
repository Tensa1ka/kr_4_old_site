const ruble = new Intl.NumberFormat('ru-RU', {
  style: 'currency',
  currency: 'RUB',
  trailingZeroDisplay: 'stripIfInteger',
  maximumFractionDigits: 2,
});

export function formatPrice(price) {
  return ruble.format(price);
}

export function getProductStatus(product) {
  return product.inStock ? 'В наличии' : 'Нет в наличии';
}
