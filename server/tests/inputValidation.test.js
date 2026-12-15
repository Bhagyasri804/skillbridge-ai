import test from 'node:test';
import assert from 'node:assert/strict';
import { validateLogin, validateRegister } from '../middleware/validationMiddleware.js';

function run(handler, body) {
  let result = { status: 200 };
  const res = { status(code) { result.status = code; return this; }, json(data) { result.data = data; } };
  handler({ body }, res, () => { result.next = true; });
  return result;
}
const valid = { name: 'Jane Doe', email: 'jane@example.com', password: 'secret123' };
test('registration accepts valid input', () => assert.equal(run(validateRegister, valid).next, true));
test('registration rejects oversized names and multi-byte passwords', () => {
  assert.equal(run(validateRegister, { ...valid, name: 'a'.repeat(121) }).status, 400);
  assert.equal(run(validateRegister, { ...valid, password: 'é'.repeat(37) }).status, 400);
});
test('login handles absent payload and oversized passwords', () => {
  assert.equal(run(validateLogin, undefined).status, 400);
  assert.equal(run(validateLogin, { ...valid, password: 'a'.repeat(73) }).status, 400);
  assert.equal(run(validateLogin, valid).next, true);
});
