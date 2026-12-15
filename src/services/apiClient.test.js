import test from 'node:test';
import assert from 'node:assert/strict';
import { apiRequest } from './apiClient.js';

test('API client handles cancellation, response formats and error correlation', async () => {
  const original = globalThis.fetch;
  try {
    const signal = new AbortController().signal;
    globalThis.fetch = async (url, options) => {
      assert.equal(options.signal, signal);
      assert.equal(options.credentials, 'include');
      return new Response(null, { status: 204 });
    };
    assert.equal(await apiRequest('/api/test', { signal }), null);
    globalThis.fetch = async () => new Response('{"message":"Denied"}', { status: 403, headers: { 'Content-Type': 'application/problem+json', 'X-Request-Id': 'trace-1' } });
    await assert.rejects(apiRequest('/api/test'), error => error.status === 403 && error.requestId === 'trace-1');
    globalThis.fetch = async () => new Response('bad json', { headers: { 'Content-Type': 'application/json' } });
    await assert.rejects(apiRequest('/api/test'), /invalid JSON/);
    globalThis.fetch = async () => new Response('<html>proxy error</html>', { status: 502 });
    await assert.rejects(apiRequest('/api/test'), /status 502/);
  } finally { globalThis.fetch = original; }
});
