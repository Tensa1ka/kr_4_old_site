import { catalogSavings, usePriceQuote } from './price-quote.jsx';
import { useEffect, useRef, useState } from 'react';
import { MAX_QUANTITY, cartTotal, getCartItems, readCart } from '../js/cart.mjs';
import { formatPrice } from '../js/product.mjs';
import { useCart } from './cart-context.jsx';
import { Breadcrumbs } from './layout.jsx';

const quantities = Array.from({ length: MAX_QUANTITY }, (_, index) => index + 1);

function SharedCart() {
  const { addItems } = useCart();
  const [shared, setShared] = useState(null);

  useEffect(() => {
    const raw = new URLSearchParams(window.location.search).get('shared');
    setShared(raw === null ? null : readCart(raw));
  }, []);

  if (shared === null) return null;
  const items = getCartItems(shared);

  function dismiss() {
    const url = new URL(window.location.href);
    url.searchParams.delete('shared');
    try {
      window.history.replaceState(window.history.state, '', url);
    } catch {
      // The current browser may restrict history updates for file: URLs.
    }
    setShared(null);
  }

  return (
    <section className="shared-cart" aria-labelledby="shared-cart-title">
      <h2 id="shared-cart-title">Корзина по ссылке</h2>
      {items.length ? (
        <>
          <ul>
            {items.map(item => <li key={item.id}><a href={item.page}>{item.name}</a> × {item.quantity}</li>)}
          </ul>
          <p>Добавьте эти позиции к своим товарам.</p>
        </>
      ) : <p>По ссылке нет доступных товаров.</p>}
      <div className="shared-cart__actions">
        {items.length > 0 && <button type="button" className="button button--primary"
                                    onClick={() => { if (addItems(shared)) dismiss(); }}>Добавить в мою корзину</button>}
        <button type="button" className="button button--secondary" onClick={dismiss}>Закрыть</button>
      </div>
    </section>
  );
}

function ShareCart({ cart }) {
  const [link, setLink] = useState('');
  const input = useRef(null);
  const { announce } = useCart();

  useEffect(() => { setLink(''); }, [cart]);

  async function share() {
    if (!/^https?:$/.test(window.location.protocol)) {
      announce('Откройте сайт по веб-адресу, чтобы создать ссылку на корзину.');
      return;
    }
    const url = new URL('cart.html', window.location.href);
    url.searchParams.set('shared', JSON.stringify(cart));
    setLink(url.href);
    try {
      await navigator.clipboard.writeText(url.href);
      announce('Ссылка на корзину скопирована.', 'cart_link_copied');
    } catch {
      requestAnimationFrame(() => {
        input.current?.focus();
        input.current?.select();
      });
      announce('Скопируйте ссылку из поля.', 'cart_link_shown');
    }
  }

  return (
    <div className="cart-share">
      <button type="button" className="button button--secondary" data-storefront-action onClick={share}>
        Поделиться корзиной
      </button>
      {link && <input ref={input} type="url" aria-label="Ссылка на корзину" readOnly value={link}
                       onFocus={event => event.currentTarget.select()} />}
    </div>
  );
}

export function CartPage() {
  const { cart, changeQuantity, announce } = useCart();
  const items = getCartItems(cart);
  const quote = usePriceQuote(items);
  const quotedItems = new Map(quote?.items.map(item => [item.id, item]));
  const savings = quote?.savings ?? catalogSavings(items);
  const focusNext = useRef(false);
  const emptyLink = useRef(null);
  const removeButtons = useRef(new Map());
  const unitCount = items.reduce((total, item) => total + item.quantity, 0);

  useEffect(() => {
    if (focusNext.current === false) return;
    const target = removeButtons.current.get(focusNext.current) ?? emptyLink.current;
    target?.focus();
    focusNext.current = false;
  }, [cart]);

  function removeItem(item, index) {
    const next = changeQuantity(item.id, 0);
    if (!next) return;
    focusNext.current = (items[index + 1] ?? items[index - 1])?.id;
    announce('Товар удалён из корзины.');
  }

  function updateQuantity(item, quantity) {
    const next = changeQuantity(item.id, quantity);
    if (next) announce(`Итого: ${formatPrice(cartTotal(getCartItems(next)))}.`);
  }

  return (
    <>
      <Breadcrumbs current="Корзина" />
      <section className="section page-intro">
        <h1 className="section__title">Корзина</h1>
        <noscript><p>Включите JavaScript, чтобы пользоваться корзиной.</p></noscript>
        <SharedCart />
        <div className="cart-empty" data-cart-empty hidden={items.length > 0}>
          <h2>Корзина пуста</h2>
          <p>Выберите в каталоге то, что вам нужно, и добавьте товары в корзину.</p>
          <a className="button button--primary" href="catalog.html" ref={emptyLink}>Перейти в каталог</a>
        </div>
        <div className="cart-layout" data-cart-content hidden={!items.length}>
          <ul className="cart-items" data-cart-items>
            {items.map((item, index) => (
              <li className="cart-item" data-id={item.id} key={item.id}>
                <img src={`images/${item.photo}-320.avif`} alt="" width="320" height="240" loading="lazy" />
                <div className="cart-item__details">
                  <a className="cart-item__name" href={item.page}>{item.name}</a>
                  <p className="cart-item__unit-price">{formatPrice(quotedItems.get(item.id)?.price ?? item.price)} за шт.</p>
                </div>
                <label className="cart-item__quantity-field">
                  <span>Количество</span>
                  <select className="cart-item__quantity" aria-label={`Количество — ${item.name}`} value={item.quantity}
                          onChange={event => updateQuantity(item, Number(event.target.value))}>
                    {quantities.map(value => <option key={value} value={value}>{value}</option>)}
                  </select>
                </label>
                <strong className="cart-item__subtotal">{formatPrice(quotedItems.get(item.id)?.lineTotal ?? item.price * item.quantity)}</strong>
                <button className="cart-item__remove" type="button" aria-label={`Удалить — ${item.name}`}
                        ref={node => { if (node) removeButtons.current.set(item.id, node); else removeButtons.current.delete(item.id); }}
                        onClick={() => removeItem(item, index)}>Удалить</button>
              </li>
            ))}
          </ul>
          <section className="cart-summary">
            <h2>Ваш заказ</h2>
            <dl className="cart-summary__values">
              <div><dt>Количество</dt><dd data-cart-units>{unitCount} шт.</dd></div>
              <div><dt>Сумма товаров</dt><dd data-cart-total>{formatPrice(quote?.total ?? cartTotal(items))}</dd></div>
              {savings > 0 && <div><dt>Экономия</dt><dd data-cart-savings>{formatPrice(savings)}</dd></div>}
            </dl>
            <a className="button button--primary" href="order.html?source=cart">Перейти к оформлению</a>
            {items.length > 0 && <ShareCart cart={cart} />}
            <a className="cart-summary__catalog" href="catalog.html">Продолжить покупки</a>
          </section>
        </div>
      </section>
    </>
  );
}
