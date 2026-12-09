import { useEffect, useRef, useState } from 'react';
import { collections, filterProducts, productTypes, readCatalogFilters, specificationFacets, specOptionsForType } from './catalog.mjs';
import { products } from './products.mjs';
import { ProductCard } from './product-views.jsx';
import { Breadcrumbs } from './layout.jsx';
import { useCart } from './cart-context.jsx';
import { CatalogSearch, CatalogTools } from './discovery.jsx';

const defaultFilters = readCatalogFilters();

function FilterForm({ filters }) {
  const { cart } = useCart();
  const [expanded, setExpanded] = useState(null);
  const [localFile, setLocalFile] = useState(false);
  const [type, setType] = useState(filters.type);
  const [specs, setSpecs] = useState(filters.specs);
  const typeInput = useRef(null);

  function changeType(nextType) {
    setType(nextType);
    setSpecs(previous => Object.fromEntries(Object.entries(previous).map(([facet, selected]) => [
      facet, specOptionsForType(products, nextType, facet).some(([value]) => value === selected) ? selected : '',
    ])));
  }

  useEffect(() => {
    setLocalFile(window.location.protocol === 'file:');
    if (typeInput.current.value !== filters.type) changeType(typeInput.current.value);
  }, [filters.type]);

  return (
    <aside className="catalog-filters catalog-layout__filters">
      <button className="catalog-filters__title catalog-filters__title--wide" type="button"
              data-storefront-action
              aria-expanded={expanded ?? true} aria-controls="catalog-filter-form"
              onClick={() => setExpanded(!(expanded ?? true))}>Фильтры</button>
      <button className="catalog-filters__title catalog-filters__title--compact" type="button"
              data-storefront-action
              aria-expanded={expanded ?? false} aria-controls="catalog-filter-form"
              onClick={() => setExpanded(!(expanded ?? false))}>Фильтры</button>
      <form id="catalog-filter-form" className="catalog-filters__form" data-expanded={expanded ?? undefined}
            action="catalog.html" method="get">
        {localFile && Object.keys(cart).length > 0 && <input type="hidden" name="basket" value={JSON.stringify(cart)} />}
        <div className="catalog-filters__field">
          <label htmlFor="catalog-type">Категория</label>
          <select className="catalog-filters__input" id="catalog-type" name="type" defaultValue={filters.type}
                  ref={typeInput} onChange={event => changeType(event.currentTarget.value)}>
            <option value="">Все категории</option>
            {Object.entries(productTypes).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
        <details className="catalog-specs" open={Object.values(filters.specs).some(Boolean) || undefined}>
          <summary>Характеристики</summary>
          <div className="catalog-specs__fields">
            {Object.entries(specificationFacets).map(([facet, definition]) => {
              const selected = specs[facet];
              const options = specOptionsForType(products, type, facet);
              if (selected && !options.some(([value]) => value === selected)) {
                options.push([selected, definition.options[selected]]);
              }
              if (!options.length) return null;
              return (
                <div className="catalog-filters__field" key={facet}>
                  <label htmlFor={`catalog-${facet}`}>{definition.label}</label>
                  <select className="catalog-filters__input" id={`catalog-${facet}`} name={facet} value={selected}
                          onChange={event => {
                            const value = event.currentTarget.value;
                            setSpecs(previous => ({ ...previous, [facet]: value }));
                          }}>
                    <option value="">Любое значение</option>
                    {options.map(([value, [label]]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                </div>
              );
            })}
          </div>
        </details>
        <fieldset className="catalog-filters__group">
          <legend className="catalog-filters__legend">Подборки</legend>
          {Object.entries(collections).map(([value, label]) => (
            <label className="catalog-filters__check" key={value}>
              <input type="checkbox" name="category" value={value} defaultChecked={filters.categories.includes(value)} /> {label}
            </label>
          ))}
        </fieldset>
        <fieldset className="catalog-filters__group">
          <legend className="catalog-filters__legend">Цена, ₽</legend>
          <div className="catalog-filters__price">
            <div>
              <label htmlFor="price-from">От</label>
              <input className="catalog-filters__input" id="price-from" name="price-from" type="number" min="0"
                     placeholder="1990" defaultValue={filters.minimum} />
            </div>
            <div>
              <label htmlFor="price-to">До</label>
              <input className="catalog-filters__input" id="price-to" name="price-to" type="number" min="0"
                     placeholder="7490" defaultValue={filters.maximum} />
            </div>
          </div>
        </fieldset>
        <label className="catalog-filters__check">
          <input type="checkbox" name="in-stock" value="yes" defaultChecked={filters.inStock} /> Только в наличии
        </label>
        <div className="catalog-filters__field">
          <label htmlFor="catalog-sort">Сортировка</label>
          <select className="catalog-filters__input" id="catalog-sort" name="sort" defaultValue={filters.sort}>
            <option value="">По умолчанию</option>
            <option value="price-asc">Сначала дешевле</option>
            <option value="price-desc">Сначала дороже</option>
          </select>
        </div>
        <button className="button button--primary" type="submit">Применить</button>
        <a className="catalog-filters__reset" href="catalog.html">Сбросить фильтры</a>
      </form>
    </aside>
  );
}

export function CatalogPage({ onQuickOrder }) {
  const [query, setQuery] = useState(null);
  useEffect(() => { setQuery(window.location.search); }, []);
  const filters = query ? readCatalogFilters(query) : defaultFilters;
  const visible = filterProducts(products, filters);
  const hasFilters = filters.type || filters.search.trim() || filters.categories.length
    || filters.minimum || filters.maximum || filters.inStock || filters.sort || Object.values(filters.specs).some(Boolean);

  return (
    <>
      <Breadcrumbs current="Каталог" />
      <section className="section page-intro catalog-intro">
        <h1 className="section__title">Каталог</h1>
        <p>Аудио, умные часы и аксессуары для работы и зарядки.</p>
        <CatalogSearch initialQuery={filters.search} />
        <CatalogTools />
      </section>
      <div className="catalog-layout">
        <FilterForm key={query || 'default'} filters={filters} />
        <section className="catalog-layout__products" aria-labelledby="catalog-results">
          <div className="catalog-layout__toolbar">
            <h2 className="section__title" id="catalog-results">Товары</h2>
            <div className="catalog-layout__summary">
              <p className="catalog-layout__count">Найдено товаров: {visible.length}</p>
              <a className="catalog-layout__reset" href="catalog.html" hidden={!hasFilters}>Сбросить фильтры</a>
            </div>
          </div>
          <div className="catalog-layout__empty" hidden={visible.length > 0}>
            <p>По этим параметрам товаров нет. Измените запрос или уберите фильтры.</p>
            <a className="button button--secondary" href="catalog.html">Показать все товары</a>
          </div>
          <div className="products-grid">
            {visible.map((product, index) => (
              <ProductCard key={product.id} product={product} view="catalog" priority={index === 0} onQuickOrder={onQuickOrder} />
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
