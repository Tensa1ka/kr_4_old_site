import { cartTotal, getCartItems } from './cart.mjs';
import { loadCart, onCartStorageChange } from './cart-store.mjs';
import { formatPrice } from './product.mjs';

function setDownload(link, fields, items) {
  if (link.hasAttribute('href')) {
    URL.revokeObjectURL(link.href);
  }
  const lines = [
    'ShopProject — черновик заявки',
    '',
    ...items.map(item => `${item.name} × ${item.quantity} — ${formatPrice(item.price * item.quantity)}`),
    `Сумма товаров: ${formatPrice(cartTotal(items))}`,
    '',
    `Имя: ${fields.get('name')}`,
    `E-mail: ${fields.get('email')}`,
    `Телефон: ${fields.get('phone')}`,
  ];
  for (const [key, label] of [['date', 'Дата связи'], ['topic', 'Тема'], ['comment', 'Комментарий']]) {
    const value = fields.get(key);
    if (value) lines.push(`${label}: ${value}`);
  }
  link.href = URL.createObjectURL(new Blob([lines.join('\n') + '\n'], { type: 'text/plain;charset=utf-8' }));
}

// Скрипт подключён на главной (модальное окно) и на странице заявки,
// поэтому перед работой с элементом проверяем, что он есть на странице.

// ===============================
// 1. Проверка полей формы с понятными сообщениями об ошибках
// ===============================

// Возвращает текст ошибки для поля или пустую строку, если поле заполнено верно.
function getErrorText(field) {
  const validity = field.validity;

  if (validity.valid) {
    return '';
  }

  if (validity.valueMissing) {
    if (field.type === 'checkbox') {
      return 'Подтвердите, что проверили данные заявки.';
    }
    if (field.tagName === 'SELECT') {
      return 'Выберите вариант из списка.';
    }
    return 'Заполните это поле.';
  }

  if (validity.typeMismatch && field.type === 'email') {
    return 'Введите e-mail в формате name@example.com.';
  }

  if (validity.patternMismatch && field.type === 'tel') {
    return 'Введите телефон в формате +7 (900) 000-00-00.';
  }

  if (validity.tooShort) {
    return `Минимум ${field.minLength} символа.`;
  }

  if (validity.rangeUnderflow || validity.rangeOverflow) {
    return `Допустимое значение: от ${field.min} до ${field.max}.`;
  }

  return field.validationMessage;
}

// Показывает или скрывает ошибку под полем. Возвращает true, если поле заполнено верно.
function checkField(field) {
  const errorElement = document.getElementById(`${field.id}-error`);
  const errorText = getErrorText(field);

  if (errorText) {
    field.setAttribute('aria-invalid', 'true');
  } else {
    field.removeAttribute('aria-invalid');
  }

  if (errorElement) {
    errorElement.textContent = errorText;
  }

  return !errorText;
}

// Сбрасывает все ошибки формы (например, при повторном открытии окна).
function clearErrors(form) {
  Array.from(form.elements).forEach((field) => {
    field.removeAttribute('aria-invalid');
    const errorElement = document.getElementById(`${field.id}-error`);
    if (errorElement) {
      errorElement.textContent = '';
    }
  });
}

// Подключает проверку к форме. onSuccess вызывается, когда все поля верны.
function setupForm(form, onSuccess) {
  // Пока пользователь исправляет поле с ошибкой, проверяем его заново.
  ['input', 'change'].forEach((eventName) => {
    form.addEventListener(eventName, (event) => {
      if (event.target.hasAttribute('aria-invalid')) {
        checkField(event.target);
      }
    });
  });

  // Проверяем поле, когда пользователь уходит из него.
  form.addEventListener('focusout', (event) => {
    const field = event.target;
    if (field.willValidate && field.value !== '' && field.type !== 'checkbox') {
      checkField(field);
    }
  });

  // Кнопка «Очистить» убирает и сообщения об ошибках.
  form.addEventListener('reset', () => {
    clearErrors(form);
  });

  form.addEventListener('submit', (event) => {
    // Заявка формируется локально в виде файла.
    event.preventDefault();

    const fields = Array.from(form.elements).filter((field) => field.willValidate);
    const invalidFields = fields.filter((field) => !checkField(field));

    if (invalidFields.length > 0) {
      // Переводим фокус на первое поле с ошибкой.
      invalidFields[0].focus();
      return;
    }

    if (onSuccess(new FormData(form)) !== false) {
      form.reset();
    }
  });
}

// ===============================
// 2. Модальное окно заявки (главная страница)
// ===============================
const orderDialog = document.getElementById('order-dialog');

if (orderDialog) {
  const orderForm = document.getElementById('order-form');
  const orderButtons = document.querySelectorAll('.product-card__button');
  const closeButtons = orderDialog.querySelectorAll('[data-close-dialog]');
  const selectedProductInput = document.getElementById('selected-product');
  const dialogProduct = document.getElementById('order-dialog-product');
  const dialogSuccess = document.getElementById('order-dialog-success');

  // Открываем окно: подставляем товар, показываем чистую форму.
  orderButtons.forEach((button) => {
    button.addEventListener('click', () => {
      const product = getCartItems({ [button.dataset.product]: 1 })[0];
      orderForm.reset();
      selectedProductInput.value = product.id;
      dialogProduct.textContent = product.name;
      orderForm.hidden = false;
      dialogSuccess.hidden = true;

      orderDialog.showModal();
    });
  });

  // Все кнопки с атрибутом data-close-dialog закрывают окно.
  closeButtons.forEach((button) => {
    button.addEventListener('click', () => {
      orderDialog.close();
    });
  });

  // Закрываем окно по клику на затемнённый фон вокруг него.
  orderDialog.addEventListener('click', (event) => {
    if (event.target === orderDialog) {
      orderDialog.close();
    }
  });

  setupForm(orderForm, fields => {
    const download = dialogSuccess.querySelector('[data-order-download]');
    const products = getCartItems({ [selectedProductInput.value]: 1 });
    if (fields.get('topic')) {
      const topic = orderForm.elements.namedItem('topic');
      fields.set('topic', topic.selectedOptions[0].textContent);
    }
    setDownload(download, fields, products);
    orderForm.hidden = true;
    dialogSuccess.hidden = false;
    download.focus();
  });
}

// ===============================
// 3. Страница заявки order.html
// ===============================
const orderPageForm = document.getElementById('order-page-form');

if (orderPageForm) {
  const successMessage = document.getElementById('success-message');
  const download = successMessage.querySelector('[data-order-download]');
  const productSelect = document.getElementById('order-product');
  const orderQuantity = document.getElementById('order-quantity');
  const params = new URLSearchParams(window.location.search);
  const cartMode = params.get('source') === 'cart';

  const productFromUrl = params.get('product');
  if ([...productSelect.options].some(option => option.value === productFromUrl)) {
    productSelect.value = productFromUrl;
  }

  function updateCartSummary(cart) {
    const items = getCartItems(cart);
    const list = orderPageForm.querySelector('[data-order-items]');
    list.replaceChildren(...items.map(item => {
      const line = document.createElement('li');
      line.textContent = `${item.name} × ${item.quantity} — ${formatPrice(item.quantity * item.price)}`;
      return line;
    }));
    orderPageForm.querySelector('[data-order-total]').textContent = items.length
      ? `Сумма товаров: ${formatPrice(cartTotal(items))}` : '';
    orderPageForm.querySelector('[data-order-empty]').hidden = items.length > 0;
    orderPageForm.querySelector('[type="submit"]').disabled = items.length === 0;
  }

  if (cartMode) {
    orderPageForm.querySelector('[data-direct-order]').hidden = true;
    productSelect.disabled = orderQuantity.disabled = true;
    orderPageForm.querySelector('[data-order-cart]').hidden = false;
    updateCartSummary(loadCart());
    onCartStorageChange(cart => {
      updateCartSummary(cart);
      successMessage.hidden = true;
    });
  }

  setupForm(orderPageForm, fields => {
    const cart = cartMode ? loadCart() : { [productSelect.value]: Number(orderQuantity.value) };
    const items = getCartItems(cart);
    if (!items.length) {
      updateCartSummary(cart);
      return false;
    }

    setDownload(download, fields, items);
    successMessage.hidden = false;
    successMessage.focus();
  });
  orderPageForm.addEventListener('input', () => { successMessage.hidden = true; });
  orderPageForm.hidden = false;
}
