import test from 'node:test';
import assert from 'node:assert/strict';
import { adminService, mentorService, placementService } from './roleServices.js';
import { querySuffix } from './queryParams.js';

test('filters preserve false, zero and repeated values', () => {
  assert.equal(querySuffix({ empty: '', absent: null, active: false, page: 0, skill: ['a', 'b'] }), '?active=false&page=0&skill=a&skill=b');
  assert.equal(placementService.exportReportUrl({ department: 'A & B' }), '/api/placement/export?department=A+%26+B');
});
test('dashboard requests encode identifiers and omit null filters', async () => {
  const original = globalThis.fetch;
  const urls = [];
  globalThis.fetch = async url => { urls.push(url); return new Response(null, { status: 204 }); };
  try {
    await adminService.listUsers({ role: null, page: 1 });
    await mentorService.getStudentDetail('a/b');
    assert.deepEqual(urls, ['/api/admin/users?page=1', '/api/mentor/students/a%2Fb']);
  } finally { globalThis.fetch = original; }
});
