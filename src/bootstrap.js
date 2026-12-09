const root = document.getElementById('storefront');
const { page, cartStorageKey, collectionsStorageKey, productSummary } = root.dataset;
const actions = '[data-cart-add], [data-storefront-action], [data-quick-order]';
const eagerPages = ['account.html', 'favorites.html', 'compare.html', 'order.html'];
const queued = [];
let storefront;

function loadStorefront() {
  if (storefront) return;
  storefront = document.createElement('script');
  storefront.src = 'js/storefront.js';
  storefront.addEventListener('error', () => {
    storefront.remove();
    storefront = null;
    for (const { target } of queued.splice(0)) {
      if (target instanceof HTMLAnchorElement) {
        window.location.assign(target.href);
        break;
      }
    }
  }, { once: true });
  document.body.append(storefront);
}

function readStorage(key) {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
}

function checkSavedState() {
  const saved = readStorage(cartStorageKey);
  const collections = readStorage(collectionsStorageKey);
  if ((saved && Object.keys(saved).length) || collections?.favorites?.length || collections?.comparison?.length) {
    loadStorefront();
  }
}

function onStorage(event) {
  if (event.key === cartStorageKey || event.key === collectionsStorageKey || event.key === null) checkSavedState();
}

function preloadForInteraction(event) {
  if (event.target.closest?.(`${actions}, #order-page-form, #catalog-search, #catalog-type, .catalog-specs > summary`)) {
    loadStorefront();
  }
}

function onClick(event) {
  const target = event.target.closest?.(actions);
  if (!target || event.defaultPrevented || event.button !== 0) return;
  if (target instanceof HTMLAnchorElement
      && (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey
          || typeof HTMLDialogElement === 'undefined' || !HTMLDialogElement.prototype.showModal)) return;

  event.preventDefault();
  event.stopPropagation();
  queued.push({ target });
  loadStorefront();
}

function onSubmit(event) {
  if (event.target.id !== 'order-page-form') return;
  event.preventDefault();
  event.stopPropagation();
  queued.push({ target: event.target, submitter: event.submitter });
  loadStorefront();
}

function onHydrated() {
  window.removeEventListener('pageshow', checkSavedState);
  window.removeEventListener('storage', onStorage);
  root.removeEventListener('pointerdown', preloadForInteraction, true);
  root.removeEventListener('focusin', preloadForInteraction, true);
  root.removeEventListener('click', onClick, true);
  root.removeEventListener('submit', onSubmit, true);
  for (const { target, submitter } of queued.splice(0)) {
    if (!target.isConnected) continue;
    if (target instanceof HTMLFormElement) target.requestSubmit(submitter ?? undefined);
    else target.click();
  }
}

document.addEventListener('storefront:hydrated', onHydrated, { once: true });
window.addEventListener('pageshow', checkSavedState);
window.addEventListener('storage', onStorage);
root.addEventListener('pointerdown', preloadForInteraction, true);
root.addEventListener('focusin', preloadForInteraction, true);
root.addEventListener('click', onClick, true);
root.addEventListener('submit', onSubmit, true);

if (productSummary) console.info(productSummary);
if (location.protocol === 'file:' || eagerPages.includes(page)
    || (location.search && (page === 'catalog.html' || page === 'cart.html'))) {
  loadStorefront();
} else {
  checkSavedState();
}
