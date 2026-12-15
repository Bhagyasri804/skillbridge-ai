/**
 * Shared HTTP API client for SkillBridge AI backend.
 * Always sends credentials ('include') for HTTP-only JWT cookie authentication.
 */

export async function apiRequest(url, options = {}) {
  const { method = 'GET', body, headers = {}, signal } = options;

  const config = {
    method,
    credentials: 'include',
    signal,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...headers
    }
  };

  if (body !== undefined) {
    config.body = typeof body === 'string' ? body : JSON.stringify(body);
  }

  const response = await fetch(url, config);
  const contentType = (response.headers.get('content-type') || '').toLowerCase();
  if (response.status === 204 || response.status === 205) return null;

  if (contentType.includes('application/json') || contentType.includes('+json')) {
    let data;
    try { data = await response.json(); } catch {
      const err = new Error('Server returned invalid JSON.');
      err.status = response.status;
      throw err;
    }
    if (!response.ok) {
      const err = new Error(data?.message || `Request failed with status ${response.status}`);
      err.status = response.status;
      throw err;
    }
    return data;
  }

  const text = await response.text();
  if (!response.ok) {
    const err = new Error(text || `Request failed with status ${response.status}`);
    err.status = response.status;
    throw err;
  }
  return text;
}
