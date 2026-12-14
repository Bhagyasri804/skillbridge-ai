import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sb-login-role-test-'));
const tempDbPath = path.join(tempDir, 'login-role.db');
process.env.NODE_ENV = 'test';
process.env.DATABASE_PATH = tempDbPath;
process.env.JWT_SECRET = crypto.randomBytes(32).toString('hex');

const { default: createApp } = await import('../app.js');
const { default: UserModel } = await import('../models/userModel.js');
const { closeDatabase } = await import('../db/connection.js');
const { ROLES } = await import('../utils/authConfig.js');

let server;
let baseUrl;

function createSessionClient() {
  let cookieHeader = '';

  return {
    async request(method, urlPath, body = undefined) {
      const headers = {};
      if (cookieHeader) headers.Cookie = cookieHeader;
      if (body !== undefined) headers['Content-Type'] = 'application/json';

      const res = await fetch(`${baseUrl}${urlPath}`, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined
      });

      const setCookie = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
      if (setCookie.length > 0) {
        const tokenCookie = setCookie.find((c) => c.startsWith('token='));
        if (tokenCookie) {
          const val = tokenCookie.split(';')[0];
          cookieHeader = val === 'token=' ? '' : val;
        }
      }

      const contentType = res.headers.get('content-type') || '';
      const data = contentType.includes('application/json') ? await res.json() : await res.text();
      return { status: res.status, data };
    }
  };
}

test.before(async () => {
  const app = createApp();
  server = http.createServer(app);
  await new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  closeDatabase();
  fs.rmSync(tempDir, { recursive: true, force: true });
});

test('Login role verification enforces actual database role and blocks mismatches', async () => {
  const password = 'strongPassword123';
  const hash = await bcrypt.hash(password, 10);

  const accounts = [
    { role: ROLES.STUDENT, email: 'student@rolecheck.test', name: 'Student User' },
    { role: ROLES.MENTOR, email: 'mentor@rolecheck.test', name: 'Mentor User' },
    { role: ROLES.RECRUITER, email: 'recruiter@rolecheck.test', name: 'Recruiter User' },
    { role: ROLES.ADMIN, email: 'admin@rolecheck.test', name: 'Admin User' },
    { role: ROLES.PLACEMENT_OFFICER, email: 'officer@rolecheck.test', name: 'Officer User' }
  ];

  for (const acc of accounts) {
    UserModel.create({
      name: acc.name,
      email: acc.email,
      password_hash: hash,
      role: acc.role
    });
  }

  for (const acc of accounts) {
    const client = createSessionClient();

    // 1. Selecting a different role must fail with 403 and must NOT issue a session cookie
    const wrongRole = acc.role === ROLES.ADMIN ? ROLES.STUDENT : ROLES.ADMIN;
    const mismatchRes = await client.request('POST', '/api/auth/login', {
      email: acc.email,
      password,
      role: wrongRole
    });
    assert.equal(mismatchRes.status, 403);
    assert.match(mismatchRes.data.message, /registered as/i);

    const meAfterMismatch = await client.request('GET', '/api/auth/me');
    assert.equal(meAfterMismatch.status, 401, 'Mismatch login must not establish a session');

    // 2. Selecting an invalid role string must fail with 400
    const invalidRoleRes = await client.request('POST', '/api/auth/login', {
      email: acc.email,
      password,
      role: 'SUPERUSER'
    });
    assert.equal(invalidRoleRes.status, 400);

    // 3. Selecting the matching role must succeed with 200 and return the actual role
    const okRes = await client.request('POST', '/api/auth/login', {
      email: acc.email,
      password,
      role: acc.role
    });
    assert.equal(okRes.status, 200);
    assert.equal(okRes.data.user.role, acc.role);
    assert.equal(okRes.data.user.password_hash, undefined);
  }
});
