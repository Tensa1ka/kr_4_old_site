import { useEffect, useState } from 'react';
import { CartProvider } from './cart-context.jsx';
import { Breadcrumbs, Layout } from './layout.jsx';
import { CollectionsProvider, ComparePage, FavoritesPage } from './collections.jsx';
import { AccountPage } from './account.jsx';
import { AboutPage } from './about.jsx';
import { HomePage, ContactsPage } from './static-pages.jsx';
import { CatalogPage } from './catalog-page.jsx';
import { ProductPage } from './product-views.jsx';
import { CartPage } from './cart-page.jsx';
import { OrderPage, QuickOrderDialog } from './order.jsx';
import { products } from './products.mjs';

const productPages = Object.fromEntries(products.map(product => [product.page, product]));
const staticPages = {
  'index.html': { title: 'Circuit Lane · Электроника и гаджеты', description: 'Circuit Lane — электроника и аксессуары. Наушники, колонки, умные часы и техника для работы.' },
  'catalog.html': { title: 'Каталог товаров · Circuit Lane', description: 'Каталог электроники и гаджетов: наушники, колонки, умные часы, клавиатуры и аксессуары.' },
  'cart.html': { title: 'Корзина · Circuit Lane', description: 'Корзина Circuit Lane. Товары, количество и сумма заказа.' },
  'order.html': { title: 'Оформление заявки · Circuit Lane', description: 'Оформление заявки Circuit Lane. Проверьте состав заказа и сохраните заявку.' },
  'about.html': { title: 'О нас · Circuit Lane', description: 'Circuit Lane — магазин электроники и аксессуаров с 2012 года. История магазина, ассортимент и возможности онлайн-витрины.' },
  'contacts.html': { title: 'Контакты · Circuit Lane', description: 'Контакты магазина «Circuit Lane». Адрес точки, карта и ответы на вопросы покупателей.' },
  'account.html': { title: 'Личный кабинет · Circuit Lane', description: 'Вход, регистрация и история заказов Circuit Lane.' },
  'favorites.html': { title: 'Избранное · Circuit Lane', description: 'Сохранённые товары Circuit Lane.' },
  'compare.html': { title: 'Сравнение · Circuit Lane', description: 'Сравнение цен и характеристик электроники Circuit Lane.' },
};

export const pages = {
  ...staticPages,
  ...Object.fromEntries(products.map(product => [product.page, {
    title: `${product.name} · Circuit Lane`,
    description: `Карточка товара «${product.name}»: описание, характеристики и частые вопросы.`,
  }])),
};

function Page({ page, onQuickOrder }) {
  switch (page) {
    case 'index.html': return <HomePage onQuickOrder={onQuickOrder} />;
    case 'catalog.html': return <CatalogPage onQuickOrder={onQuickOrder} />;
    case 'cart.html': return <CartPage />;
    case 'order.html': return <OrderPage />;
    case 'about.html': return <AboutPage />;
    case 'contacts.html': return <ContactsPage />;
    case 'account.html': return <AccountPage />;
    case 'favorites.html': return <FavoritesPage><Breadcrumbs current="Избранное" /></FavoritesPage>;
    case 'compare.html': return <ComparePage><Breadcrumbs current="Сравнение" /></ComparePage>;
    default: return <ProductPage product={productPages[page]} onQuickOrder={onQuickOrder} />;
  }
}

export function App({ page, onHydrated }) {
  const [quickOrder, setQuickOrder] = useState(null);
  useEffect(() => { onHydrated?.(); }, [onHydrated]);

  return (
    <CartProvider>
      <CollectionsProvider>
        <Layout page={page}><Page page={page} onQuickOrder={setQuickOrder} /></Layout>
        {quickOrder && <QuickOrderDialog product={quickOrder} onClose={() => setQuickOrder(null)} />}
      </CollectionsProvider>
    </CartProvider>
  );
}
