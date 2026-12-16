import test from 'node:test';
import assert from 'node:assert/strict';
import { securityHeaders, enforceMutationOrigin, requestIdentity } from '../middleware/requestProtection.js';

test('security and correlation headers are returned', () => {
  const req = {}; const headers = {}; let calls = 0;
  const res = { setHeader(key, value) { headers[key] = value; } };
  securityHeaders(req, res, () => calls++);
  requestIdentity(req, res, () => calls++);
  assert.equal(headers['X-Frame-Options'], 'DENY');
  assert.equal(headers['Cache-Control'], 'no-store');
  assert.match(headers['Permissions-Policy'], /camera=\(\)/);
  assert.equal(headers['X-Request-Id'], req.requestId);
  assert.equal(calls, 2);
});
test('cross origin mutations are rejected without blocking safe requests', () => {
  const guard = enforceMutationOrigin('https://client.example');
  let calls = 0; let status;
  const res = { status(code) { status = code; return this; }, json() {} };
  guard({ method: 'POST', headers: { origin: 'https://other.example' } }, res, () => calls++);
  assert.equal(status, 403);
  guard({ method: 'GET', headers: { origin: 'https://other.example' } }, res, () => calls++);
  guard({ method: 'POST', headers: { origin: 'https://client.example' } }, res, () => calls++);
  guard({ method: 'POST', headers: {} }, res, () => calls++);
  assert.equal(calls, 3);
});
