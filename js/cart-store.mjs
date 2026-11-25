import { MAX_QUANTITY, getCartItems, readCart, setQuantity } from './cart.mjs';

const storageKey = 'shopproject-cart-v1';
const count = document.querySelector('[data-cart-count]');
const notice = document.querySelector('[data-cart-notice]');
let noticeTimer;

export function loadCart() {
  try {
    return readCart(localStorage.getItem(storageKey));
  } catch {
    return {};
  }
}

export function announceCart(message) {
  notice.textContent = message;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => { notice.textContent = ''; }, 4200);
}

function updateCount(cart) {
  const quantity = Object.values(cart).reduce((total, value) => total + value, 0);
  count.textContent = quantity;
  count.hidden = quantity === 0;
}

export function saveCart(cart) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(cart));
  } catch {
    announceCart('Не удалось сохранить изменения в браузере.');
    return false;
  }
  updateCount(cart);
  return true;
}

export function onCartStorageChange(callback) {
  window.addEventListener('storage', event => {
    if (event.key === storageKey || event.key === null) {
      callback(loadCart());
    }
  });
}

updateCount(loadCart());
onCartStorageChange(updateCount);

document.addEventListener('click', event => {
  const button = event.target.closest('button[data-cart-add]');
  if (!button) return;

  const cart = loadCart();
  const id = button.dataset.cartAdd;
  const quantity = cart[id] ?? 0;

  if (quantity >= MAX_QUANTITY) {
    announceCart(`В корзине уже ${MAX_QUANTITY} шт. этого товара.`);
    return;
  }

  const next = setQuantity(cart, id, quantity + 1);
  if (next !== cart && saveCart(next)) {
    const item = getCartItems({ [id]: 1 })[0];
    announceCart(`${item.name} — в корзине ${next[id]} шт.`);
  }
});
