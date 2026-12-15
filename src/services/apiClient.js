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
  const contentType = response.headers.get('content-type') || '';

  if (contentType.includes('application/json')) {
    const data = await response.json();
    if (!response.ok) {
      const err = new Error(data.message || `Request failed with status ${response.status}`);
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
