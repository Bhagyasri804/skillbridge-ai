import test from 'node:test';
import assert from 'node:assert/strict';
import { organizationError, optionalText } from '../utils/organizationValidation.js';

test('organization metadata validates optional values', () => {
  assert.equal(organizationError({ name: 'College', code: '', location: null }), null);
  for (const changes of [{ name: 'a' }, { code: 123 }, { code: 'a'.repeat(41) }, { location: [] }, { location: 'a'.repeat(201) }]) assert.ok(organizationError({ name: 'College', ...changes }));
  assert.equal(optionalText('  '), null);
  assert.equal(optionalText(' ABC '), 'ABC');
});
