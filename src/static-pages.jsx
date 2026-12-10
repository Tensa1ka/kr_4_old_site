import { address, email, openingHours, phone, phoneHref, telegramHref, whatsAppHref } from './store-info.mjs';
import { contactQuestions } from './store-faq.jsx';
import { Breadcrumbs } from './layout.jsx';
import { Faq, ProductCard, ProductPhoto } from './product-views.jsx';
import { productsById } from './products.mjs';
import { productTypes } from './catalog.mjs';

const categoryExamples = [
  ['audio', 'product-2'],
  ['wearables', 'product-3'],
  ['work', 'product-4'],
  ['power', 'product-9'],
];

export function HomePage({ onQuickOrder }) {
  const pulse = productsById['product-1'];
  return (
    <>
      <section className="hero">
        <div className="hero__content">
          <p className="hero__category">{pulse.name}</p>
          <h1 className="hero__title">Звук без лишнего шума</h1>
          <p className="hero__text">До 30 часов музыки. Активное шумоподавление для дороги, дома и офиса.</p>
          <div className="hero__actions">
            <a className="button hero__button" href={pulse.page}>Смотреть Pulse <span aria-hidden="true">→</span></a>
            <a className="hero__catalog-link" href="catalog.html">Перейти в каталог</a>
          </div>
        </div>
        <ProductPhoto product={pulse} placement="hero" priority />
      </section>
      <section className="section" id="advantages">
        <div className="section__heading"><h2 className="section__title">Категории</h2></div>
        <div className="category-grid">
          {categoryExamples.map(([type, id]) => (
            <a className="category-tile" href={`catalog.html?type=${type}`} key={type}>
              <img src={`images/${productsById[id].photo}-160.avif`} alt="" width="160" height="120" loading="lazy" />
              <span>{productTypes[type]}</span><span className="category-tile__arrow" aria-hidden="true">→</span>
            </a>
          ))}
        </div>
      </section>
      <section className="section" id="popular">
        <div className="section__heading">
          <h2 className="section__title">Популярные товары</h2>
          <a className="section__more-link" href="catalog.html">Все товары <span aria-hidden="true">→</span></a>
        </div>
        <div className="products-grid">
          {['product-1', 'product-2', 'product-3'].map(id => (
            <ProductCard key={id} product={productsById[id]} view="home" onQuickOrder={onQuickOrder} />
          ))}
        </div>
      </section>
    </>
  );
}

const coordinates = '37.586886,55.777783';

export function ContactsPage() {
  const widget = new URLSearchParams({ ll: coordinates, z: '17', pt: `${coordinates},pm2rdm` });

  return (
    <>
      <Breadcrumbs current="Контакты" />
      <section className="section page-intro">
        <h1 className="section__title">Контакты</h1>
        <div className="store-contact">
          <div className="store-contact__details">
            <h2>Адрес магазина</h2>
            <address>{address}</address>
            <dl className="store-contact__links">
              <div>
                <dt>Телефон</dt>
                <dd><a href={phoneHref}>{phone}</a></dd>
              </div>
              <div>
                <dt>Часы работы</dt>
                <dd>{openingHours}</dd>
              </div>
              <div>
                <dt>E-mail</dt>
                <dd><a href={`mailto:${email}`}>{email}</a></dd>
              </div>
              <div>
                <dt>Мессенджеры</dt>
                <dd><a href={whatsAppHref}>WhatsApp</a>{' · '}<a href={telegramHref}>Telegram</a></dd>
              </div>
            </dl>
          </div>
          <iframe className="store-contact__map" src={`https://yandex.ru/map-widget/v1/?${widget}`}
                  title={`Магазин Circuit Lane на Яндекс Картах. ${address}`} loading="eager" allowFullScreen />
        </div>
      </section>
      <section className="section product-detail" id="feedback">
        <h2 className="section__title">Вопросы о заказе, доставке и оплате</h2>
        <Faq entries={contactQuestions} firstOpen />
      </section>
    </>
  );
}
