import test from 'node:test';
import assert from 'node:assert/strict';
import { adminQueryError, safeSortColumn } from '../utils/adminQuery.js';
import { validateEmailFormat } from '../middleware/validationMiddleware.js';
test('admin queries reject repeated and oversized values', () => {
  assert.equal(adminQueryError({ search: 'student', page: '2' }), null);
  assert.ok(adminQueryError({ search: ['a', 'b'] }));
  assert.ok(adminQueryError({ search: 'a'.repeat(201) }));
});
test('sort column resolution ignores inherited keys', () => {
  assert.equal(safeSortColumn({ name: 'u.name' }, 'name', 'fallback'), 'u.name');
  assert.equal(safeSortColumn({ name: 'u.name' }, 'constructor', 'fallback'), 'fallback');
});
test('admin email validation limits address length', () => {
  assert.equal(validateEmailFormat('person@example.com'), true);
  assert.equal(validateEmailFormat('a'.repeat(255) + '@example.com'), false);
});
