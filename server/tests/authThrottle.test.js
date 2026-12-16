import test from 'node:test';
import assert from 'node:assert/strict';
import { createAttemptWindow } from '../utils/attemptWindow.js';
import { authThrottle } from '../middleware/authThrottle.js';
test('attempt windows expire and isolate clients', () => {
  let time = 0;
  const consume = createAttemptWindow({ limit: 2, windowMs: 1000, maxKeys: 2, now: () => time });
  assert.equal(consume('a').allowed, true);
  assert.equal(consume('a').remaining, 0);
  assert.equal(consume('a').allowed, false);
  assert.equal(consume('b').allowed, true);
  assert.equal(consume('c').allowed, false);
  time = 1000;
  assert.equal(consume('c').allowed, true);
});
test('middleware sends retry guidance when exhausted', () => {
  const guard = authThrottle({ limit: 1, windowMs: 1000 });
  const headers = {}; let status; let calls = 0;
  const res = { setHeader: (k,v) => headers[k]=v, status: n => {status=n; return res;}, json: () => {} };
  guard({ip:'a'}, res, () => calls++);
  guard({ip:'a'}, res, () => calls++);
  assert.equal(calls, 1); assert.equal(status, 429); assert.equal(headers['Retry-After'], '1');
});

test('capacity retry follows earliest expiration and rejects invalid settings', () => {
  let time = 0;
  assert.throws(() => createAttemptWindow({limit:0,windowMs:1000}), RangeError);
  const consume = createAttemptWindow({limit:1,windowMs:10000,maxKeys:2,now:()=>time});
  consume('a'); time=5000; consume('b'); time=9000;
  assert.equal(consume('c').retryAfter, 1);
  time=10000; assert.equal(consume('c').allowed,true);
});
