import { Fragment } from 'react';
import { useCart } from './cart-context.jsx';
import { logAction } from './action-log.mjs';
import { address, email, openingHours, phone, phoneHref, socialContacts } from './store-info.mjs';
import { Icon } from './icons.jsx';
import { ShopChat } from './shop-chat.jsx';
import { toggleTheme } from './theme.mjs';

const links = [
  ['index.html', 'Главная'],
  ['catalog.html', 'Каталог'],
  ['about.html', 'О нас'],
  ['contacts.html', 'Контакты'],
];

const headerActions = [
  ['favorites.html', 'Избранное', 'heart'],
  ['compare.html', 'Сравнение', 'compare'],
  ['account.html', 'Личный кабинет', 'account'],
];

const footerContacts = [
  { icon: 'pin', label: address, href: 'contacts.html' },
  { icon: 'phone', label: phone, href: phoneHref },
  { icon: 'clock', label: `Часы работы — ${openingHours}` },
  { icon: 'mail', label: email, href: `mailto:${email}` },
  ...socialContacts,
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
            </ul>
          </nav>
          <div className="site-header__actions">
            <button type="button" className="header-icon" data-storefront-action
                    title="Переключить тему" onClick={() => logAction(`theme_${toggleTheme()}`)}>
              <Icon name="moon" className="theme-icon--moon" />
              <Icon name="sun" className="theme-icon--sun" />
              <span className="theme-label theme-label--dark">Тёмная тема</span>
              <span className="theme-label theme-label--light">Светлая тема</span>
            </button>
            {headerActions.map(([href, label, icon]) => (
              <a key={href} className="header-icon" href={href} title={label} aria-label={label}
                 aria-current={page === href ? 'page' : undefined}>
                <Icon name={icon} />
              </a>
            ))}
            <a className="header-icon header-icon--cart" href="cart.html" title="Корзина"
               aria-label={count ? `Корзина, товаров: ${count}` : 'Корзина'}
               aria-current={page === 'cart.html' ? 'page' : undefined}>
              <Icon name="cart" />
              <span className="site-header__count" data-cart-count hidden={!count} aria-hidden="true">
                {count > 99 ? '99+' : count}
              </span>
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
          <a href="about.html">О нас</a>
        </nav>
        <section className="site-footer__nav site-footer__contacts" aria-labelledby="footer-contacts-title">
          <h2 id="footer-contacts-title">Контакты</h2>
          <ul>
            {footerContacts.map(({ icon, label, href }) => (
              <li key={icon}>
                <Icon name={icon} />
                {href ? <a href={href}>{label}</a> : <span>{label}</span>}
              </li>
            ))}
          </ul>
        </section>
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
      <ShopChat />
      <p className="storefront-status" role="status">{notice}</p>
    </>
  );
}
