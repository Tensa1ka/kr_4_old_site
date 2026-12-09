import { useEffect, useRef, useState } from 'react';
import { formatPrice } from '../js/product.mjs';
import { getFileCartUrl } from '../js/cart.mjs';
import { useCart } from './cart-context.jsx';
import { productTypes, searchSuggestions } from './catalog.mjs';
import { products, productsById } from './products.mjs';
import { bundleSlots, bundleTemplates, deviceBudgets, deviceNeeds, findStockAlternatives, recommendDevices, summarizeBundle } from './discovery.mjs';

export function CatalogSearch({ initialQuery }) {
  const { cart } = useCart();
  const input = useRef(null);
  const mounted = useRef(false);
  const edited = useRef(false);
  const [query, setQuery] = useState(initialQuery);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [active, setActive] = useState(-1);
  const suggestions = searchSuggestions(products, query);
  const expanded = showSuggestions && suggestions.length > 0;

  useEffect(() => {
    const field = input.current;
    if (!mounted.current) {
      mounted.current = true;
      edited.current = field.value !== initialQuery;
    }
    // Load the URL query without interrupting typing that preceded hydration.
    if (!edited.current) field.value = initialQuery;
    setQuery(field.value);
    if (document.activeElement === field) setShowSuggestions(true);
  }, [initialQuery]);

  function closeSuggestions() {
    setShowSuggestions(false);
    setActive(-1);
  }

  function openProduct(product) {
    const fileUrl = getFileCartUrl(window.location.href, product.page, cart);
    window.location.assign(fileUrl?.href ?? product.page);
  }

  function handleKeys(event) {
    if (event.nativeEvent.isComposing) return;
    if (event.key === 'Escape' && showSuggestions && query) {
      event.preventDefault();
      closeSuggestions();
    } else if (event.key === 'Enter' && expanded && active >= 0) {
      event.preventDefault();
      openProduct(suggestions[active]);
    } else if (['ArrowDown', 'ArrowUp'].includes(event.key) && suggestions.length) {
      event.preventDefault();
      const last = suggestions.length - 1;
      const next = event.key === 'ArrowDown'
        ? active === last ? 0 : active + 1
        : active <= 0 ? last : active - 1;
      setShowSuggestions(true);
      setActive(next);
      document.getElementById(`catalog-suggestion-${next}`)?.scrollIntoView({ block: 'nearest' });
    }
  }

  return (
    <div className="catalog-search" role="search" aria-label="Каталог товаров">
      <div className="catalog-search__field">
        <label className="catalog-search__label" htmlFor="catalog-search">Поиск по каталогу</label>
        <input className="catalog-filters__input catalog-search__input" id="catalog-search" name="q" type="search"
               form="catalog-filter-form" placeholder="Название, модель или артикул" defaultValue={initialQuery}
               autoComplete="off" role="combobox" aria-autocomplete="list" aria-expanded={expanded}
               aria-controls={expanded ? 'catalog-suggestions' : undefined}
               aria-activedescendant={expanded && active >= 0 ? `catalog-suggestion-${active}` : undefined}
               ref={input} onKeyDown={handleKeys} onBlur={closeSuggestions}
               onFocus={event => {
                 setQuery(event.currentTarget.value);
                 setShowSuggestions(true);
               }} onChange={event => {
                 edited.current = true;
                 setQuery(event.currentTarget.value);
                 setActive(-1);
                 setShowSuggestions(true);
               }} />
        {expanded && (
          <ul className="catalog-search__suggestions" id="catalog-suggestions" role="listbox" aria-label="Подсказки поиска">
            {suggestions.map((product, index) => (
              <li key={product.id} id={`catalog-suggestion-${index}`} role="option" aria-selected={active === index}
                  className="catalog-search__suggestion" onMouseDown={event => event.preventDefault()}
                  onClick={() => openProduct(product)}>
                <span className="catalog-search__name">{product.name}</span>
                <span className="catalog-search__meta">{product.sku} · {product.inStock ? formatPrice(product.price) : 'Нет в наличии'}</span>
              </li>
            ))}
          </ul>
        )}
        {showSuggestions && query.trim().length >= 2 && !suggestions.length && (
          <p className="catalog-search__suggestions catalog-search__empty" role="status">Подсказок нет</p>
        )}
      </div>
      <button className="button button--primary catalog-search__submit" type="submit" form="catalog-filter-form">Найти</button>
    </div>
  );
}

function DiscoveryProduct({ product }) {
  const { addToCart } = useCart();

  return (
    <li className="discovery-product">
      <img src={`images/${product.photo}-320.avif`} alt="" width="96" height="72" loading="lazy" decoding="async" />
      <div className="discovery-product__details">
        <a className="discovery-product__name" href={product.page}>{product.name}</a>
        <p>{product.description}</p>
        <div className="discovery-product__actions">
          <strong>{formatPrice(product.price)}</strong>
          <button className="button button--secondary" type="button" data-cart-add={product.id}
                  aria-label={`Добавить ${product.name} в корзину`} onClick={() => addToCart(product.id)}>В корзину</button>
        </div>
      </div>
    </li>
  );
}

function CatalogTool({ id, title, description, children }) {
  return (
    <details className="catalog-tool" id={id}>
      <summary className="catalog-tool__summary">
        <span className="catalog-tool__title">{title}</span>
        <span className="catalog-tool__description">{description}</span>
      </summary>
      <div className="catalog-tool__content">{children}</div>
    </details>
  );
}

function formatBudget(value) {
  return Number.isFinite(value) ? `До ${formatPrice(value)}` : 'Без ограничений';
}

function GuidedSelector() {
  const [goal, setGoal] = useState('');
  const [budget, setBudget] = useState(null);
  const heading = useRef(null);
  const pendingFocus = useRef(false);
  const recommendations = budget === null ? [] : recommendDevices(goal, budget, productsById);

  useEffect(() => {
    if (pendingFocus.current) {
      heading.current.focus();
      pendingFocus.current = false;
    }
  }, [goal, budget]);

  function updateSelection(need, amount) {
    pendingFocus.current = true;
    setGoal(need);
    setBudget(amount);
  }

  return (
    <CatalogTool id="catalog-device-selector" title="Подобрать устройство" description="Для вашей задачи и бюджета">
      <h2 className="catalog-tool__question" ref={heading} tabIndex={-1}>
        {!goal ? 'Для чего вам устройство?' : budget === null ? 'Какой у вас бюджет?' : 'Что вам подойдёт'}
      </h2>
      {!goal && (
        <div className="catalog-tool__choices">
          {Object.entries(deviceNeeds).map(([value, { label }]) => (
            <button key={value} className="button button--secondary" type="button" data-storefront-action
                    onClick={() => updateSelection(value, null)}>{label}</button>
          ))}
        </div>
      )}
      {goal && budget === null && (
        <>
          <div className="catalog-tool__choices">
            {deviceBudgets.map(value => (
              <button key={value} className="button button--secondary" type="button" data-storefront-action
                      onClick={() => updateSelection(goal, value)}>{formatBudget(value)}</button>
            ))}
          </div>
          <button className="catalog-tool__link" type="button" data-storefront-action
                  onClick={() => updateSelection('', null)}>Изменить задачу</button>
        </>
      )}
      {budget !== null && (
        <>
          <p className="catalog-tool__selection">{deviceNeeds[goal].label} · {formatBudget(budget)}</p>
          {recommendations.length ? (
            <ul className="discovery-products">
              {recommendations.map(product => <DiscoveryProduct key={product.id} product={product} />)}
            </ul>
          ) : <p className="catalog-tool__message">В этом бюджете подходящих товаров в наличии нет. Попробуйте изменить бюджет.</p>}
          <div className="catalog-tool__edits">
            <button className="catalog-tool__link" type="button" data-storefront-action
                    onClick={() => updateSelection(goal, null)}>Изменить бюджет</button>
            <button className="catalog-tool__link" type="button" data-storefront-action
                    onClick={() => updateSelection('', null)}>Изменить задачу</button>
          </div>
        </>
      )}
    </CatalogTool>
  );
}

function BundleBuilder() {
  const { addItems } = useCart();
  const [preset, setPreset] = useState('');
  const [selections, setSelections] = useState({});
  const [added, setAdded] = useState(false);
  const slots = bundleSlots(preset, productsById);
  const bundle = summarizeBundle(slots, selections);

  function choosePreset(nextPreset) {
    if (preset === nextPreset) return;
    const nextSlots = bundleSlots(nextPreset, productsById);
    setSelections(Object.fromEntries(nextSlots.map(slot => [slot.id, slot.optional ? '' : slot.products[0]?.id ?? ''])));
    setPreset(nextPreset);
    setAdded(false);
  }

  return (
    <CatalogTool id="catalog-bundle-builder" title="Собрать комплект" description="Выберите товары и добавьте их вместе">
      <h2 className="catalog-tool__question" id="bundle-preset">Выберите комплект</h2>
      <div className="catalog-tool__choices" role="group" aria-labelledby="bundle-preset">
        {Object.entries(bundleTemplates).map(([value, { label }]) => (
          <button key={value} className={`button ${preset === value ? 'button--primary' : 'button--secondary'}`}
                  type="button" aria-pressed={preset === value} data-storefront-action onClick={() => choosePreset(value)}>{label}</button>
        ))}
      </div>
      {preset && (
        <>
          <ul className="bundle-slots">
            {slots.map(slot => {
              const selected = slot.products.find(option => option.id === selections[slot.id]);
              return (
                <li className="bundle-slot" key={slot.id}>
                  <label className="bundle-slot__label" htmlFor={`bundle-${slot.id}`}>{slot.label}</label>
                  <select className="catalog-filters__input" id={`bundle-${slot.id}`} value={selections[slot.id]}
                          disabled={!slot.products.length} onChange={event => {
                            const value = event.currentTarget.value;
                            setSelections(previous => ({ ...previous, [slot.id]: value }));
                            setAdded(false);
                          }}>
                    {(slot.optional || !slot.products.length) && (
                      <option value="">{slot.products.length ? 'Не добавлять' : 'Нет в наличии'}</option>
                    )}
                    {slot.products.map(product => <option key={product.id} value={product.id}>{product.name}</option>)}
                  </select>
                  {selected && (
                    <div className="bundle-slot__details">
                      <strong>{formatPrice(selected.price)}</strong>
                      <a href={selected.page} aria-label={`Подробнее о товаре «${selected.name}»`}>Подробнее</a>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          {bundle ? (
            <div className="bundle-summary">
              <p className="bundle-summary__price" aria-live="polite">Итого <strong>{formatPrice(bundle.total)}</strong></p>
              <button className="button button--primary" type="button" data-storefront-action
                      onClick={() => setAdded(addItems(bundle.items))}>Добавить комплект в корзину</button>
            </div>
          ) : <p className="catalog-tool__message" role="status">Выберите другой комплект. Некоторые товары закончились.</p>}
          {added && <p className="bundle-summary__notice">Комплект добавлен. <a href="cart.html">Перейти в корзину</a></p>}
        </>
      )}
    </CatalogTool>
  );
}

export function CatalogTools() {
  return (
    <div className="catalog-tools">
      <GuidedSelector />
      <BundleBuilder />
    </div>
  );
}

export function StockAlternatives({ product }) {
  const alternatives = findStockAlternatives(product, products);
  if (!alternatives.length) return null;

  return (
    <section className="section stock-alternatives" aria-labelledby="stock-alternatives">
      <div className="section__heading">
        <h2 className="section__title" id="stock-alternatives">Альтернативы в наличии</h2>
        <a className="section__more-link" href={`catalog.html?type=${product.type}&in-stock=yes`}>{productTypes[product.type]} в каталоге</a>
      </div>
      <ul className="discovery-products">
        {alternatives.map(alternative => <DiscoveryProduct key={alternative.id} product={alternative} />)}
      </ul>
    </section>
  );
}
