import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { getFileCartUrl, MAX_QUANTITY, readCart, setQuantity } from '../js/cart.mjs';
import { productsById } from './products.mjs';

const storageKey = 'shopproject-cart-v1';
const CartContext = createContext(null);

function readBrowserCart() {
  if (window.location.protocol === 'file:') {
    return readCart(new URLSearchParams(window.location.search).get('basket'));
  }
  try {
    return readCart(window.localStorage.getItem(storageKey));
  } catch {
    return {};
  }
}

export function CartProvider({ children }) {
  const [cart, setCart] = useState({});
  const [ready, setReady] = useState(false);
  const [notice, setNotice] = useState('');
  const latest = useRef(cart);
  const noticeTimer = useRef(null);

  useEffect(() => {
    function refresh() {
      latest.current = readBrowserCart();
      setCart(latest.current);
    }

    function onStorage(event) {
      if (event.key === storageKey || event.key === null) refresh();
    }

    function carryLocalCart(event) {
      const link = event.target.closest('a[href]');
      if (!link) return;
      const target = getFileCartUrl(window.location.href, link.href, latest.current);
      if (target) link.href = target.href;
    }

    refresh();
    setReady(true);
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

  function announce(message) {
    setNotice(message);
    clearTimeout(noticeTimer.current);
    noticeTimer.current = setTimeout(() => setNotice(''), 4200);
  }

  function changeQuantity(id, quantity, increment = false) {
    // Re-read the HTTP cart so a newer edit from a different tab is preserved.
    const localFile = window.location.protocol === 'file:';
    const current = localFile ? latest.current : readBrowserCart();
    const nextQuantity = increment ? (current[id] ?? 0) + quantity : quantity;
    if (nextQuantity > MAX_QUANTITY) {
      announce(`В корзине уже ${MAX_QUANTITY} шт. этого товара.`);
      return null;
    }

    const next = setQuantity(current, id, nextQuantity);
    if (next === current) return null;

    if (localFile) {
      const url = getFileCartUrl(window.location.href, window.location.href, next);
      try {
        window.history.replaceState(window.history.state, '', url);
      } catch {
        // The links still carry the cart when the browser restricts local history.
      }
    } else {
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        announce('Не удалось сохранить изменения в браузере.');
        return null;
      }
    }

    latest.current = next;
    setCart(next);
    return next;
  }

  function addToCart(id) {
    const next = changeQuantity(id, 1, true);
    if (next) announce(`${productsById[id].name} — в корзине ${next[id]} шт.`);
  }

  return (
    <CartContext.Provider value={{ cart, ready, notice, changeQuantity, addToCart, announce }}>
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  return useContext(CartContext);
}
