import { useCallback, useEffect, useRef, useState } from 'react';
import { MAX_QUANTITY } from '../js/cart.mjs';
import { formatPrice } from '../js/product.mjs';
import { Breadcrumbs } from './layout.jsx';
import { ErrorNotice, FormField, useFormValidation, ValidationNotice } from './form-feedback.jsx';
import { productsById } from './products.mjs';

const authTimeoutMs = 10000;

export async function storefrontRequest(path, { method = 'GET', body, signal, timeoutMs } = {}) {
  const controller = new AbortController();
  const cancel = () => controller.abort();
  if (signal?.aborted) cancel();
  else signal?.addEventListener('abort', cancel, { once: true });
  const timeout = timeoutMs === undefined ? undefined : setTimeout(cancel, timeoutMs);

  let response;
  let data;
  try {
    response = await fetch(`api/${path}`, {
      method,
      credentials: 'same-origin',
      cache: 'no-store',
      headers: method === 'GET' ? { Accept: 'application/json' } : {
        Accept: 'application/json', 'Content-Type': 'application/json',
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
    if (response.ok && response.status === 204) return null;
    if (response.headers.get('content-type')?.includes('application/json')) {
      data = await response.json().catch(() => null);
    }
    controller.signal.throwIfAborted();
  } catch (error) {
    if (signal?.aborted) throw error;
    if (controller.signal.aborted) {
      throw new Error('Сервер не ответил вовремя. Попробуйте ещё раз.');
    }
    throw new Error('Не удалось связаться с сервером. Проверьте подключение и попробуйте ещё раз.');
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener('abort', cancel);
  }

  if (!response.ok || !data) {
    const error = new Error(data?.error || 'Сервер не смог обработать запрос. Попробуйте ещё раз.');
    error.status = response.status;
    throw error;
  }
  return data;
}

export function useStorefrontAvailability(enabled = true) {
  const [available, setAvailable] = useState(null);

  useEffect(() => {
    if (!enabled) return;
    if (window.location.protocol === 'file:') {
      setAvailable(false);
      return;
    }
    const controller = new AbortController();
    storefrontRequest('status', { signal: controller.signal, timeoutMs: 5000 })
      .then(data => { if (!controller.signal.aborted) setAvailable(data?.available === true); })
      .catch(() => { if (!controller.signal.aborted) setAvailable(false); });

    return () => controller.abort();
  }, [enabled]);

  return available;
}

export function useStorefrontSession(available) {
  const [session, setSession] = useState({ user: undefined, error: '' });
  const [attempt, setAttempt] = useState(0);
  const update = useCallback(user => setSession({ user, error: '' }), []);
  const retry = useCallback(() => {
    update(undefined);
    setAttempt(value => value + 1);
  }, [update]);

  useEffect(() => {
    if (!available) return;
    const controller = new AbortController();
    storefrontRequest('session', { signal: controller.signal, timeoutMs: authTimeoutMs })
      .then(({ user }) => { if (!controller.signal.aborted) setSession({ user, error: '' }); })
      .catch(error => {
        if (controller.signal.aborted) return;
        setSession(error.status === 401 ? { user: null, error: '' } : { user: undefined, error: error.message });
      });
    return () => controller.abort();
  }, [available, attempt]);

  useEffect(() => {
    function restore(event) {
      if (event.persisted && available) retry();
    }
    window.addEventListener('pageshow', restore);
    return () => window.removeEventListener('pageshow', restore);
  }, [available, retry]);

  return { ...session, update, retry };
}

export function checkoutHref({ cart = false, product, quantity } = {}) {
  const params = new URLSearchParams();
  if (cart) {
    params.set('source', 'cart');
  } else if (Object.hasOwn(productsById, product) && productsById[product].inStock) {
    params.set('product', product);
    if (Number.isInteger(quantity) && quantity >= 1 && quantity <= MAX_QUANTITY) {
      params.set('quantity', quantity);
    }
  }
  return params.size ? `order.html?${params}` : 'order.html';
}

function checkoutReturn(search) {
  const target = new URLSearchParams(search).get('returnTo');
  if (!target || (target !== 'order.html' && !target.startsWith('order.html?'))) return '';
  const params = new URLSearchParams(target.slice('order.html'.length));
  return checkoutHref({ cart: params.get('source') === 'cart', product: params.get('product'), quantity: Number(params.get('quantity')) });
}

export function orderStatus(status) {
  return status === 'submitted' ? 'Заявка получена' : 'Статус уточняется';
}

function AuthForm({ onSignIn }) {
  const [register, setRegister] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  function changeMode(next) {
    if (next === register) return;
    setRegister(next);
    resetValidation();
    setError('');
  }

  async function submit(fields) {
    if (pending) return;
    const body = { email: fields.get('email').trim(), password: fields.get('password') };
    if (register) body.name = fields.get('name').trim();
    setError('');
    setPending(true);
    try {
      const { user } = await storefrontRequest(register ? 'register' : 'login', {
        method: 'POST', body, timeoutMs: authTimeoutMs,
      });
      onSignIn(user);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setPending(false);
    }
  }

  const { errors, handlers, resetValidation, hasSubmitErrors } = useFormValidation(fields => {
    void submit(fields);
    return false;
  }, () => { if (error) setError(''); });

  return (
    <div className="account-panel account-auth">
      <div className="account-auth__options" role="group" aria-label="Действие с аккаунтом">
        <button className="account-auth__option" type="button" aria-pressed={!register}
                disabled={pending} onClick={() => changeMode(false)}>Вход</button>
        <button className="account-auth__option" type="button" aria-pressed={register}
                disabled={pending} onClick={() => changeMode(true)}>Регистрация</button>
      </div>
      <form method="post" noValidate aria-busy={pending || undefined} {...handlers}>
        <fieldset className="account-auth__fields" disabled={pending}>
          <legend>{register ? 'Создайте аккаунт' : 'Войдите в аккаунт'}</legend>
          {register && <FormField id="account-name" name="name" label="Имя" autoComplete="name"
                                  minLength={2} maxLength={100} required error={errors['account-name']} />}
          <FormField id="account-email" name="email" label="E-mail" type="email"
                     autoComplete="email" maxLength={254} required error={errors['account-email']}
                     hint={register ? 'Например, name@example.com.' : 'Адрес, который вы указали при регистрации.'} />
          <FormField key={String(register)} id="account-password" name="password" label="Пароль" type="password"
                     autoComplete={register ? 'new-password' : 'current-password'}
                     minLength={register ? 12 : undefined} maxLength={register ? 128 : undefined}
                     hint={register ? 'От 12 до 128 символов. Можно использовать несколько слов.' : undefined}
                     required error={errors['account-password']} />
          {hasSubmitErrors && <ValidationNotice />}
          {error && <ErrorNotice title={register ? 'Не удалось создать аккаунт' : 'Не удалось войти'} message={error} />}
          <button className="button button--primary" type="submit">
            {pending ? 'Подождите…' : register ? 'Зарегистрироваться' : 'Войти'}
          </button>
        </fieldset>
      </form>
    </div>
  );
}

const orderDate = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'long', timeStyle: 'short' });

function OrderHistory({ onSessionExpired }) {
  const [orders, setOrders] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    storefrontRequest('orders', { signal: controller.signal })
      .then(data => { if (!controller.signal.aborted) setOrders(data.orders); })
      .catch(failure => {
        if (controller.signal.aborted) return;
        if (failure.status === 401) onSessionExpired();
        else setError(failure.message);
      });
    return () => controller.abort();
  }, [attempt, onSessionExpired]);

  function retry() {
    setError('');
    setAttempt(value => value + 1);
  }

  return (
    <section className="account-panel account-history" aria-labelledby="account-history-heading">
      <h2 id="account-history-heading">История заказов</h2>
      {error ? <ErrorNotice title="Не удалось загрузить заказы" message={error}>
        <button className="button button--secondary" type="button" onClick={retry}>Повторить</button>
      </ErrorNotice> : orders === null ? <p role="status">Загружаем заказы…</p> : orders.length === 0 ? <div>
        <p>Заказов пока нет.</p>
        <a className="button button--primary" href="catalog.html">Перейти в каталог</a>
      </div> : <ul className="account-history__list">
        {orders.map(order => <li className="account-order" key={order.id}>
          <div className="account-order__heading">
            <div>
              <h3>Заказ №{order.id}</h3>
              <time dateTime={order.createdAt}>{orderDate.format(new Date(order.createdAt))}</time>
            </div>
            <span className="account-order__status">{orderStatus(order.status)}</span>
          </div>
          <ul className="account-order__items">
            {order.items.map(item => <li key={item.id}>
              <span>{item.name} × {item.quantity}</span>
              <span>{formatPrice(item.lineTotal ?? item.price * item.quantity)}</span>
            </li>)}
          </ul>
          {order.savings > 0 && <p>Экономия: {formatPrice(order.savings)}</p>}
          <p className="account-order__total"><span>Сумма заказа</span> <strong>{formatPrice(order.total)}</strong></p>
        </li>)}
      </ul>}
    </section>
  );
}

function AccountDashboard({ user, onSignOut, onSessionExpired }) {
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  async function signOut() {
    if (pending) return;
    setError('');
    setPending(true);
    try {
      await storefrontRequest('logout', { method: 'POST' });
      onSignOut();
    } catch (failure) {
      if (failure.status === 401) onSignOut();
      else setError(failure.message);
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="account-grid">
      <section className="account-panel account-profile" aria-labelledby="account-profile-heading">
        <h2 id="account-profile-heading">Профиль</h2>
        <dl>
          <dt>Имя</dt>
          <dd>{user.name}</dd>
          <dt>E-mail</dt>
          <dd>{user.email}</dd>
        </dl>
        {error && <ErrorNotice title="Не удалось выйти" message={error} />}
        <button className="button button--secondary" type="button" disabled={pending} onClick={signOut}>
          {pending ? 'Выходим…' : 'Выйти'}
        </button>
      </section>
      <OrderHistory onSessionExpired={onSessionExpired} />
    </div>
  );
}

export function AccountPage() {
  const available = useStorefrontAvailability();
  const { user, error, retry, update } = useStorefrontSession(available);
  const [returnTo, setReturnTo] = useState('');
  const [notice, setNotice] = useState('');
  const title = useRef(null);

  useEffect(() => { setReturnTo(checkoutReturn(window.location.search)); }, []);

  function signIn(customer) {
    setNotice('');
    update(customer);
    if (returnTo) window.location.assign(returnTo);
    else title.current.focus();
  }

  function signOut() {
    update(null);
    setNotice('Вы вышли из аккаунта.');
    title.current.focus();
  }

  const expireSession = useCallback(() => {
    update(null);
    setNotice('Сеанс завершён. Войдите снова.');
    title.current.focus();
  }, [update]);

  return (
    <>
      <Breadcrumbs current="Личный кабинет" />
      <section className="section page-intro account-page">
        <h1 className="section__title" ref={title} tabIndex={-1}>Личный кабинет</h1>
        {returnTo && <p><a href={returnTo}>Вернуться к оформлению</a></p>}
        <noscript><p>Включите JavaScript, чтобы войти в личный кабинет.</p></noscript>
        {notice && <p role="status">{notice}</p>}
        {available === false ? <div className="account-panel account-auth">
          <h2>Личный кабинет доступен на Go-сервере</h2>
          <p>Откройте сайт на Go-сервере, чтобы зарегистрироваться и просмотреть заказы. Здесь можно скачать черновик заявки.</p>
          <a className="button button--secondary" href={returnTo || 'order.html'}>Подготовить черновик</a>
        </div> : error ? <div className="account-panel account-auth">
          <ErrorNotice title="Не удалось открыть кабинет" message={error}>
            <button className="button button--secondary" type="button" onClick={retry}>Повторить</button>
          </ErrorNotice>
        </div> : available === null || user === undefined ? <p role="status">Проверяем подключение к магазину…</p>
          : user ? <AccountDashboard user={user} onSignOut={signOut} onSessionExpired={expireSession} />
            : <AuthForm onSignIn={signIn} />}
      </section>
    </>
  );
}
