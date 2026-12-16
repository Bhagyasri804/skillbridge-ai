import test from 'node:test';
import assert from 'node:assert/strict';
import { requireObjectBody } from '../middleware/requestBody.js';
import { validateRegister, validateLogin } from '../middleware/validationMiddleware.js';

function invoke(fn, body, method = 'POST') {
  const req = { body, method };
  let status = 200, called = false;
  const res = { status(code) { status = code; return this; }, json() {} };
  fn(req, res, () => { called = true; });
  return { status, called, body: req.body };
}
test('mutation bodies must be objects but empty requests remain supported', () => {
  for (const value of [[], null, 5, 'text']) assert.equal(invoke(requireObjectBody, value).status, 400);
  assert.deepEqual(invoke(requireObjectBody, undefined).body, {});
  assert.equal(invoke(requireObjectBody, {}).called, true);
  assert.equal(invoke(requireObjectBody, undefined, 'GET').called, true);
});
test('registration validates invitation format and login bounds email length', () => {
  const valid = { name: 'Student', email: 'a@example.com', password: 'secret123' };
  assert.equal(invoke(validateRegister, { ...valid, inviteToken: 'a'.repeat(48) }).called, true);
  assert.equal(invoke(validateRegister, { ...valid, inviteToken: [] }).status, 400);
  assert.equal(invoke(validateRegister, { ...valid, inviteToken: 'bad' }).status, 400);
  assert.equal(invoke(validateLogin, { ...valid, email: 'a'.repeat(250) + '@example.com' }).status, 400);
});
