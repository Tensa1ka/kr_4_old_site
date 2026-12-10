import { useEffect, useState } from 'react';
import { storefrontRequest, useStorefrontAvailability } from './account.jsx';
import discounts from './discounts.generated.json';

export function catalogSavings(items) {
  return items.reduce((total, item) => total + (discounts[item.id]?.amount ?? 0) * item.quantity, 0);
}

export function usePriceQuote(items, serverAvailable) {
  const request = items.length ? JSON.stringify(items.map(({ id, quantity }) => ({ id, quantity }))) : '';
  const discovered = useStorefrontAvailability(serverAvailable === undefined && Boolean(request));
  const available = serverAvailable === undefined ? discovered : serverAvailable;
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!available || !request) return;
    const controller = new AbortController();
    storefrontRequest('quote', {
      method: 'POST',
      body: { items: JSON.parse(request) },
      signal: controller.signal,
    }).then(quote => {
      if (!controller.signal.aborted) setResult({ request, quote });
    }).catch(() => {
      if (!controller.signal.aborted) setResult({ request, quote: null });
    });
    return () => controller.abort();
  }, [available, request]);

  return available && request && request === result?.request ? result.quote : null;
}
