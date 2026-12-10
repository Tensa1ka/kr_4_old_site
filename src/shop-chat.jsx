import { useEffect, useRef, useState } from 'react';
import { Icon } from './icons.jsx';
import { address, openingHours, phone, phoneHref } from './store-info.mjs';
import { orderQuestions } from './store-faq.jsx';

const [[, orderStart], [, orderConfirmation], [, delivery], [, payment]] = orderQuestions;

const topics = [
  {
    label: 'Доставка и оплата',
    matches: /достав|курьер|самовывоз|оплат|платить/u,
    text: <>{delivery} {payment}</>,
    link: ['contacts.html#feedback', 'Подробнее о заказе и оплате'],
  },
  {
    label: 'Как оформить заказ?',
    matches: /заказ|корзин|оформ|купить|заявк/u,
    text: <>{orderStart} {orderConfirmation}</>,
    link: ['cart.html', 'Открыть корзину'],
  },
  {
    label: 'Где находится магазин?',
    matches: /адрес|контакт|телефон|звон|находитс|добрат|где магазин|час[ыов]|режим работы|лесна|почт|связаться|оператор/u,
    text: `Адрес магазина — ${address}. Часы работы — ${openingHours}. Позвонить нам можно по номеру ${phone}.`,
    link: [phoneHref, 'Позвонить в магазин'],
  },
  {
    matches: /каталог|ассортимент|товар|наличи|наушник|колонк|клавиатур|гаджет|выбрат/u,
    text: 'В каталоге можно посмотреть цены, характеристики и наличие, а также отфильтровать товары по категории.',
    link: ['catalog.html', 'Посмотреть каталог'],
  },
  {
    matches: /истори|основан|2012|сколько лет|о вас|о магазин/u,
    text: 'Circuit Lane — магазин электроники и аксессуаров. Мы работаем с 2012 года.',
    link: ['about.html', 'О магазине'],
  },
];

const fallback = {
  text: 'Я могу ответить на вопросы о каталоге, заказе, доставке, оплате и контактах. По другим вопросам можно связаться с магазином.',
  link: ['contacts.html', 'Открыть контакты'],
};

function answerFor(question) {
  const text = question.toLocaleLowerCase('ru').replaceAll('ё', 'е');
  return topics.find(topic => topic.matches.test(text)) ?? fallback;
}

export function ShopChat() {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [messages, setMessages] = useState([]);
  const launcher = useRef(null);
  const input = useRef(null);
  const history = useRef(null);

  useEffect(() => {
    if (open) input.current?.focus();
  }, [open]);

  useEffect(() => {
    const list = history.current;
    if (open && list) list.scrollTop = list.scrollHeight;
  }, [messages, open]);

  function close() {
    setOpen(false);
    launcher.current?.focus();
  }

  function send(question, answer) {
    const text = question.trim();
    if (!text) return;
    setMessages(current => [...current, { question: text, answer: answer ?? answerFor(text) }]);
    setDraft('');
    input.current?.focus();
  }

  return (
    <aside className="shop-chat" aria-label="Помощь покупателям"
           onKeyDown={event => { if (open && event.key === 'Escape') close(); }}>
      {open && (
        <section className="shop-chat__panel" id="shop-chat-panel" aria-labelledby="shop-chat-title">
          <div className="shop-chat__heading">
            <h2 id="shop-chat-title"><Icon name="chat" /> Чат-бот магазина</h2>
            <button className="header-icon" type="button" aria-label="Закрыть чат" onClick={close}>
              <Icon name="close" />
            </button>
          </div>
          <div className="shop-chat__history" ref={history} role="log" aria-label="Переписка">
            <p className="shop-chat__answer">Здравствуйте! Задайте вопрос о магазине или выберите тему.</p>
            {messages.map(({ question, answer }, index) => (
              <div className="shop-chat__exchange" key={index}>
                <p className="shop-chat__question">{question}</p>
                <p className="shop-chat__answer">
                  {answer.text} <a href={answer.link[0]}>{answer.link[1]}</a>
                </p>
              </div>
            ))}
          </div>
          <div className="shop-chat__topics" aria-label="Частые вопросы">
            {topics.filter(topic => topic.label).map(topic => (
              <button key={topic.label} type="button" onClick={() => send(topic.label, topic)}>
                {topic.label}
              </button>
            ))}
          </div>
          <form className="shop-chat__form" onSubmit={event => { event.preventDefault(); send(draft); }}>
            <input ref={input} aria-label="Ваш вопрос" placeholder="Напишите вопрос" maxLength={300}
                   value={draft} onChange={event => setDraft(event.target.value)} />
            <button type="submit" className="header-icon" aria-label="Отправить вопрос" disabled={!draft.trim()}>
              <Icon name="send" />
            </button>
          </form>
        </section>
      )}
      <button ref={launcher} className="shop-chat__launcher" type="button" data-storefront-action
              aria-expanded={open} aria-controls={open ? 'shop-chat-panel' : undefined}
              aria-label={open ? 'Закрыть чат-бот' : 'Открыть чат-бот'}
              onClick={() => open ? close() : setOpen(true)}>
        <Icon name={open ? 'close' : 'chat'} />
      </button>
    </aside>
  );
}
