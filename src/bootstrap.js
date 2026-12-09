const root = document.getElementById('storefront');
const { page, cartStorageKey, productSummary } = root.dataset;
const actions = '[data-cart-add], [data-storefront-action], [data-quick-order]';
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

function checkCart() {
  try {
    const saved = JSON.parse(localStorage.getItem(cartStorageKey));
    if (saved && Object.keys(saved).length) loadStorefront();
  } catch {
    // The static empty cart remains available when storage is inaccessible.
  }
}

function onStorage(event) {
  if (event.key === cartStorageKey || event.key === null) checkCart();
}

function preloadForInteraction(event) {
  if (event.target.closest?.(`${actions}, #order-page-form`)) loadStorefront();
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
  window.removeEventListener('pageshow', checkCart);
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
window.addEventListener('pageshow', checkCart);
window.addEventListener('storage', onStorage);
root.addEventListener('pointerdown', preloadForInteraction, true);
root.addEventListener('focusin', preloadForInteraction, true);
root.addEventListener('click', onClick, true);
root.addEventListener('submit', onSubmit, true);

if (productSummary) console.info(productSummary);
if (location.protocol === 'file:' || (location.search && (page === 'catalog.html' || page === 'order.html'))) {
  loadStorefront();
} else {
  checkCart();
}
