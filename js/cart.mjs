import { productsById } from '../src/products.mjs';

export const MAX_QUANTITY = 10;
export const cartStorageKey = 'shopproject-cart-v1';

function validQuantity(quantity) {
  return Number.isInteger(quantity) && quantity >= 1 && quantity <= MAX_QUANTITY;
}

export function readCart(raw) {
  let stored;
  try {
    stored = JSON.parse(raw);
  } catch {
    return {};
  }

  if (!stored || typeof stored !== 'object' || Array.isArray(stored)) {
    return {};
  }

  return Object.fromEntries(Object.entries(stored).filter(([id, quantity]) =>
    Object.hasOwn(productsById, id) && productsById[id].inStock && validQuantity(quantity)
  ));
}

export function setQuantity(cart, id, quantity) {
  if ((!Object.hasOwn(productsById, id) || !productsById[id].inStock) || (quantity !== 0 && !validQuantity(quantity))) {
    return cart;
  }

  const next = { ...cart };
  if (quantity === 0) {
    delete next[id];
  } else {
    next[id] = quantity;
  }

  return next;
}

export function mergeCart(cart, additions) {
  const entries = Object.entries(additions);
  if (!entries.length || entries.some(([id, quantity]) =>
    !Object.hasOwn(productsById, id) || !productsById[id].inStock
    || !validQuantity(quantity) || !validQuantity((cart[id] ?? 0) + quantity)
  )) return null;

  return { ...cart, ...Object.fromEntries(entries.map(([id, quantity]) => [id, (cart[id] ?? 0) + quantity])) };
}

export function getCartItems(cart) {
  return Object.entries(cart).map(([id, quantity]) => ({ ...productsById[id], id, quantity }));
}

export function cartTotal(items) {
  return items.reduce((total, item) => total + item.price * item.quantity, 0);
}

export function getFileCartUrl(current, target, cart) {
  const page = new URL(current);
  const next = new URL(target, page);
  if (page.protocol !== 'file:' || next.protocol !== 'file:' || new URL('.', page).href !== new URL('.', next).href) {
    return null;
  }

  if (Object.keys(cart).length) {
    next.searchParams.set('basket', JSON.stringify(cart));
  } else {
    next.searchParams.delete('basket');
  }
  return next;
}
