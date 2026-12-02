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
          <p className="hero__text">Активное шумоподавление и до 30 часов работы. Для музыки в дороге, дома и в офисе.</p>
          <div className="hero__actions">
            <a className="button hero__button" href={pulse.page}>Смотреть Pulse <span aria-hidden="true">→</span></a>
            <a className="hero__catalog-link" href="catalog.html">Весь каталог</a>
          </div>
        </div>
        <ProductPhoto product={pulse} placement="hero" eager />
      </section>
      <section className="section" id="advantages">
        <div className="section__heading"><h2 className="section__title">Категории</h2></div>
        <div className="category-grid">
          {categoryExamples.map(([type, id]) => (
            <a className="category-tile" href={`catalog.html?type=${type}`} key={type}>
              <img src={`images/${productsById[id].photo}-320.webp`} alt="" width="320" height="240" loading="lazy" />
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
            <ProductCard key={id} product={productsById[id]} view="home" eager onQuickOrder={onQuickOrder} />
          ))}
        </div>
      </section>
    </>
  );
}

const address = 'Москва, Лесная улица, 5';
const coordinates = '37.586886,55.777783';
const phone = '+7 945 000-00-00';
const email = 'info@circuitlane.example';
const contactQuestions = [
  ['Как собрать заказ?', 'Добавьте доступные товары из каталога в корзину. Там можно изменить количество, удалить позиции и проверить сумму товаров.'],
  ['Что происходит после оформления?', 'После проверки формы можно скачать копию заявки с товарами и контактами. Данные остаются на вашем устройстве.'],
  ['Как уточнить доставку и оплатить?', 'Стоимость и сроки доставки пока не опубликованы. Онлайн-оплата пока недоступна.'],
];

export function ContactsPage() {
  const map = new URLSearchParams({ ll: coordinates, z: '17' });
  const widget = new URLSearchParams(map);
  widget.set('pt', `${coordinates},pm2rdm`);
  map.set('text', address);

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
                <dd><a href={`tel:${phone.replace(/[^+\d]/g, '')}`}>{phone}</a></dd>
              </div>
              <div>
                <dt>E-mail</dt>
                <dd><a href={`mailto:${email}`}>{email}</a></dd>
              </div>
            </dl>
            <a className="button button--secondary" href={`https://yandex.ru/maps/?${map}`}>Открыть в Яндекс Картах</a>
          </div>
          <iframe className="store-contact__map" src={`https://yandex.ru/map-widget/v1/?${widget}`}
                  title={`Яндекс Карта: ${address}`} loading="lazy" allowFullScreen />
        </div>
      </section>
      <section className="section product-detail" id="feedback">
        <h2 className="section__title">Заказ и оплата</h2>
        <Faq entries={contactQuestions} firstOpen />
      </section>
    </>
  );
}
