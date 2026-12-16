import test from 'node:test';
import assert from 'node:assert/strict';
import { escapeCsvCell } from '../utils/csvExport.js';
test('CSV cells preserve commas, quotes and newlines', () => {
  assert.equal(escapeCsvCell(null), '');
  assert.equal(escapeCsvCell(0), '0');
  assert.equal(escapeCsvCell('a,b'), '"a,b"');
  assert.equal(escapeCsvCell('a"b'), '"a""b"');
  assert.equal(escapeCsvCell('a\nb'), '"a\nb"');
});
test('CSV neutralizes formulas with leading whitespace', () => {
  for (const value of ['=1+1', '  @SUM(A1)', '+1', '-1', '\tcmd']) assert.equal(escapeCsvCell(value), "'" + value);
});
