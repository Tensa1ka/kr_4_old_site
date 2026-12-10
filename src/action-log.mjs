let hasStorefront;

export function logAction(event) {
  if (location.protocol !== 'http:' && location.protocol !== 'https:') return;
  hasStorefront ??= fetch('api/status', { cache: 'no-store', credentials: 'omit' })
    .then(response => response.ok && response.json())
    .then(status => status?.available === true)
    .catch(() => false);

  void hasStorefront.then(available => {
    if (!available) return;
    return fetch('api/events', {
      method: 'POST',
      credentials: 'omit',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event }),
      keepalive: true,
    });
  }).catch(() => {});
}
