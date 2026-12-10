import discounts from './discounts.generated.json';
import { productGuides } from './product-guides.mjs';
import { productQuestions } from './store-faq.jsx';
import { formatPrice, getProductStatus } from '../js/product.mjs';
import { productsById } from './products.mjs';
import { collections, productTypes } from './catalog.mjs';
import { useCart } from './cart-context.jsx';
import { ProductSelection } from './collections.jsx';
import { StockAlternatives } from './discovery.jsx';
import { Breadcrumbs } from './layout.jsx';

const imageSizes = {
  catalog: '(max-width: 640px) calc(100vw - 66px), (max-width: 950px) calc(50vw - 70px), (max-width: 1150px) calc(50vw - 218px), (max-width: 1312px) calc(33.33vw - 162px), 276px',
  related: '(max-width: 640px) calc(100vw - 66px), (max-width: 950px) calc(50vw - 70px), (max-width: 1312px) calc(33.33vw - 72px), 366px',
  detail: '(max-width: 640px) calc(100vw - 32px), (max-width: 950px) calc(51vw - 41px), (max-width: 1312px) calc(51vw - 49px), 620px',
  hero: '(max-width: 640px) calc(100vw - 32px), (max-width: 1312px) calc(52vw - 33px), 649px',
};

function categoryLabel(product) {
  return collections[product.collection] ?? productTypes[product.type];
}

function badgeFor(product) {
  if (!product.inStock) return { type: 'sold-out', variant: 'sold-out', label: 'Нет в наличии' };
  const discount = discounts[product.id]?.percent;
  if (discount) return { type: 'sale', variant: 'discount', label: `Скидка −${discount}%` };
  if (product.featured) return { type: 'hit', variant: 'featured', label: 'Хит' };
  if (product.collection === 'new') return { type: 'new', variant: 'new', label: 'Новинка' };
  return null;
}

export function ProductPhoto({ product, placement = 'related', priority = false }) {
  const base = `images/${product.photo}`;
  const hero = placement === 'hero';
  const className = hero ? 'hero__image' : placement === 'detail' ? 'product__img' : 'product-card__img';
  return (
    <img className={className}
         src={`${base}-640.avif`}
         srcSet={[320, 480, 640, 768, 960].map(width => `${base}-${width}.avif ${width}w`).join(', ')}
         sizes={imageSizes[placement]} alt={product.alt} width="640" height="480"
         loading={priority ? undefined : 'lazy'} decoding={priority ? undefined : 'async'}
         fetchPriority={priority ? 'high' : undefined} />
  );
}

function Price({ product, detail = false }) {
  const prefix = detail ? 'product__' : 'product-card__';
  const discounted = product.oldPrice > product.price;
  return (
    <p className={`${prefix}price${detail && discounted ? ' product__price--discount' : ''}`}>
      {detail ? <span data-current-price>{formatPrice(product.price)}</span> : formatPrice(product.price)}
      {discounted && <> <s className={`${prefix}old-price`}>{formatPrice(product.oldPrice)}</s></>}
    </p>
  );
}

function AddToCart({ product, card = false }) {
  const { addToCart } = useCart();
  const variant = card && !product.inStock ? 'button--secondary' : 'button--primary';
  return (
    <button type="button" className={`button ${variant}${card ? ' product-card__action' : ''}`}
            data-cart-add={product.inStock ? product.id : undefined}
            disabled={!product.inStock} onClick={() => addToCart(product.id)}>
      {product.inStock ? 'В корзину' : 'Нет в наличии'}
    </button>
  );
}

function QuickOrderLink({ product, onQuickOrder, className }) {
  function open(event) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (typeof HTMLDialogElement === 'undefined' || !HTMLDialogElement.prototype.showModal) return;
    event.preventDefault();
    onQuickOrder(product);
  }

  return (
    <a className={className} href={`order.html?product=${product.id}`} data-quick-order={product.id} onClick={open}>
      Заказать в 1 клик
    </a>
  );
}

export function ProductCard({ product, view = 'related', priority = false, onQuickOrder }) {
  const badge = badgeFor(product);
  const home = view === 'home';

  return (
    <article className={`product-card${badge ? ` product-card--${badge.variant}` : ''}`}
             data-type={product.type} data-category={product.collection || undefined}
             data-price={product.price} data-in-stock={product.inStock}>
      {badge && <span className={`product-card__badge product-card__badge--${badge.type}`}>{badge.label}</span>}
      <ProductPhoto product={product} placement={view === 'catalog' ? 'catalog' : 'related'} priority={priority} />
      <p className="product-card__category">{categoryLabel(product)}</p>
      <h3 className="product-card__title"><a className="product-card__link" href={product.page}>{product.name}</a></h3>
      <p className="product-card__description">{product.description}</p>
      <Price product={product} />
      <div className="product-card__actions">
        {!home && <a className="button button--secondary product-card__action" href={product.page}>Подробнее</a>}
        <AddToCart product={product} card />
        {product.inStock && onQuickOrder && (
          <QuickOrderLink product={product} onQuickOrder={onQuickOrder}
            className={home ? 'button button--secondary product-card__action' : 'button product-card__action product-card__action--quick'} />
        )}
      </div>
      <ProductSelection product={product} />
    </article>
  );
}

export function Faq({ entries = productQuestions, firstOpen = false }) {
  return (
    <div className="faq">
      {entries.map(([question, answer], index) => (
        <details key={question} className="faq__item" open={firstOpen && index === 0 ? true : undefined}>
          <summary className="faq__question">{question}</summary>
          <p className="faq__answer">{answer}</p>
        </details>
      ))}
    </div>
  );
}

export function ProductPage({ product, onQuickOrder }) {
  const badge = badgeFor(product);
  const status = getProductStatus(product);
  const guide = productGuides[product.id];
  const specs = [
    ['Категория', categoryLabel(product)],
    ['Артикул', product.sku],
    ['Цена', formatPrice(product.price)],
    ['Наличие', status],
    ...product.specs,
  ];

  return (
    <>
      <Breadcrumbs current={product.name} catalog />
      <article className="product" data-price={product.price} data-old-price={product.oldPrice} data-in-stock={product.inStock}>
        <div className="product__gallery">
          {badge && <span className={`product__badge product__badge--${badge.type}`}>{badge.label}</span>}
          <ProductPhoto product={product} placement="detail" priority />
          <p className="product__photo-note">Фото для иллюстрации</p>
        </div>
        <div className="product__info">
          <p className="product__category">{categoryLabel(product)}</p>
          <h1 className="product__title">{product.name}</h1>
          <p className="product__sku">Артикул: {product.sku}</p>
          <Price product={product} detail />
          <p className={`product__stock product__stock--${product.inStock ? 'available' : 'sold-out'}`}>{status}</p>
          <p className="product__description">{product.description}</p>
          <ul className="product__features">
            {product.features.map(feature => <li className="product__feature" key={feature}>{feature}</li>)}
          </ul>
          <div className="product__actions">
            <AddToCart product={product} />
            {product.inStock
              ? <QuickOrderLink product={product} onQuickOrder={onQuickOrder} className="button button--secondary" />
              : <a className="button button--secondary" href="catalog.html">Вернуться в каталог</a>}
          </div>
          <ProductSelection product={product} />
          <nav className="product__links" aria-label="Разделы страницы товара">
            <a href="#description">Описание</a>
            <a href="#specs">Характеристики</a>
            <a href="#faq">Вопросы и ответы</a>
          </nav>
        </div>
      </article>

      <StockAlternatives product={product} />
      <section className="section product-detail product-description" id="description" aria-labelledby="description-title">
        <h2 className="section__title" id="description-title">Описание</h2>
        <div className="product-description__intro">
          <p>{product.details}</p>
        </div>
        {guide && <div className="product-description__guide">
          <div><h3>В повседневном использовании</h3><p>{guide[0]}</p></div>
          <div><h3>Перед покупкой</h3><p>{guide[1]}</p></div>
        </div>}
      </section>
      <section className="section product-detail" id="specs">
        <h2 className="section__title">Характеристики</h2>
        <table className="product-table">
          <caption className="product-table__caption">Характеристики товара «{product.name}»</caption>
          <thead>
            <tr>
              <th className="product-table__head" scope="col">Параметр</th>
              <th className="product-table__head" scope="col">Значение</th>
            </tr>
          </thead>
          <tbody>
            {specs.map(([field, value]) => (
              <tr key={field}>
                <th className="product-table__cell product-table__cell--label" scope="row">{field}</th>
                <td className="product-table__cell">{value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <section className="section product-detail" id="faq">
        <h2 className="section__title">Часто задаваемые вопросы</h2>
        <Faq />
      </section>
      {product.inStock && (
        <section className="section">
          <h2 className="section__title">Похожие товары</h2>
          <div className="products-grid">
            {product.related.map(id => <ProductCard key={id} product={productsById[id]} />)}
          </div>
        </section>
      )}
    </>
  );
}
