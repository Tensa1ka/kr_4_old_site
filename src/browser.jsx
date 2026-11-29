import { hydrateRoot } from 'react-dom/client';
import { App } from './app.jsx';

const root = document.getElementById('storefront');
hydrateRoot(root, <App page={root.dataset.page} />);
