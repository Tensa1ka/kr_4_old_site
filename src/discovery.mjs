export const deviceNeeds = {
  travel: { label: 'В дорогу', products: ['product-10', 'product-7', 'product-1'] },
  work: { label: 'Для работы и звонков', products: ['product-6', 'product-5', 'product-11', 'product-4'] },
  sport: { label: 'Для спорта', products: ['product-3'] },
  games: { label: 'Для игр', products: ['product-8', 'product-4'] },
  power: { label: 'Для зарядки', products: ['product-12', 'product-7'] },
};

export const deviceBudgets = [3000, 5000, 8000, Infinity];

export const bundleTemplates = {
  desk: {
    label: 'Рабочее место',
    slots: [
      { id: 'control', label: 'Клавиатура или мышь', products: ['product-5', 'product-4'] },
      { id: 'accessory', label: 'Камера или хаб', products: ['product-6', 'product-11'] },
      { id: 'power', label: 'Зарядка по желанию', products: ['product-12', 'product-7'], optional: true },
    ],
  },
  travel: {
    label: 'В дорогу',
    slots: [
      { id: 'audio', label: 'Наушники или колонка', products: ['product-10', 'product-1', 'product-2'] },
      { id: 'power', label: 'Зарядка', products: ['product-7', 'product-12'] },
      { id: 'watch', label: 'Часы по желанию', products: ['product-3'], optional: true },
    ],
  },
  games: {
    label: 'Игры',
    slots: [
      { id: 'audio', label: 'Гарнитура или наушники', products: ['product-8', 'product-1'] },
      { id: 'control', label: 'Клавиатура или мышь', products: ['product-4', 'product-5'] },
      { id: 'camera', label: 'Камера по желанию', products: ['product-6'], optional: true },
    ],
  },
};

function availableFrom(ids, productsById) {
  return ids.map(id => productsById[id]).filter(product => product?.inStock);
}

export function recommendDevices(need, budget, productsById) {
  if (!Object.hasOwn(deviceNeeds, need) || !deviceBudgets.includes(budget)) return [];
  return availableFrom(deviceNeeds[need].products, productsById)
    .filter(product => product.price <= budget);
}

export function bundleSlots(preset, productsById) {
  if (!Object.hasOwn(bundleTemplates, preset)) return [];
  return bundleTemplates[preset].slots.map(slot => ({
    ...slot,
    products: availableFrom(slot.products, productsById),
  }));
}

export function summarizeBundle(slots, selections) {
  if (!slots.length) return null;
  const items = {};
  let total = 0;

  for (const slot of slots) {
    const selected = selections[slot.id];
    if (!selected && slot.optional) continue;
    const product = slot.products.find(option => option.id === selected && option.inStock);
    if (!product) return null;
    items[product.id] = (items[product.id] ?? 0) + 1;
    total += product.price;
  }

  return { items, total };
}

export function findStockAlternatives(product, products) {
  if (product.inStock) return [];
  return products.filter(candidate => candidate.inStock && candidate.id !== product.id && candidate.type === product.type)
    .sort((first, second) => Math.abs(first.price - product.price) - Math.abs(second.price - product.price))
    .slice(0, 3);
}
