import { useCallback, useEffect, useRef, useState } from 'react';
import { MAX_QUANTITY, cartTotal, getCartItems } from '../js/cart.mjs';
import { formatPrice } from '../js/product.mjs';
import { useCart } from './cart-context.jsx';
import { Breadcrumbs } from './layout.jsx';
import { products, productsById } from './products.mjs';

const quantities = Array.from({ length: MAX_QUANTITY }, (_, index) => index + 1);
const quickPhonePattern = String.raw`^(?:\+7|8)[ \(\)\d\-]{10,16}$`;
const fullPhonePattern = String.raw`^\+7 \(\d{3}\) \d{3}-\d{2}-\d{2}$`;

function errorFor(field) {
  const { validity } = field;
  if (field.id === 'order-phone' && field.value && !/^(?:7|8)\d{10}$/.test(field.value.replace(/\D/g, ''))) {
    return 'Введите номер из 11 цифр, начиная с +7 или 8.';
  }
  if (validity.valid) return '';
  if (validity.valueMissing) {
    if (field.type === 'checkbox') return 'Подтвердите, что проверили данные заявки.';
    if (field.tagName === 'SELECT') return 'Выберите вариант из списка.';
    return 'Заполните это поле.';
  }
  if (validity.typeMismatch && field.type === 'email') return 'Введите e-mail в формате name@example.com.';
  if (validity.patternMismatch && field.type === 'tel') return 'Введите телефон в формате +7 (900) 000-00-00.';
  if (validity.tooShort) return `Минимум ${field.minLength} символа.`;
  if (validity.rangeUnderflow || validity.rangeOverflow) return `Допустимое значение: от ${field.min} до ${field.max}.`;
  return field.validationMessage;
}

function useOrderValidation(onValid, onEdit) {
  const [errors, setErrors] = useState({});

  function update(field) {
    setErrors(previous => ({ ...previous, [field.id]: errorFor(field) }));
  }

  const handlers = {
    onBlur(event) {
      const field = event.target;
      if (field.willValidate && field.value !== '' && field.type !== 'checkbox') update(field);
    },
    onChange(event) {
      if (errors[event.target.id]) update(event.target);
      onEdit?.();
    },
    onReset() { setErrors({}); },
    onSubmit(event) {
      event.preventDefault();
      const form = event.currentTarget;
      const invalid = [...form.elements]
        .filter(field => field.willValidate && field.id)
        .map(field => ({ field, message: errorFor(field) }))
        .filter(({ message }) => message);
      setErrors(Object.fromEntries(invalid.map(({ field, message }) => [field.id, message])));
      if (invalid.length) {
        invalid[0].field.focus();
        return;
      }
      if (onValid(new FormData(form)) !== false) form.reset();
    },
  };

  return { errors, handlers };
}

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
    const lines = [
      'Circuit Lane — черновик заявки',
      '',
      ...items.map(item => `${item.name} × ${item.quantity} — ${formatPrice(item.price * item.quantity)}`),
      `Сумма товаров: ${formatPrice(cartTotal(items))}`,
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

function FieldError({ id, error, reserved }) {
  return (
    <p className={`order-form__error${reserved ? ' order-form__error--reserved' : ''}`}
       id={`${id}-error`} aria-live="polite">{error}</p>
  );
}

function RequiredMark() {
  return <> <span className="order-form__required" aria-hidden="true">*</span></>;
}

function InputField({ id, label, error, hint, reserved, mark, className = 'order-form__input', ...props }) {
  const describedBy = hint ? `${id}-hint ${id}-error` : `${id}-error`;
  return (
    <div className="order-form__field">
      <label className="order-form__label" htmlFor={id}>{label}{mark && <RequiredMark />}</label>
      <input className={className} id={id} {...props} aria-describedby={describedBy} aria-invalid={error ? true : undefined} />
      {hint && <small className="order-form__hint" id={`${id}-hint`}>{hint}</small>}
      <FieldError id={id} error={error} reserved={reserved} />
    </div>
  );
}

function DownloadLink({ href, linkRef }) {
  return (
    <a ref={linkRef} className="button button--primary" href={href || undefined}
       data-order-download download="circuit-lane-order.txt">Скачать заявку</a>
  );
}

export function QuickOrderDialog({ product, onClose }) {
  const dialog = useRef(null);
  const downloadLink = useRef(null);
  const [quantity, setQuantity] = useState(1);
  const draft = useOrderDownload();
  const { errors, handlers } = useOrderValidation(fields => {
    draft.create(fields, [{ ...product, quantity }]);
  });

  useEffect(() => {
    dialog.current.showModal();
    dialog.current.querySelector('#order-name').focus();
  }, []);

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
      <p className="order-form__note">Заполните контакты, чтобы сохранить заявку. Оплата на сайте пока недоступна.</p>

      <form className="order-form" id="order-form" method="dialog" noValidate hidden={!!draft.download} {...handlers}>
        <InputField id="order-name" name="name" label="Имя" type="text" minLength={2}
                    autoComplete="given-name" required error={errors['order-name']} />
        <InputField id="order-phone" name="phone" label="Телефон" type="tel" inputMode="tel"
                    placeholder="+7 (900) 000-00-00" hint="Например, +7 (900) 000-00-00" autoComplete="tel"
                    pattern={quickPhonePattern} required error={errors['order-phone']} />
        <InputField id="order-email" name="email" label="E-mail (необязательно)" type="email"
                    placeholder="name@example.com" autoComplete="email" reserved error={errors['order-email']} />
        <div className="order-form__field">
          <label className="order-form__label" htmlFor="quick-quantity">Количество</label>
          <select className="order-form__select order-form__input--short" id="quick-quantity" name="quantity"
                  value={quantity} onChange={event => setQuantity(Number(event.target.value))}>
            {quantities.map(value => <option key={value} value={value}>{value}</option>)}
          </select>
        </div>
        <p className="order-cart__total" data-quick-total aria-live="polite">Сумма товаров: {formatPrice(product.price * quantity)}</p>
        <div className="order-form__actions">
          <button className="button button--primary" type="submit">Подготовить заявку</button>
        </div>
      </form>

      <div className="order-dialog__success" id="order-dialog-success" hidden={!draft.download}>
        <p className="order-dialog__success-title">Заявка готова</p>
        <p className="order-dialog__success-text">Скачайте копию. Данные остаются на вашем устройстве.</p>
        <DownloadLink href={draft.download} linkRef={downloadLink} />
        <button className="button button--secondary" type="button" data-close-dialog onClick={() => dialog.current.close()}>Готово</button>
      </div>
    </dialog>
  );
}

export function OrderPage() {
  const { cart, ready } = useCart();
  const [search, setSearch] = useState(null);
  const success = useRef(null);
  const draft = useOrderDownload();
  const params = new URLSearchParams(search || '');
  const cartMode = params.get('source') === 'cart';
  const product = params.get('product');
  const selectedProduct = Object.hasOwn(productsById, product) && productsById[product].inStock ? product : '';
  const items = getCartItems(cart);
  const { errors, handlers } = useOrderValidation(fields => {
    const orderItems = cartMode ? items : getCartItems({ [fields.get('product')]: Number(fields.get('quantity')) });
    if (!orderItems.length) return false;
    draft.create(fields, orderItems);
  }, draft.clear);

  useEffect(() => { setSearch(window.location.search); }, []);
  useEffect(() => {
    if (cartMode) draft.clear();
  }, [cart, cartMode, draft.clear]);
  useEffect(() => {
    if (draft.download) success.current.focus();
  }, [draft.download]);

  return (
    <>
      <Breadcrumbs current="Оформление заявки" cart={cartMode} />
      <section className="section order-page">
        <h1 className="section__title">Оформление заявки</h1>
        <p>Проверьте состав заказа и контактные данные. Онлайн-отправка и оплата пока недоступны.</p>

        <section className="success-message" id="success-message" ref={success} tabIndex={-1}
                 aria-labelledby="draft-heading" hidden={!draft.download}>
          <h2 id="draft-heading">Заявка готова</h2>
          <p>Сохраните копию заявки. Товары останутся в корзине.</p>
          <DownloadLink href={draft.download} />
        </section>
        <noscript><p>Включите JavaScript, чтобы проверить данные и сохранить заявку.</p></noscript>

        <form className="order-form order-form--page" id="order-page-form" method="post"
              noValidate hidden={!ready || search === null} {...handlers}>
          <p className="order-form__note">Поля, отмеченные <span className="order-form__required">*</span>, обязательны для заполнения.</p>
          <fieldset className="order-form__fieldset">
            <legend className="order-form__legend">Контактные данные</legend>
            <InputField id="customer-name" name="name" label="Имя" type="text" minLength={2} placeholder="Введите ваше имя"
                        autoComplete="given-name" required mark error={errors['customer-name']} />
            <InputField id="customer-email" name="email" label="E-mail" type="email" placeholder="name@example.com"
                        autoComplete="email" required mark error={errors['customer-email']} />
            <InputField id="customer-phone" name="phone" label="Телефон" type="tel" inputMode="tel" autoComplete="tel"
                        placeholder="+7 (900) 000-00-00" hint="Формат: +7 (900) 000-00-00" pattern={fullPhonePattern}
                        required mark error={errors['customer-phone']} />
          </fieldset>

          <fieldset className="order-form__fieldset">
            <legend className="order-form__legend">Заказ</legend>
            <div className="order-cart" data-order-cart hidden={!cartMode}>
              <ul className="order-cart__items" data-order-items>
                {cartMode && items.map(item => <li key={item.id}>{item.name} × {item.quantity} — {formatPrice(item.price * item.quantity)}</li>)}
              </ul>
              <p className="order-cart__total" data-order-total>{cartMode && items.length > 0
                ? `Сумма товаров: ${formatPrice(cartTotal(items))}` : ''}</p>
              <p data-order-empty hidden={items.length > 0}>Добавьте товары в корзину, чтобы оформить заявку.</p>
              <a href="cart.html">Вернуться в корзину</a>
            </div>
            <div data-direct-order hidden={cartMode}>
              <div className="order-form__field">
                <label className="order-form__label" htmlFor="order-product">Товар<RequiredMark /></label>
                <select className="order-form__select" id="order-product" name="product" aria-describedby="order-product-error"
                        aria-invalid={errors['order-product'] ? true : undefined} required disabled={cartMode}
                        key={selectedProduct} defaultValue={selectedProduct}>
                  <option value="">Выберите товар</option>
                  {products.filter(item => item.inStock).map(item => (
                    <option value={item.id} key={item.id}>{item.name} – {formatPrice(item.price)}</option>
                  ))}
                </select>
                <FieldError id="order-product" error={errors['order-product']} />
              </div>
              <InputField id="order-quantity" name="quantity" label="Количество" type="number" defaultValue={1}
                          min={1} max={MAX_QUANTITY} disabled={cartMode} required reserved
                          className="order-form__input order-form__input--short" error={errors['order-quantity']} />
            </div>
            <div className="order-form__field">
              <label className="order-form__label" htmlFor="order-comment">Комментарий</label>
              <textarea className="order-form__textarea" id="order-comment" name="comment" rows={4}
                        placeholder="Укажите дополнительную информацию" />
            </div>
          </fieldset>

          <div className="order-form__field order-form__field--checkbox">
            <label className="order-form__label">
              <input className="order-form__checkbox" id="order-agreement" name="agreement" type="checkbox"
                     required aria-describedby="order-agreement-error" aria-invalid={errors['order-agreement'] ? true : undefined} />
              {' '}Я проверил данные заявки<RequiredMark />
            </label>
            <FieldError id="order-agreement" error={errors['order-agreement']} />
          </div>
          <div className="order-form__actions">
            <button className="button button--secondary" type="reset">Очистить</button>
            <button className="button button--primary" type="submit" disabled={cartMode && !items.length}>Проверить заявку</button>
          </div>
        </form>
      </section>
    </>
  );
}
