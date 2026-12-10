import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { formatPrice, getProductStatus } from '../js/product.mjs';
import { useCart } from './cart-context.jsx';
import { productTypes } from './catalog.mjs';
import { productsById } from './products.mjs';

export const COLLECTIONS_STORAGE_KEY = 'circuit-lane.collections.v1';
const COMPARE_LIMIT = 3;
const emptyCollections = { favorites: [], comparison: [] };
const CollectionsContext = createContext(null);

function productIds(value) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter(id => typeof id === 'string' && Object.hasOwn(productsById, id)))];
}

function groupComparison(ids) {
  const groups = Object.fromEntries(Object.keys(productTypes).map(type => [type, []]));
  for (const id of ids) {
    const group = groups[productsById[id].type];
    if (group.length < COMPARE_LIMIT) group.push(id);
  }
  return groups;
}

function readCollections() {
  let raw;
  try {
    raw = window.localStorage.getItem(COLLECTIONS_STORAGE_KEY);
  } catch {
    return null;
  }

  try {
    const saved = JSON.parse(raw);
    return {
      favorites: productIds(saved?.favorites),
      comparison: Object.values(groupComparison(productIds(saved?.comparison))).flat(),
    };
  } catch {
    return emptyCollections;
  }
}

export function CollectionsProvider({ children }) {
  const { announce } = useCart();
  const [selection, setSelection] = useState(emptyCollections);
  const latest = useRef(emptyCollections);
  const storageFailed = useRef(false);

  function apply(next) {
    latest.current = next;
    setSelection(next);
  }

  useEffect(() => {
    function refresh() {
      if (storageFailed.current) return;
      const saved = readCollections();
      if (saved) apply(saved);
    }

    function onStorage(event) {
      if (event.key === COLLECTIONS_STORAGE_KEY || event.key === null) refresh();
    }

    refresh();
    window.addEventListener('storage', onStorage);
    window.addEventListener('pageshow', refresh);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('pageshow', refresh);
    };
  }, []);

  function changeSelection(list, id, selected) {
    const current = (storageFailed.current ? null : readCollections()) ?? latest.current;
    const ids = current[list];
    const present = ids.includes(id);
    const shouldSelect = selected ?? !present;
    if (present === shouldSelect) {
      apply(current);
      return;
    }

    const category = productsById[id].type;
    if (shouldSelect && list === 'comparison' && groupComparison(ids)[category].length >= COMPARE_LIMIT) {
      apply(current);
      announce(`В категории «${productTypes[category]}» уже ${COMPARE_LIMIT} товара. Уберите один, чтобы добавить другой.`, 'comparison_limit');
      return;
    }

    const next = { ...current, [list]: shouldSelect ? [...ids, id] : ids.filter(item => item !== id) };
    const name = `«${productsById[id].name}»`;
    const message = list === 'favorites'
      ? `${name} ${shouldSelect ? 'добавлен в избранное' : 'убран из избранного'}.`
      : `${name} ${shouldSelect ? 'добавлен к сравнению' : 'убран из сравнения'}.`;

    try {
      window.localStorage.setItem(COLLECTIONS_STORAGE_KEY, JSON.stringify(next));
      storageFailed.current = false;
    } catch {
      storageFailed.current = true;
    }

    apply(next);
    announce(storageFailed.current ? `${message} Изменение сохранено только на этой странице.` : message,
      `${list}_${shouldSelect ? 'added' : 'removed'}`);
  }

  const comparisonGroups = groupComparison(selection.comparison);
  return <CollectionsContext.Provider value={{ ...selection, comparisonGroups, changeSelection }}>
    {children}
  </CollectionsContext.Provider>;
}

export function useCollections() {
  return useContext(CollectionsContext);
}

function FavoriteButton({ product }) {
  const { favorites, changeSelection } = useCollections();
  const pressed = favorites.includes(product.id);

  return (
    <button type="button" className="product-selection__button" data-storefront-action="favorite"
            aria-label={`В избранное — ${product.name}`} aria-pressed={pressed}
            onClick={() => changeSelection('favorites', product.id)}>
      <span className="product-selection__heart" aria-hidden="true">{pressed ? '♥' : '♡'}</span>
      В избранное
    </button>
  );
}

function CompareButton({ product }) {
  const { comparisonGroups, changeSelection } = useCollections();
  const selected = comparisonGroups[product.type];
  const pressed = selected.includes(product.id);
  const full = !pressed && selected.length >= COMPARE_LIMIT;
  const label = full ? 'Лимит сравнения' : 'Сравнить';

  return (
    <button type="button" className="product-selection__button" data-storefront-action="compare"
            aria-label={`${label} — ${product.name}`} aria-pressed={pressed} aria-disabled={full || undefined}
            onClick={() => changeSelection('comparison', product.id)}>
      <span className="product-selection__columns" aria-hidden="true" />
      {label}
    </button>
  );
}

export function ProductSelection({ product }) {
  return (
    <div className="product-selection">
      <FavoriteButton product={product} />
      <CompareButton product={product} />
    </div>
  );
}

function useRemoveFocus(ids) {
  const panel = useRef(null);
  const pendingFocus = useRef(null);

  useEffect(() => {
    if (!pendingFocus.current) return;
    const next = panel.current.querySelector(`[data-remove-product="${pendingFocus.current.id}"]`);
    (next ?? panel.current.querySelector('[data-collection-catalog]'))?.focus();
    pendingFocus.current = null;
  }, [ids]);

  function moveFocus(index) {
    pendingFocus.current = { id: ids[index + 1] ?? ids[index - 1] ?? '' };
  }

  return { panel, moveFocus };
}

function RemoveButton({ product, onClick }) {
  return (
    <button type="button" className="collection-remove" aria-label={`Убрать — ${product.name}`}
            data-storefront-action="remove-selection" data-remove-product={product.id} onClick={onClick}>
      Убрать
    </button>
  );
}

function CatalogLink({ children, primary = false, type = '' }) {
  return (
    <a className={`button button--${primary ? 'primary' : 'secondary'}`}
       href={type ? `catalog.html?type=${type}` : 'catalog.html'} data-collection-catalog>
      {children}
    </a>
  );
}

function CollectionEmpty({ title, children }) {
  return (
    <div className="collection-empty">
      <h2>{title}</h2>
      <p>{children}</p>
      <CatalogLink primary>Перейти в каталог</CatalogLink>
    </div>
  );
}

function CollectionPhoto({ product }) {
  return <img src={`images/${product.photo}-320.avif`} alt="" width="320" height="240" loading="lazy" decoding="async" />;
}

function CollectionPrice({ product }) {
  return (
    <>
      <strong>{formatPrice(product.price)}</strong>
      {product.oldPrice > product.price && <> <s className="collection-old-price">{formatPrice(product.oldPrice)}</s></>}
    </>
  );
}

function CollectionStock({ product }) {
  return (
    <span className={`collection-stock collection-stock--${product.inStock ? 'available' : 'sold-out'}`}>
      {getProductStatus(product)}
    </span>
  );
}

export function FavoritesPage({ children }) {
  const { favorites, changeSelection } = useCollections();
  const { addToCart } = useCart();
  const { panel, moveFocus } = useRemoveFocus(favorites);

  return (
    <>
      {children}
      <section className="section page-intro collection-page" ref={panel}>
        <h1 className="section__title">Избранное</h1>
        <noscript><p>Включите JavaScript, чтобы открыть избранное.</p></noscript>
        {favorites.length === 0 ? (
          <CollectionEmpty title="В избранном пока пусто">
            Нажмите «В избранное» на карточке товара, чтобы сохранить его здесь.
          </CollectionEmpty>
        ) : (
          <ul className="favorite-list">
            {favorites.map((id, index) => {
              const product = productsById[id];
              return (
                <li className="favorite-item" key={id}>
                  <CollectionPhoto product={product} />
                  <div className="favorite-item__details">
                    <h2><a href={product.page}>{product.name}</a></h2>
                    <p className="favorite-item__price"><CollectionPrice product={product} /></p>
                    <CollectionStock product={product} />
                  </div>
                  <div className="favorite-item__actions">
                    {product.inStock && (
                      <button type="button" className="button button--primary" data-cart-add={id}
                              aria-label={`В корзину — ${product.name}`} onClick={() => addToCart(id)}>
                        В корзину
                      </button>
                    )}
                    <CompareButton product={product} />
                    <RemoveButton product={product} onClick={() => {
                      moveFocus(index);
                      changeSelection('favorites', id, false);
                    }} />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}

function ComparisonGroup({ type, ids, onRemove }) {
  const products = ids.map(id => productsById[id]);
  const specsByProduct = products.map(product => new Map(product.specs));
  const specNames = [...new Set(specsByProduct.flatMap(specs => [...specs.keys()]))];

  return (
    <section className="comparison-group" aria-labelledby={`comparison-${type}`}>
      <div className="comparison-toolbar">
        <div>
          <h2 id={`comparison-${type}`}>{productTypes[type]}</h2>
          <p>{ids.length} из {COMPARE_LIMIT} товаров</p>
        </div>
        <CatalogLink type={type}>Товары категории</CatalogLink>
      </div>
      {ids.length > 1 && (
        <p className="comparison-hint" data-products={ids.length}>Прокрутите таблицу в сторону, чтобы увидеть все товары.</p>
      )}
      <div className="comparison-scroll" role="region" aria-label={`Таблица сравнения: ${productTypes[type]}`} tabIndex={0}>
        <table className="comparison-table" style={{ '--comparison-count': products.length }}>
          <thead>
            <tr>
              <th scope="col">Параметр</th>
              {products.map(product => (
                <th key={product.id} scope="col">
                  <a className="comparison-table__product" href={product.page}>
                    <CollectionPhoto product={product} />
                    {product.name}
                  </a>
                  <RemoveButton product={product} onClick={() => onRemove(product.id)} />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Цена</th>
              {products.map(product => <td key={product.id}><CollectionPrice product={product} /></td>)}
            </tr>
            <tr>
              <th scope="row">Наличие</th>
              {products.map(product => <td key={product.id}><CollectionStock product={product} /></td>)}
            </tr>
            <tr>
              <th scope="row">Артикул</th>
              {products.map(product => <td key={product.id}>{product.sku}</td>)}
            </tr>
            {specNames.map(spec => (
              <tr key={spec}>
                <th scope="row">{spec}</th>
                {products.map((product, index) => <td key={product.id}>{specsByProduct[index].get(spec) ?? '—'}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function ComparePage({ children }) {
  const { comparison, comparisonGroups, changeSelection } = useCollections();
  const { panel, moveFocus } = useRemoveFocus(comparison);

  function remove(id) {
    moveFocus(comparison.indexOf(id));
    changeSelection('comparison', id, false);
  }

  return (
    <>
      {children}
      <section className="section page-intro collection-page" ref={panel}>
        <h1 className="section__title">Сравнение товаров</h1>
        <noscript><p>Включите JavaScript, чтобы сравнивать товары.</p></noscript>
        {comparison.length === 0 ? (
          <CollectionEmpty title="Выберите товары для сравнения">
            Нажмите «Сравнить» на карточках товаров. В каждой категории можно сравнить до {COMPARE_LIMIT} моделей.
          </CollectionEmpty>
        ) : Object.entries(comparisonGroups).filter(([, ids]) => ids.length > 0)
          .map(([type, ids]) => <ComparisonGroup key={type} type={type} ids={ids} onRemove={remove} />)}
      </section>
    </>
  );
}
