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
  labels.includes(name) && pattern.test(value)
);

const connection = ['Подключение', 'Подключение к ноутбуку', 'Разъёмы'];
const chargePorts = ['Порты', 'Разъёмы', 'Разъём', 'Вход', 'Питание'];

function specNumber(product, labels, pattern) {
  for (const [name, value] of product.specs) {
    if (!labels.includes(name)) continue;
    const match = value.replace(/\s(?=\d{3}\b)/g, '').match(pattern);
    if (match) return Number(match[1].replace(',', '.'));
  }
  return 0;
}

function runtimeHours(product) {
  const value = product.specs.find(([label]) => label === 'Время работы')?.[1];
  const match = value?.match(/(\d+(?:[.,]\d+)?)\s*(ч|д)/iu);
  return match ? Number(match[1].replace(',', '.')) * (match[2].toLowerCase() === 'д' ? 24 : 1) : 0;
}

const bluetooth = ['Bluetooth', product => fromSpecs(product, connection, /Bluetooth/i)];
const displaySize = product => specNumber(product, ['Экран'], /(\d+(?:[.,]\d+)?)\s*[″"]/u);
const powerWatts = product => specNumber(product, ['Мощность', 'Суммарная мощность', 'Выходная мощность'], /(\d+(?:[.,]\d+)?)\s*Вт/iu);
const capacity = product => specNumber(product, ['Ёмкость'], /(\d+)\s*мА[·⋅.]?ч/iu);

export const specificationFacets = {
  audio: {
    connection: {
      label: 'Подключение звука',
      options: {
        bluetooth,
        '3-5-mm': ['3,5 мм / AUX', product => fromSpecs(product, connection, /3,5 мм|\bAUX\b/i)],
        usb: ['USB-аудио', product => fromSpecs(product, connection, /\bUSB\b/i)],
      },
    },
    runtime: {
      label: 'От одной зарядки',
      options: {
        '6h': ['От 6 часов', product => runtimeHours(product) >= 6],
        '12h': ['От 12 часов', product => runtimeHours(product) >= 12],
        '24h': ['От 24 часов', product => runtimeHours(product) >= 24],
        '40h': ['От 40 часов', product => runtimeHours(product) >= 40],
      },
    },
    feature: {
      label: 'Функция',
      options: {
        anc: ['Активное шумоподавление', product => fromSpecs(product, ['Шумоподавление'], /\bANC\b/i)],
        water: ['Защита IPX', product => fromSpecs(product, ['Защита'], /IPX\d/i)],
        surround: ['Звук 7.1', product => fromSpecs(product, ['Звук'], /7\.1/)],
      },
    },
  },
  wearables: {
    runtime: {
      label: 'От одной зарядки',
      options: {
        '7d': ['От 7 дней', product => runtimeHours(product) >= 7 * 24],
        '10d': ['От 10 дней', product => runtimeHours(product) >= 10 * 24],
      },
    },
    screen: {
      label: 'Диагональ экрана',
      options: {
        '1-4': ['От 1,4″', product => displaySize(product) >= 1.4],
        '1-7': ['От 1,7″', product => displaySize(product) >= 1.7],
      },
    },
    feature: {
      label: 'Датчики',
      options: {
        gps: ['Встроенный GPS', product => fromSpecs(product, ['Датчики'], /\bGPS\b/i)],
        spo2: ['Датчик SpO₂', product => fromSpecs(product, ['Датчики'], /\bSpO2\b/i)],
      },
    },
  },
  work: {
    connection: {
      label: 'Подключение к компьютеру',
      options: {
        bluetooth,
        'usb-c': ['USB-C', product => fromSpecs(product, connection, /\bUSB-C\b/i)],
        'usb-a': ['USB-A', product => fromSpecs(product, connection, /\bUSB-A\b/i)],
      },
    },
    feature: {
      label: 'Функция',
      options: {
        rgb: ['Подсветка RGB', product => fromSpecs(product, ['Подсветка'], /RGB/i)],
        'full-hd': ['Видео Full HD', product => fromSpecs(product, ['Разрешение'], /Full HD/i)],
        'card-reader': ['Картридер SD / microSD', product => fromSpecs(product, ['Карты памяти'], /SD/i)],
        'number-pad': ['Цифровой блок', product => product.features.includes('Цифровой блок')],
      },
    },
  },
  power: {
    connection: {
      label: 'Разъём зарядки',
      options: {
        'usb-c': ['USB-C', product => fromSpecs(product, chargePorts, /\bUSB-C\b/i)],
        'usb-a': ['USB-A', product => fromSpecs(product, chargePorts, /\bUSB-A\b/i)],
      },
    },
    feature: {
      label: 'Стандарт зарядки',
      options: {
        qi: ['Беспроводная зарядка Qi', product => fromSpecs(product, ['Стандарт'], /\bQi\b/i)],
        'usb-pd': ['USB Power Delivery', product => fromSpecs(product, ['Стандарт', 'Протокол зарядки'], /USB Power Delivery/i)],
      },
    },
    wattage: {
      label: 'Заявленная мощность',
      options: {
        '20w': ['От 20 Вт', product => powerWatts(product) >= 20],
        '30w': ['От 30 Вт', product => powerWatts(product) >= 30],
        '65w': ['От 65 Вт', product => powerWatts(product) >= 65],
      },
    },
    capacity: {
      label: 'Ёмкость внешнего аккумулятора',
      options: {
        '10000': ['От 10 000 мА·ч', product => capacity(product) >= 10000],
        '20000': ['От 20 000 мА·ч', product => capacity(product) >= 20000],
      },
    },
  },
};

export function specOptionsForType(products, type, facet) {
  return Object.entries(specificationFacets[type]?.[facet]?.options ?? {}).filter(([, [, matches]]) =>
    products.some(product => product.type === type && matches(product))
  );
}

function validPrice(value) {
  return value?.trim() && Number.isFinite(Number(value)) && Number(value) >= 0 ? value : '';
}

export function readCatalogFilters(search = '') {
  const params = new URLSearchParams(search);
  const typeParam = params.get('type');
  const type = Object.hasOwn(productTypes, typeParam) ? typeParam : '';
  const sort = params.get('sort');
  if (type === 'power' && !params.has('feature') && params.get('connection') === 'qi') {
    params.set('feature', 'qi');
  }
  return {
    type,
    categories: params.getAll('category').filter(category => Object.hasOwn(collections, category)),
    sort: ['price-asc', 'price-desc'].includes(sort) ? sort : '',
    search: params.get('q') ?? '',
    minimum: validPrice(params.get('price-from')),
    maximum: validPrice(params.get('price-to')),
    inStock: params.get('in-stock') === 'yes',
    specs: Object.fromEntries(Object.entries(specificationFacets[type] ?? {}).map(([facet, { options }]) => {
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
  const options = specificationFacets[filters.type] ?? {};
  const matchesSpecs = Object.entries(filters.specs ?? {})
    .map(([facet, value]) => options[facet]?.options[value]?.[1]).filter(Boolean);
  const result = products.filter(product => {
    const collection = product.collection === 'sale' && !product.inStock ? '' : product.collection;
    return (!filters.type || product.type === filters.type)
      && (!filters.categories.length || filters.categories.includes(collection))
      && (!filters.inStock || product.inStock)
      && (!filters.minimum || product.price >= Number(filters.minimum))
      && (!filters.maximum || product.price <= Number(filters.maximum))
      && matchesSpecs.every(matches => matches(product))
      && searchScore(product, query) >= 0;
  });

  if (filters.sort) {
    const direction = filters.sort === 'price-desc' ? -1 : 1;
    result.sort((first, second) => direction * (first.price - second.price));
  }

  return result;
}
