async function request(path, { method = 'GET', body, revision, key, signal } = {}) {
  const headers = {};
  if (key) headers['Idempotency-Key'] = key;
  if (revision !== undefined) headers['X-Issue-Revision'] = String(revision);
  if (body) headers['Content-Type'] = 'application/json';
  const response = await fetch('/api/issues' + path, {
    method, headers, signal: AbortSignal.any([...(signal ? [signal] : []), AbortSignal.timeout(15000)]), body: JSON.stringify(body)
  });
  if (response.status === 204) return;
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) {
    throw Object.assign(new Error(data?.error?.message || 'Cannot reach the issue service.'), {
      status: response.status, fields: data?.error?.fields
    });
  }
  return data;
}

export const api = {
  list: (params, signal) => request('?' + new URLSearchParams(params), { signal }),
  stats: signal => request('/stats', { signal }),
  detail: (id, signal) => request('/' + id, { signal }),
  create: (body, key) => request('', { method: 'POST', body, key }),
  update: (id, body, revision) => request('/' + id, { method: 'PATCH', body, revision }),
  remove: (id, revision) => request('/' + id, { method: 'DELETE', revision })
};
