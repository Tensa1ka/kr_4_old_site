export const productTypes = {
  audio: 'Аудио',
  wearables: 'Умные часы',
  work: 'Для работы',
  power: 'Зарядка',
};

export const collections = {
  popular: 'Популярные',
  new: 'Новинки',
  sale: 'Распродажа',
};

function validPrice(value) {
  return value?.trim() && Number.isFinite(Number(value)) && Number(value) >= 0 ? value : '';
}

export function readCatalogFilters(search = '') {
  const params = new URLSearchParams(search);
  const type = params.get('type');
  const sort = params.get('sort');
  return {
    type: Object.hasOwn(productTypes, type) ? type : '',
    categories: params.getAll('category').filter(category => Object.hasOwn(collections, category)),
    sort: ['price-asc', 'price-desc'].includes(sort) ? sort : '',
    search: params.get('q') ?? '',
    minimum: validPrice(params.get('price-from')),
    maximum: validPrice(params.get('price-to')),
    inStock: params.get('in-stock') === 'yes',
  };
}

export function filterProducts(products, filters) {
  const query = filters.search.trim().toLocaleLowerCase('ru');
  const result = products.filter(product => {
    const collection = product.collection === 'sale' && !product.inStock ? '' : product.collection;
    const searchable = `${product.name} ${product.description}`.toLocaleLowerCase('ru');
    return (!filters.type || product.type === filters.type)
      && (!filters.categories.length || filters.categories.includes(collection))
      && (!filters.inStock || product.inStock)
      && (!filters.minimum || product.price >= Number(filters.minimum))
      && (!filters.maximum || product.price <= Number(filters.maximum))
      && searchable.includes(query);
  });

  if (filters.sort) {
    const direction = filters.sort === 'price-desc' ? -1 : 1;
    result.sort((first, second) => direction * (first.price - second.price));
  }

  return result;
}
