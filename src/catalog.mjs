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

const fromSpecs = (product, labels, pattern) => product.specs.some(([name, value]) =>
  (labels === null || labels.includes(name)) && pattern.test(value)
);

function runtimeHours(product) {
  const runtime = product.specs.find(([label]) => label === 'Время работы')?.[1];
  const amount = runtime?.match(/(\d+(?:[.,]\d+)?)\s*(ч|д)/iu);
  return amount ? Number(amount[1].replace(',', '.')) * (amount[2] === 'д' ? 24 : 1) : 0;
}

export const specificationFacets = {
  connection: {
    label: 'Подключение и разъёмы',
    options: {
      bluetooth: ['Bluetooth', product => fromSpecs(product, ['Подключение'], /Bluetooth/i)],
      'usb-c': ['USB-C', product => fromSpecs(product, null, /USB-C/i)],
      'usb-a': ['USB-A', product => fromSpecs(product, null, /USB-A/i)],
      '3-5-mm': ['3,5 мм', product => fromSpecs(product, ['Подключение'], /3,5 мм/)],
      qi: ['Беспроводная зарядка Qi', product => fromSpecs(product, ['Стандарт'], /\bQi\b/i)],
    },
  },
  feature: {
    label: 'Функция',
    options: {
      anc: ['Активное шумоподавление', product => fromSpecs(product, ['Шумоподавление'], /\bANC\b/i)],
      gps: ['GPS', product => fromSpecs(product, ['Датчики'], /\bGPS\b/i)],
      rgb: ['Подсветка RGB', product => fromSpecs(product, ['Подсветка'], /RGB/i)],
      water: ['Водозащита', product => fromSpecs(product, ['Защита'], /IPX\d|\bATM\b/i)],
      'usb-pd': ['USB Power Delivery', product => fromSpecs(product, null, /USB Power Delivery/i)],
      'full-hd': ['Видео Full HD', product => fromSpecs(product, ['Разрешение'], /Full HD/i)],
    },
  },
  runtime: {
    label: 'Заявленное время работы',
    options: {
      '12h': ['От 12 часов', product => runtimeHours(product) >= 12],
      '24h': ['От 24 часов', product => runtimeHours(product) >= 24],
    },
  },
};

export function specOptionsForType(products, type, facet) {
  return Object.entries(specificationFacets[facet].options).filter(([, [, matches]]) =>
    products.some(product => (!type || product.type === type) && matches(product))
  );
}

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
    specs: Object.fromEntries(Object.entries(specificationFacets).map(([facet, { options }]) => {
      const value = params.get(facet);
      return [facet, Object.hasOwn(options, value) ? value : ''];
    })),
  };
}

function normalizeSearch(value) {
  return value.normalize('NFKC').toLocaleLowerCase('ru').replace(/ё/g, 'е')
    .replace(/[^a-zа-я0-9]+/gu, ' ').trim();
}

function searchScore(product, query) {
  if (!query) return 0;
  const name = normalizeSearch(product.name);
  const sku = normalizeSearch(product.sku);
  if (name === query || sku === query || sku.replaceAll(' ', '') === query) return 4;
  if (name.startsWith(query) || sku.startsWith(query)) return 3;
  const words = query.split(' ');
  if (words.every(word => name.includes(word))) return 2;
  const details = normalizeSearch([
    product.name, product.sku, product.description, ...product.features, ...product.specs.flat(),
  ].join(' '));
  return words.every(word => details.includes(word)) ? 1 : -1;
}

export function searchSuggestions(products, text) {
  const query = normalizeSearch(text);
  if (query.length < 2) return [];
  return products.map(product => ({ product, score: searchScore(product, query) }))
    .filter(({ score }) => score > 0)
    .sort((first, second) => second.score - first.score || Number(second.product.inStock) - Number(first.product.inStock))
    .slice(0, 5)
    .map(({ product }) => product);
}

export function filterProducts(products, filters) {
  const query = normalizeSearch(filters.search);
  const specs = Object.entries(filters.specs ?? {}).filter(([, value]) => value);
  const result = products.filter(product => {
    const collection = product.collection === 'sale' && !product.inStock ? '' : product.collection;
    return (!filters.type || product.type === filters.type)
      && (!filters.categories.length || filters.categories.includes(collection))
      && (!filters.inStock || product.inStock)
      && (!filters.minimum || product.price >= Number(filters.minimum))
      && (!filters.maximum || product.price <= Number(filters.maximum))
      && specs.every(([facet, value]) => specificationFacets[facet]?.options[value]?.[1](product))
      && searchScore(product, query) >= 0;
  });

  if (filters.sort) {
    const direction = filters.sort === 'price-desc' ? -1 : 1;
    result.sort((first, second) => direction * (first.price - second.price));
  }

  return result;
}
