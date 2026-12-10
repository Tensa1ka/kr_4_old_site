import { Fragment } from 'react';
import { useCart } from './cart-context.jsx';
import { logAction } from './action-log.mjs';
import { address, email, openingHours, phone, phoneHref, telegramHref, whatsAppHref } from './store-info.mjs';
import { toggleTheme } from './theme.mjs';

const links = [
  ['index.html', 'Главная'],
  ['catalog.html', 'Каталог'],
  ['favorites.html', 'Избранное'],
  ['compare.html', 'Сравнение'],
  ['contacts.html', 'Контакты'],
];

function Header({ page }) {
  const { cart } = useCart();
  const count = Object.values(cart).reduce((total, value) => total + value, 0);

  return (
    <>
      <a className="skip-link" href="#main-content">К основному содержанию</a>
      <header className="site-header">
        <div className="site-header__inner">
          <a className="site-header__logo" href="index.html">Circuit<span className="site-header__logo-accent"> Lane</span></a>
          <nav className="site-nav" aria-label="Основная навигация">
            <ul className="site-nav__list">
              {links.map(([href, label]) => {
                const active = page === href || (href === 'catalog.html' && page.startsWith('product'));
                return (
                  <li key={href}>
                    <a className={active ? 'site-nav__link site-nav__link--active' : 'site-nav__link'}
                       aria-current={page === href ? 'page' : undefined} href={href}>{label}</a>
                  </li>
                );
              })}
              <li>
                <button type="button" className="site-nav__link theme-toggle" data-storefront-action
                        onClick={() => logAction(`theme_${toggleTheme()}`)}>
                  <span className="theme-toggle__icon" aria-hidden="true" />
                  <span className="theme-toggle__to-dark">Тёмная тема</span>
                  <span className="theme-toggle__to-light">Светлая тема</span>
                </button>
              </li>
            </ul>
          </nav>
          <div className="site-header__actions">
            <a className="site-header__account" href="account.html"
               aria-current={page === 'account.html' ? 'page' : undefined}>Кабинет</a>
            <a className="site-header__cart" href="cart.html" aria-current={page === 'cart.html' ? 'page' : undefined}>
              Корзина <span className="site-header__count" data-cart-count hidden={!count}>{count}</span>
            </a>
          </div>
        </div>
      </header>
    </>
  );
}

function Footer({ home }) {
  return (
    <footer className="site-footer" id={home ? 'contacts' : undefined}>
      <div className="site-footer__inner">
        <div className="site-footer__brand">
          <a className="site-footer__logo" href="index.html">Circuit<span> Lane</span></a>
          <p className="site-footer__text">Аудио, техника для работы и аксессуары для зарядки.</p>
        </div>
        <nav className="site-footer__nav" aria-label="Выбор товаров">
          <h2>Выбор товаров</h2>
          <a href="catalog.html">Весь каталог</a>
          <a href="catalog.html?in-stock=yes">В наличии</a>
          <a href="favorites.html">Избранное</a>
          <a href="compare.html">Сравнение</a>
        </nav>
        <nav className="site-footer__nav" aria-label="Помощь с заказом">
          <h2>Покупателям</h2>
          <a href="cart.html">Корзина</a>
          <a href="account.html">Личный кабинет</a>
          <a href="contacts.html#feedback">Заказ и оплата</a>
        </nav>
        <div className="site-footer__nav">
          <h2>Контакты</h2>
          <a href="contacts.html">{address}</a>
          <a href={phoneHref}>{phone}</a>
          <span>Часы работы — {openingHours}</span>
          <a href={`mailto:${email}`}>{email}</a>
          <a href={whatsAppHref}>WhatsApp</a>
          <a href={telegramHref}>Telegram</a>
        </div>
        <p className="site-footer__copyright">© 2026 Circuit Lane. Все права защищены.</p>
      </div>
    </footer>
  );
}

export function Breadcrumbs({ current, catalog = false, cart = false }) {
  const parents = [['index.html', 'Главная']];
  if (catalog) parents.push(['catalog.html', 'Каталог']);
  if (cart) parents.push(['cart.html', 'Корзина']);

  return (
    <nav className="breadcrumbs" aria-label="Хлебные крошки">
      {parents.map(([link, label]) => (
        <Fragment key={link}>
          <a className="breadcrumbs__link" href={link}>{label}</a>
          <span className="breadcrumbs__separator" aria-hidden="true">/</span>
        </Fragment>
      ))}
      <span className="breadcrumbs__current">{current}</span>
    </nav>
  );
}

export function Layout({ page, children }) {
  const { notice } = useCart();
  return (
    <>
      <Header page={page} />
      <main className="site-main" id="main-content" tabIndex={-1}>{children}</main>
      <Footer home={page === 'index.html'} />
      <a className="to-top" href="#top">Наверх</a>
      <p className="storefront-status" role="status">{notice}</p>
    </>
  );
}
