import test from 'node:test';
import assert from 'node:assert/strict';
import { authService } from './authService.js';

test('session methods handle proxy errors and invalid payloads', async () => {
  const original = globalThis.fetch;
  try {
    globalThis.fetch = async () => new Response('gateway', { status: 502 });
    await assert.rejects(authService.login({}), /HTTP 502/);
    await assert.rejects(authService.getCurrentUser(), /Failed to fetch/);
    assert.deepEqual(await authService.logout(), { success: false });
    globalThis.fetch = async () => new Response('{}', { headers: { 'Content-Type': 'application/json' } });
    await assert.rejects(authService.login({}), /invalid response/);
    await assert.rejects(authService.getCurrentUser(), /invalid response/);
    globalThis.fetch = async () => new Response(null, { status: 401 });
    assert.equal(await authService.getCurrentUser(), null);
  } finally { globalThis.fetch = original; }
});

test('session rejects malformed users and institution collections', async () => {
  const original = globalThis.fetch;
  try {
    globalThis.fetch = async () => new Response('{"user":true,"institutions":{}}', {headers:{'Content-Type':'application/json'}});
    await assert.rejects(authService.login({}), /invalid response/);
    await assert.rejects(authService.getCurrentUser(), /invalid response/);
    assert.deepEqual(await authService.getInstitutions(), []);
    globalThis.fetch = async () => { throw new TypeError('offline'); };
    await assert.rejects(authService.login({}), /Unable to connect/);
  } finally { globalThis.fetch = original; }
});
