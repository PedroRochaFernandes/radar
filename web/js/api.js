/** Conversa com o servidor. Toda escrita leva o cabeçalho X-Requested-With, exigido pela API. */

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

export async function api(path, { method = 'GET', body } = {}) {
  const headers = { 'X-Requested-With': 'radar' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  let res;
  try {
    res = await fetch('/api' + path, { method, headers, credentials: 'same-origin', body: body === undefined ? undefined : JSON.stringify(body) });
  } catch {
    throw new ApiError('Sem conexão. Confira a internet e tente de novo.', 0);
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError((data && data.error) || 'Não deu certo. Tente de novo.', res.status);
  return data;
}

export const get = (path) => api(path);
export const post = (path, body = {}) => api(path, { method: 'POST', body });
export const put = (path, body = {}) => api(path, { method: 'PUT', body });
export const del = (path, body = {}) => api(path, { method: 'DELETE', body });

/** Tempo real: o servidor manda { type: 'refresh', notice? } quando algo muda. */
export function openStream(onMessage, onStatus) {
  if (typeof EventSource === 'undefined') return null;
  const es = new EventSource('/api/stream');
  es.onopen = () => onStatus && onStatus(true);
  es.onerror = () => onStatus && onStatus(false);
  es.onmessage = (e) => {
    try { onMessage(JSON.parse(e.data)); } catch { /* mensagem malformada: ignora */ }
  };
  return es;
}
