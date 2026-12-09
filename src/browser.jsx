import { hydrateRoot } from 'react-dom/client';
import { App } from './app.jsx';

const root = document.getElementById('storefront');

function notifyHydrated() {
  setTimeout(() => document.dispatchEvent(new Event('storefront:hydrated')));
}

hydrateRoot(root, <App page={root.dataset.page} onHydrated={notifyHydrated} />);
