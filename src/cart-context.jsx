import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { cartStorageKey, getFileCartUrl, MAX_QUANTITY, mergeCart, readCart, setQuantity } from '../js/cart.mjs';
import { productsById } from './products.mjs';
import { logAction } from './action-log.mjs';

const CartContext = createContext(null);

function readBrowserCart() {
  if (window.location.protocol === 'file:') {
    return readCart(new URLSearchParams(window.location.search).get('basket'));
  }
  try {
    return readCart(window.localStorage.getItem(cartStorageKey));
  } catch {
    return {};
  }
}

export function CartProvider({ children }) {
  const [cart, setCart] = useState({});
  const [notice, setNotice] = useState('');
  const latest = useRef(cart);
  const noticeTimer = useRef(null);

  useEffect(() => {
    function refresh() {
      latest.current = readBrowserCart();
      setCart(latest.current);
    }

    function onStorage(event) {
      if (event.key === cartStorageKey || event.key === null) refresh();
    }

    function carryLocalCart(event) {
      const link = event.target.closest('a[href]');
      if (!link) return;
      const target = getFileCartUrl(window.location.href, link.href, latest.current);
      if (target) link.href = target.href;
    }

    refresh();
    window.addEventListener('storage', onStorage);
    window.addEventListener('popstate', refresh);
    window.addEventListener('pageshow', refresh);
    if (window.location.protocol === 'file:') {
      document.addEventListener('click', carryLocalCart, true);
      document.addEventListener('auxclick', carryLocalCart, true);
    }

    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('popstate', refresh);
      window.removeEventListener('pageshow', refresh);
      document.removeEventListener('click', carryLocalCart, true);
      document.removeEventListener('auxclick', carryLocalCart, true);
      clearTimeout(noticeTimer.current);
    };
  }, []);

  function announce(message, event) {
    setNotice(message);
    if (event) logAction(event);
    clearTimeout(noticeTimer.current);
    noticeTimer.current = setTimeout(() => setNotice(''), 4200);
  }

  function currentCart() {
    return window.location.protocol === 'file:' ? latest.current : readBrowserCart();
  }

  function saveCart(next) {
    if (window.location.protocol === 'file:') {
      const url = getFileCartUrl(window.location.href, window.location.href, next);
      try {
        window.history.replaceState(window.history.state, '', url);
      } catch {
        // The links still carry the cart when the browser restricts local history.
      }
    } else {
      try {
        window.localStorage.setItem(cartStorageKey, JSON.stringify(next));
      } catch {
        announce('Не удалось сохранить изменения в браузере.', 'cart_storage_failed');
        return null;
      }
    }

    latest.current = next;
    setCart(next);
    return next;
  }

  function changeQuantity(id, quantity, increment = false) {
    const current = currentCart();
    const nextQuantity = increment ? (current[id] ?? 0) + quantity : quantity;
    if (nextQuantity > MAX_QUANTITY) {
      announce(`В корзине уже ${MAX_QUANTITY} шт. этого товара.`, 'cart_limit');
      return null;
    }
    const next = setQuantity(current, id, nextQuantity);
    if (next === current || !saveCart(next)) return null;
    logAction(increment ? 'cart_added' : quantity === 0 ? 'cart_removed' : 'cart_quantity_changed');
    return next;
  }

  function addItems(items) {
    const next = mergeCart(currentCart(), items);
    if (!next) {
      announce(`Не удалось добавить выбранные позиции. Проверьте наличие и лимит ${MAX_QUANTITY} шт. на товар.`, 'cart_limit');
      return false;
    }
    if (!saveCart(next)) return false;
    announce('Товары добавлены в корзину.', 'cart_batch_added');
    return true;
  }

  function addToCart(id) {
    const next = changeQuantity(id, 1, true);
    if (next) announce(`${productsById[id].name} — в корзине ${next[id]} шт.`);
  }

  return (
    <CartContext.Provider value={{ cart, notice, changeQuantity, addToCart, addItems, announce }}>
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  return useContext(CartContext);
}
