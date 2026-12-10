const paths = {
  sun: 'M12 3v2m0 14v2M3 12h2m14 0h2M5.6 5.6 7 7m10 10 1.4 1.4m0-12.8L17 7M7 17l-1.4 1.4M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  moon: 'M20.9 13.2A9 9 0 0 1 10.8 3.1 9 9 0 1 0 20.9 13.2Z',
  heart: 'M20.8 5.6a4.7 4.7 0 0 0-6.6 0L12 7.8 9.8 5.6a4.7 4.7 0 0 0-6.6 6.6L12 21l8.8-8.8a4.7 4.7 0 0 0 0-6.6Z',
  compare: 'M3 9h18m-4-4 4 4-4 4m4 2H3m4-4-4 4 4 4',
  account: 'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21v-2a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v2',
  cart: 'M2 3h3l2.5 12h11.7L22 7H6m3 13h.01m9 0h.01',
  pin: 'M20 10c0 5-8 11-8 11s-8-6-8-11a8 8 0 1 1 16 0Z M15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  clock: 'M12 7v5l3 2m6-2a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
  phone: 'M8 3H5a2 2 0 0 0-2 2 16 16 0 0 0 16 16 2 2 0 0 0 2-2v-3l-5-2-2 2a13 13 0 0 1-6-6l2-2-2-5Z',
  mail: 'M3 6h18v12H3z M3 7l9 6 9-6',
  chat: 'M21 11a8 8 0 0 1-8 8H9l-5 3v-5a8 8 0 0 1-2-6 8 8 0 0 1 8-8h3a8 8 0 0 1 8 8Z M7 11h.01m4.5 0h.01m4.5 0h.01',
  close: 'm6 6 12 12M18 6 6 18',
  send: 'm4 12 16-8-5 16-4-7-7-1Zm7 1 9-9',
};

// Filled brand marks stay legible alongside the outlined contact icons.
const brands = {
  vk: 'M13.2 18.4c-6.6 0-10.4-4.5-10.5-12h3.4c.1 5.5 2.5 7.8 4.4 8.3V6.4h3.2v4.7c1.9-.2 4-2.3 4.7-4.7h3.2c-.5 2.9-2.7 5-4.3 5.9 1.6.7 4.1 2.6 5 6.1h-3.6c-.8-2.3-2.8-4-5-4.3v4.3h-.5Z',
  max: 'M12.2 2.5C6.7 2.5 3 6.6 3 12c0 2.5.4 4.2.7 6.1.3 1.5.2 3.2.9 3.4.6.2 2.4-.7 3.5-1.4 1.3.7 2.7 1.1 4.1 1.1 5.2 0 8.8-3.9 8.8-9.3 0-5.6-3.7-9.4-8.8-9.4Zm.1 4.7a4.8 4.8 0 1 1 0 9.6c-.8 0-1.6-.2-2.3-.7l-1.5.9.2-2.1a4.8 4.8 0 0 1 3.6-7.7Z',
};

export function Icon({ name, className }) {
  return (
    <svg className={className} viewBox="0 0 24 24" width="20" height="20"
         aria-hidden="true" focusable="false">
      {brands[name] ? <path fill="currentColor" d={brands[name]} /> : (
        <path fill="none" stroke="currentColor" strokeWidth="1.8"
              strokeLinecap="round" strokeLinejoin="round" d={paths[name]} />
      )}
    </svg>
  );
}
