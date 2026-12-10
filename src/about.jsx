import { Breadcrumbs } from './layout.jsx';
import { Icon } from './icons.jsx';

export function AboutPage() {
  return (
    <>
      <Breadcrumbs current="О нас" />
      <section className="section about-intro" aria-labelledby="about-title">
        <div>
          <p className="about-intro__eyebrow">Магазин электроники с 2012 года</p>
          <h1 id="about-title" className="section__title">О Circuit Lane</h1>
          <p>Мы продаём электронику и аксессуары для работы, отдыха и повседневных дел. В Circuit Lane можно подобрать наушники для поездок, клавиатуру и мышь для рабочего места или зарядное устройство сразу для нескольких гаджетов.</p>
          <a className="button button--primary" href="catalog.html">Перейти в каталог</a>
        </div>
        <div className="about-intro__year" aria-hidden="true">2012</div>
      </section>
      <section className="section product-detail about-history" aria-labelledby="about-history">
        <h2 id="about-history" className="section__title">История магазина</h2>
        <ol className="about-timeline">
          <li>
            <h3>2012 · Основание</h3>
            <p>В 2012 году начал работу Circuit Lane. С этого года мы ведём историю магазина электроники и аксессуаров.</p>
          </li>
          <li>
            <h3>Развитие онлайн-витрины</h3>
            <p>На сайте появилась возможность выбирать технику по характеристикам и наличию. Сегодня в каталоге представлены аудиотехника, умные часы, периферия для компьютеров и аксессуары для зарядки и подключения устройств.</p>
          </li>
          <li>
            <h3>Circuit Lane сегодня</h3>
            <p>Покупатели могут сравнить цену и характеристики нескольких моделей, сохранить понравившиеся товары в избранном и собрать корзину. После оформления заказ можно найти в личном кабинете. Продавец свяжется с покупателем, чтобы подтвердить заказ и согласовать доставку и оплату.</p>
          </li>
        </ol>
      </section>
      <section className="section product-detail about-contacts" aria-labelledby="about-contacts">
        <h2 id="about-contacts" className="section__title">Связаться с магазином</h2>
        <p>Уточнить наличие, задать вопрос о товаре и узнать, как добраться до магазина, можно через раздел «Контакты».</p>
        <a className="section__more-link" href="contacts.html"><Icon name="pin" /> Контакты и адрес</a>
      </section>
    </>
  );
}
