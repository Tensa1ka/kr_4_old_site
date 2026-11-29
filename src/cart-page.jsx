import { useEffect, useRef } from 'react';
import { MAX_QUANTITY, cartTotal, getCartItems } from '../js/cart.mjs';
import { formatPrice } from '../js/product.mjs';
import { useCart } from './cart-context.jsx';
import { Breadcrumbs } from './layout.jsx';

const quantities = Array.from({ length: MAX_QUANTITY }, (_, index) => index + 1);

export function CartPage() {
  const { cart, ready, changeQuantity, announce } = useCart();
  const items = getCartItems(cart);
  const focusNext = useRef(false);
  const emptyLink = useRef(null);
  const removeButtons = useRef(new Map());
  const unitCount = items.reduce((total, item) => total + item.quantity, 0);

  useEffect(() => {
    if (focusNext.current === false) return;
    const target = removeButtons.current.get(focusNext.current) ?? emptyLink.current;
    target.focus();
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
        <div className="cart-empty" data-cart-empty hidden={!ready || items.length > 0}>
          <h2>Корзина пуста</h2>
          <p>Выберите в каталоге то, что вам нужно, и добавьте товары в корзину.</p>
          <a className="button button--primary" href="catalog.html" ref={emptyLink}>Перейти в каталог</a>
        </div>
        <div className="cart-layout" data-cart-content hidden={!items.length}>
          <ul className="cart-items" data-cart-items>
            {items.map((item, index) => (
              <li className="cart-item" data-id={item.id} key={item.id}>
                <img src={`images/${item.photo}-320.webp`} alt="" width="320" height="240" />
                <div className="cart-item__details">
                  <a className="cart-item__name" href={item.page}>{item.name}</a>
                  <p className="cart-item__unit-price">{formatPrice(item.price)} за шт.</p>
                </div>
                <label className="cart-item__quantity-field">
                  <span>Количество</span>
                  <select className="cart-item__quantity" aria-label={`Количество — ${item.name}`} value={item.quantity}
                          onChange={event => updateQuantity(item, Number(event.target.value))}>
                    {quantities.map(value => <option key={value} value={value}>{value}</option>)}
                  </select>
                </label>
                <strong className="cart-item__subtotal">{formatPrice(item.price * item.quantity)}</strong>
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
              <div><dt>Сумма товаров</dt><dd data-cart-total>{formatPrice(cartTotal(items))}</dd></div>
            </dl>
            <a className="button button--primary" href="order.html?source=cart">Перейти к оформлению</a>
            <a className="cart-summary__catalog" href="catalog.html">Продолжить покупки</a>
          </section>
        </div>
      </section>
    </>
  );
}
