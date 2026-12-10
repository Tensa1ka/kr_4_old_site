import { catalogSavings, usePriceQuote } from './price-quote.jsx';
import { useCallback, useEffect, useRef, useState } from 'react';
import { MAX_QUANTITY, cartTotal, getCartItems } from '../js/cart.mjs';
import { formatPrice } from '../js/product.mjs';
import { checkoutHref, orderStatus, storefrontRequest, useStorefrontAvailability, useStorefrontSession } from './account.jsx';
import { useCart } from './cart-context.jsx';
import { Breadcrumbs } from './layout.jsx';
import { products, productsById } from './products.mjs';
import { ErrorNotice, FieldError, FormField, phoneHint, RequiredMark, useFormValidation, ValidationNotice } from './form-feedback.jsx';

const quantities = Array.from({ length: MAX_QUANTITY }, (_, index) => index + 1);

function useOrderDownload() {
  const current = useRef(null);
  const [download, setDownload] = useState(null);

  const clear = useCallback(() => {
    if (current.current) URL.revokeObjectURL(current.current);
    current.current = null;
    setDownload(null);
  }, []);

  useEffect(() => () => {
    if (current.current) URL.revokeObjectURL(current.current);
  }, []);

  function create(fields, items) {
    if (current.current) URL.revokeObjectURL(current.current);
    const savings = catalogSavings(items);
    const lines = [
      'Circuit Lane — черновик заявки',
      '',
      ...items.map(item => `${item.name} × ${item.quantity} — ${formatPrice(item.price * item.quantity)}`),
      `Сумма товаров: ${formatPrice(cartTotal(items))}`,
      ...(savings > 0 ? [`Экономия: ${formatPrice(savings)}`] : []),
      '',
      `Имя: ${fields.get('name')}`,
      `Телефон: ${fields.get('phone')}`,
    ];
    for (const [key, label] of [['email', 'E-mail'], ['comment', 'Комментарий']]) {
      const value = fields.get(key);
      if (value) lines.push(`${label}: ${value}`);
    }
    current.current = URL.createObjectURL(new Blob([lines.join('\n') + '\n'], { type: 'text/plain;charset=utf-8' }));
    setDownload(current.current);
  }

  return { download, create, clear };
}

function DownloadLink({ href, linkRef }) {
  return (
    <a ref={linkRef} className="button button--primary" href={href}
       data-order-download download="circuit-lane-order.txt">Скачать заявку</a>
  );
}

function QuickQuantity({ quantity, setQuantity }) {
  return (
    <div className="order-form__field">
      <label className="order-form__label" htmlFor="quick-quantity">Количество</label>
      <select className="order-form__select order-form__input--short" id="quick-quantity" name="quantity"
              value={quantity} onChange={event => setQuantity(Number(event.target.value))}>
        {quantities.map(value => <option key={value} value={value}>{value}</option>)}
      </select>
    </div>
  );
}

export function QuickOrderDialog({ product, onClose }) {
  const dialog = useRef(null);
  const downloadLink = useRef(null);
  const available = useStorefrontAvailability();
  const [quantity, setQuantity] = useState(1);
  const line = { ...product, quantity };
  const quote = usePriceQuote([line], available);
  const total = quote?.total ?? product.price * quantity;
  const savings = quote?.savings ?? catalogSavings([line]);
  const draft = useOrderDownload();
  const { errors, handlers, hasSubmitErrors } = useFormValidation(fields => {
    draft.create(fields, [{ ...product, quantity }]);
  });

  useEffect(() => { dialog.current.showModal(); }, []);
  useEffect(() => {
    if (available !== null) dialog.current.querySelector(available ? '#quick-quantity' : '#order-name')?.focus();
  }, [available]);

  useEffect(() => {
    if (draft.download) downloadLink.current.focus();
  }, [draft.download]);

  function closeOnBackdrop(event) {
    if (event.target !== event.currentTarget) return;
    const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect();
    if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) {
      dialog.current.close();
    }
  }

  return (
    <dialog ref={dialog} className="order-dialog" id="order-dialog" aria-labelledby="order-dialog-title"
            onClose={onClose} onClick={closeOnBackdrop}>
      <button className="order-dialog__close" type="button" aria-label="Закрыть окно" data-close-dialog
              onClick={() => dialog.current.close()}>×</button>
      <h2 className="order-dialog__title" id="order-dialog-title">Заказать в 1 клик</h2>
      <p className="order-dialog__product" id="order-dialog-product">{product.name}</p>
      {available === null && <p role="status">Проверяем доступность оформления…</p>}
      {available === true && <div>
        <QuickQuantity quantity={quantity} setQuantity={setQuantity} />
        <p className="order-cart__total" data-quick-total aria-live="polite">Сумма товаров: {formatPrice(total)}</p>
        {savings > 0 && <p>Экономия: {formatPrice(savings)}</p>}
        <a className="button button--primary" href={checkoutHref({ product: product.id, quantity })}>
          Перейти к оформлению
        </a>
      </div>}
      {available === false && <p className="order-form__note">
        Заполните контакты, чтобы скачать черновик. Отправка заявки и регистрация доступны на Go-сервере.
      </p>}
      {available === false && <form className="order-form" id="order-form" method="dialog" noValidate hidden={!!draft.download} {...handlers}>
        <FormField id="order-name" name="name" label="Имя" type="text" minLength={2}
                    autoComplete="given-name" maxLength={100} required error={errors['order-name']} />
        <FormField id="order-phone" name="phone" label="Телефон" type="tel" inputMode="tel"
                    placeholder="+7 (900) 000-00-00" hint={phoneHint} autoComplete="tel"
                    required error={errors['order-phone']} />
        <FormField id="order-email" name="email" label="E-mail (необязательно)" type="email"
                    hint="Если укажете адрес, он появится в скачанном черновике." autoComplete="email" maxLength={254} error={errors['order-email']} />
        <QuickQuantity quantity={quantity} setQuantity={setQuantity} />
        <p className="order-cart__total" data-quick-total aria-live="polite">Сумма товаров: {formatPrice(total)}</p>
        {savings > 0 && <p>Экономия: {formatPrice(savings)}</p>}
        {hasSubmitErrors && <ValidationNotice />}
        <div className="order-form__actions">
          <button className="button button--primary" type="submit">Подготовить заявку</button>
        </div>
      </form>}

      {draft.download && <div className="order-dialog__success" id="order-dialog-success">
        <p className="order-dialog__success-title">Заявка готова</p>
        <p className="order-dialog__success-text">Скачайте копию. Данные остаются на вашем устройстве.</p>
        <DownloadLink href={draft.download} linkRef={downloadLink} />
        <button className="button button--secondary" type="button" data-close-dialog onClick={() => dialog.current.close()}>Готово</button>
      </div>}
    </dialog>
  );
}

function makeRequestId() {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function signInHref(options) {
  return `account.html?${new URLSearchParams({ returnTo: checkoutHref(options) })}`;
}

export function OrderPage() {
  const { cart } = useCart();
  const available = useStorefrontAvailability();
  const { user, error: sessionError, retry } = useStorefrontSession(available);
  const [search, setSearch] = useState(null);
  const [pending, setPending] = useState(false);
  const [orderError, setOrderError] = useState('');
  const [expiredLink, setExpiredLink] = useState('');
  const [submitted, setSubmitted] = useState(null);
  const [directProduct, setDirectProduct] = useState(null);
  const [directQuantity, setDirectQuantity] = useState(null);
  const lastRequest = useRef(null);
  const success = useRef(null);
  const draft = useOrderDownload();
  const params = new URLSearchParams(search || '');
  const cartMode = params.get('source') === 'cart';
  const product = params.get('product');
  const selectedProduct = Object.hasOwn(productsById, product) && productsById[product].inStock ? product : '';
  const requestedQuantity = Number(params.get('quantity'));
  const initialQuantity = selectedProduct && quantities.includes(requestedQuantity) ? requestedQuantity : 1;
  const accountLink = signInHref({ cart: cartMode, product: selectedProduct, quantity: initialQuantity });
  const items = getCartItems(cart);
  const previewProduct = directProduct ?? selectedProduct;
  const quantity = Number(directQuantity ?? initialQuantity);
  const directItems = previewProduct && quantities.includes(quantity) ? getCartItems({ [previewProduct]: quantity }) : [];
  const previewItems = cartMode ? items : directItems;
  const quote = usePriceQuote(user && !submitted ? previewItems : [], available);
  const previewTotal = quote?.total ?? cartTotal(previewItems);
  const orderSavings = quote?.savings ?? catalogSavings(previewItems);
  const checkingSession = available === null || (available && user === undefined && !sessionError);

  async function sendOrder(fields, orderItems) {
    if (pending) return;
    const payload = {
      items: orderItems.map(({ id, quantity }) => ({ id, quantity })),
      name: fields.get('name').trim(),
      phone: `+7${fields.get('phone').replace(/\D/g, '').slice(1)}`,
      address: fields.get('address').trim(),
      comment: fields.get('comment').trim(),
    };
    setPending(true);
    setOrderError('');
    setExpiredLink('');
    try {
      const key = JSON.stringify({ ...payload, items: [...payload.items].sort((first, second) => first.id.localeCompare(second.id)) });
      if (lastRequest.current?.key !== key) lastRequest.current = { key, id: makeRequestId() };
      const { order } = await storefrontRequest('orders', { method: 'POST', body: { ...payload, requestId: lastRequest.current.id } });
      lastRequest.current = null;
      setSubmitted(order);
    } catch (failure) {
      if (failure.status === 401) {
        setExpiredLink(signInHref({ cart: cartMode, product: orderItems[0].id, quantity: orderItems[0].quantity }));
        setOrderError('Войдите снова, чтобы отправить заявку.');
      } else {
        setOrderError(failure.message);
      }
    } finally {
      setPending(false);
    }
  }

  const { errors, handlers, hasSubmitErrors } = useFormValidation(fields => {
    const orderItems = cartMode ? items : getCartItems({ [fields.get('product')]: Number(fields.get('quantity')) });
    if (!orderItems.length) return false;
    if (user) {
      void sendOrder(fields, orderItems);
      return false;
    }
    draft.create(fields, orderItems);
  }, () => {
    draft.clear();
    if (!expiredLink) setOrderError('');
  });

  useEffect(() => { setSearch(window.location.search); }, []);
  useEffect(() => {
    if (cartMode) draft.clear();
  }, [cart, cartMode, draft.clear]);
  useEffect(() => {
    if (draft.download || submitted) success.current?.focus();
  }, [draft.download, submitted]);

  return (
    <>
      <Breadcrumbs current="Оформление заявки" cart={cartMode} />
      <section className="section order-page">
        <h1 className="section__title">Оформление заявки</h1>
        <noscript><p>Включите JavaScript, чтобы оформить заявку или скачать черновик.</p></noscript>
        {available === false && <p>Проверьте состав заказа и контакты, затем скачайте черновик. Отправка заявки и регистрация доступны на Go-сервере.</p>}
        {user && !submitted && <p>Проверьте состав заказа и укажите адрес доставки. Оплата на сайте недоступна.</p>}

        {sessionError && <ErrorNotice title="Не удалось открыть оформление" message={sessionError}>
          <button className="button button--secondary" type="button" onClick={retry}>Повторить</button>
        </ErrorNotice>}
        {(checkingSession || (available && user === null)) && <div className="checkout-panel" aria-busy={checkingSession || undefined}>
          <h2>Войдите, чтобы оформить заказ</h2>
          <p>В личном кабинете можно отправить заявку и просмотреть историю заказов.</p>
          <a className="button button--primary" href={accountLink}>Войти или зарегистрироваться</a>
        </div>}

        {user && submitted && <section className="success-message checkout-confirmation" ref={success} tabIndex={-1}
                               aria-labelledby="order-confirmation-heading">
          <h2 id="order-confirmation-heading">Заказ №{submitted.id}</h2>
          <p>{orderStatus(submitted.status)}. Сумма товаров — {formatPrice(submitted.total)}.</p>
          {submitted.savings > 0 && <p>Экономия: {formatPrice(submitted.savings)}</p>}
          <p>Оплата на сайте недоступна. {cartMode && 'Состав корзины сохранён.'}</p>
          <div className="checkout-confirmation__actions">
            <a className="button button--primary" href="account.html">К истории заказов</a>
            <a href={cartMode ? 'cart.html' : 'catalog.html'}>{cartMode ? 'Перейти в корзину' : 'Продолжить покупки'}</a>
          </div>
        </section>}

        {draft.download && <section className="success-message" id="success-message" ref={success} tabIndex={-1}
                 aria-labelledby="draft-heading">
          <h2 id="draft-heading">Заявка готова</h2>
          <p>Сохраните копию заявки. Товары останутся в корзине.</p>
          <DownloadLink href={draft.download} />
        </section>}
        {(available === false || user) && !submitted && <form className="order-form order-form--page" id="order-page-form"
                                                               method="dialog" noValidate aria-busy={pending || undefined} {...handlers}
                                                               onReset={event => {
                                                                 handlers.onReset(event);
                                                                 setDirectProduct(null);
                                                                 setDirectQuantity(null);
                                                               }}>
          <p className="order-form__note">Поля, отмеченные <span className="order-form__required">*</span>, обязательны для заполнения.</p>
          <fieldset className="order-form__fieldset" disabled={pending}>
            <legend className="order-form__legend">{user ? 'Контакты и доставка' : 'Контактные данные'}</legend>
            <FormField id="customer-name" name="name" label={user ? "Имя получателя" : "Имя"} type="text" minLength={2} maxLength={100}
                        autoComplete="name" defaultValue={user?.name} required mark error={errors['customer-name']} />
            {user ? <p className="checkout-account-email">E-mail аккаунта<br /><strong>{user.email}</strong></p>
              : <FormField id="customer-email" name="email" label="E-mail" type="email" hint="Например, name@example.com." maxLength={254}
                            autoComplete="email" required mark error={errors['customer-email']} />}
            <FormField id="customer-phone" name="phone" label="Телефон" type="tel" inputMode="tel" autoComplete="tel"
                        placeholder="+7 (900) 000-00-00" hint={phoneHint}
                        required mark error={errors['customer-phone']} />
            {user && <FormField id="customer-address" name="address" label="Адрес доставки" type="text" minLength={5}
                                 hint="Укажите город, улицу, номер дома и квартиру, если она есть." autoComplete="street-address" maxLength={300}
                                 required mark error={errors['customer-address']} />}
          </fieldset>

          <fieldset className="order-form__fieldset" disabled={pending}>
            <legend className="order-form__legend">Заказ</legend>
            <div className="order-cart" data-order-cart hidden={!cartMode}>
              <ul className="order-cart__items" data-order-items>
                {cartMode && (quote?.items ?? items).map(item => <li key={item.id}>{item.name} × {item.quantity} — {formatPrice(item.lineTotal ?? item.price * item.quantity)}</li>)}
              </ul>
              <p className="order-cart__total" data-order-total>{cartMode && items.length > 0
                ? `Сумма товаров: ${formatPrice(previewTotal)}` : ''}</p>
              {cartMode && orderSavings > 0 && <p>Экономия: {formatPrice(orderSavings)}</p>}
              <p data-order-empty hidden={items.length > 0}>Добавьте товары в корзину, чтобы оформить заявку.</p>
              <a href="cart.html">Вернуться в корзину</a>
            </div>
            <div data-direct-order hidden={cartMode}>
              <div className="order-form__field">
                <label className="order-form__label" htmlFor="order-product">Товар<RequiredMark /></label>
                <select className="order-form__select" id="order-product" name="product" aria-describedby="order-product-error"
                        aria-invalid={errors['order-product'] ? true : undefined} required disabled={cartMode}
                        value={directProduct ?? selectedProduct} onChange={event => setDirectProduct(event.target.value)}>
                  <option value="">Выберите товар</option>
                  {products.filter(item => item.inStock).map(item => (
                    <option value={item.id} key={item.id}>{item.name} – {formatPrice(item.price)}</option>
                  ))}
                </select>
                <FieldError id="order-product" error={errors['order-product']} />
              </div>
              <FormField id="order-quantity" name="quantity" label="Количество" type="number"
                          value={directQuantity ?? initialQuantity} onChange={event => setDirectQuantity(event.target.value)}
                          min={1} max={MAX_QUANTITY} hint={`От 1 до ${MAX_QUANTITY} единиц.`} disabled={cartMode} required
                          className="order-form__input order-form__input--short" error={errors['order-quantity']} />
              {!cartMode && directItems.length > 0 && <div aria-live="polite">
                <p className="order-cart__total" data-direct-total>Сумма товаров: {formatPrice(previewTotal)}</p>
                {orderSavings > 0 && <p>Экономия: {formatPrice(orderSavings)}</p>}
              </div>}
            </div>
            <FormField id="order-comment" name="comment" label="Комментарий (необязательно)" multiline rows={3}
                       className="order-form__textarea" maxLength={1000}
                       hint={user ? 'Например, удобное время для звонка. До 1000 символов.' : 'До 1000 символов. Комментарий появится в черновике.'}
                       error={errors['order-comment']} />
          </fieldset>

          <div className="order-form__field order-form__field--checkbox">
            <label className="order-form__label">
              <input className="order-form__checkbox" id="order-agreement" name="agreement" type="checkbox"
                     required disabled={pending} aria-describedby="order-agreement-error"
                     aria-invalid={errors['order-agreement'] ? true : undefined} />
              {' '}Я проверил данные заявки<RequiredMark />
            </label>
            <FieldError id="order-agreement" error={errors['order-agreement']} />
          </div>
          {hasSubmitErrors && <ValidationNotice />}
          {orderError && <ErrorNotice title={expiredLink ? 'Сеанс завершён' : 'Заявка не отправлена'} message={orderError}>
            {expiredLink && <a href={expiredLink}>Перейти ко входу</a>}
          </ErrorNotice>}
          <div className="order-form__actions">
            <button className="button button--secondary" type="reset" disabled={pending}>Очистить</button>
            <button className="button button--primary" type="submit" disabled={pending || !!expiredLink || (cartMode && !items.length)}>
              {pending ? 'Отправляем…' : user ? 'Отправить заявку' : 'Проверить заявку'}
            </button>
          </div>
        </form>}
      </section>
    </>
  );
}
