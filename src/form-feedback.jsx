import { useEffect, useRef, useState } from 'react';

export const phoneHint = 'Подойдут +7 (900) 123-45-67 и 8 900 123-45-67.';

const requiredMessages = {
  name: 'Введите имя.',
  email: 'Введите адрес электронной почты.',
  password: 'Введите пароль.',
  phone: 'Введите номер телефона.',
  address: 'Укажите адрес доставки.',
  product: 'Выберите товар из списка.',
  quantity: 'Укажите количество.',
  agreement: 'Подтвердите, что проверили данные заявки.',
};

function fieldError(field) {
  const { validity, name } = field;
  const value = name === 'password' ? field.value : field.value.trim();
  const length = [...value].length;
  if (validity.badInput || validity.stepMismatch) return 'Введите целое число.';
  if (validity.valueMissing || (field.required && !value)) {
    return Object.hasOwn(requiredMessages, name) ? requiredMessages[name] : 'Заполните это поле.';
  }
  if (!value && field.type !== 'number') return '';
  if (field.type === 'tel' && (!/^(?:\+7|8)[ 0-9()-]+$/.test(value) || value.replace(/\D/g, '').length !== 11)) {
    return 'Введите 11 цифр, начиная с +7 или 8.';
  }
  if (validity.typeMismatch && field.type === 'email') return 'Проверьте адрес. Пример: name@example.com.';
  if (validity.rangeUnderflow || validity.rangeOverflow) return `Укажите количество от ${field.min} до ${field.max}.`;
  if (field.minLength >= 0 && length < field.minLength) return `Введите не менее ${field.minLength} символов.`;
  if (field.maxLength >= 0 && length > field.maxLength) return `Сократите текст до ${field.maxLength} символов.`;
  return validity.valid || validity.tooShort || validity.tooLong ? '' : field.validationMessage;
}

export function useFormValidation(onValid, onEdit) {
  const [errors, setErrors] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const firstInvalid = useRef(null);

  useEffect(() => {
    firstInvalid.current?.focus();
    firstInvalid.current = null;
  }, [errors]);

  function update(field) {
    const error = fieldError(field);
    setErrors(previous => previous[field.id] === error ? previous : { ...previous, [field.id]: error });
  }

  function resetValidation() {
    firstInvalid.current = null;
    setErrors({});
    setSubmitted(false);
  }

  const handlers = {
    onBlur(event) {
      const field = event.target;
      if (field.willValidate && field.value !== '' && field.type !== 'checkbox') update(field);
    },
    onChange(event) {
      if (errors[event.target.id]) update(event.target);
      onEdit?.();
    },
    onReset: resetValidation,
    onSubmit(event) {
      event.preventDefault();
      const form = event.currentTarget;
      const invalid = [...form.elements]
        .filter(field => field.willValidate && field.id)
        .map(field => ({ field, message: fieldError(field) }))
        .filter(({ message }) => message);
      firstInvalid.current = invalid[0]?.field ?? null;
      setErrors(Object.fromEntries(invalid.map(({ field, message }) => [field.id, message])));
      setSubmitted(invalid.length > 0);
      if (!invalid.length && onValid(new FormData(form)) !== false) form.reset();
    },
  };
  return { errors, handlers, resetValidation, hasSubmitErrors: submitted && Object.values(errors).some(Boolean) };
}

export function ErrorNotice({ title, message, children }) {
  return (
    <div className="form-alert">
      <div className="form-alert__message" role="alert">
        <span className="form-alert__icon" aria-hidden="true">!</span>
        <div>
          <strong>{title}</strong>
          <p>{message}</p>
        </div>
      </div>
      {children && <div className="form-alert__actions">{children}</div>}
    </div>
  );
}

export function ValidationNotice() {
  return <ErrorNotice title="Проверьте данные" message="Исправьте отмеченные поля и отправьте форму ещё раз." />;
}

export function FieldError({ id, error }) {
  return (
    <p className="order-form__error"
       id={`${id}-error`} aria-live="polite">{error}</p>
  );
}

export function RequiredMark() {
  return <> <span className="order-form__required" aria-hidden="true">*</span></>;
}

export function FormField({ id, label, error, hint, mark, multiline, className = 'order-form__input', ...props }) {
  const Control = multiline ? 'textarea' : 'input';
  const description = hint ? `${id}-error ${id}-hint` : `${id}-error`;
  return (
    <div className="order-form__field">
      <label className="order-form__label" htmlFor={id}>{label}{mark && <RequiredMark />}</label>
      <Control className={className} id={id} {...props} aria-describedby={description} aria-invalid={error ? true : undefined} />
      <FieldError id={id} error={error} />
      {hint && <small className="order-form__hint" id={`${id}-hint`}>{hint}</small>}
    </div>
  );
}
