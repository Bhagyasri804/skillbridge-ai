import test from 'node:test';
import assert from 'node:assert/strict';
import { apiRequest } from './apiClient.js';
import { requestDeadline } from './requestDeadline.js';
test('deadline rejects stalled requests and preserves explicit cancellation', async () => {
  const original = globalThis.fetch;
  try {
    globalThis.fetch = async (_, {signal}) => new Promise((resolve,reject) => {
      if (signal.aborted) reject(signal.reason);
      else signal.addEventListener('abort', () => reject(signal.reason), {once:true});
    });
    await assert.rejects(apiRequest('/api/test', {timeoutMs:5}), /timed out/);
    const controller = new AbortController();
    controller.abort();
    await assert.rejects(apiRequest('/api/test', {timeoutMs:100,signal:controller.signal}), {name:'AbortError'});
    assert.throws(() => requestDeadline(null,-1), RangeError);
  } finally { globalThis.fetch = original; }
});
