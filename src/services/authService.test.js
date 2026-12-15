import test from 'node:test';
import assert from 'node:assert/strict';
import { authService } from './authService.js';

test('registration handles successful, non-JSON, and unavailable API responses', async () => {
  const originalFetch = globalThis.fetch;

  try {
    let request;
    globalThis.fetch = async (url, options) => {
      request = { url, options };
      return new Response(JSON.stringify({
        success: true,
        message: 'Registration successful.',
        user: { id: 'student-1', role: 'STUDENT' }
      }), {
        status: 201,
        headers: { 'Content-Type': 'application/json; charset=utf-8' }
      });
    };

    const result = await authService.register({
      name: 'Student Example',
      email: 'student@example.com',
      password: 'secret123',
      confirmPassword: 'secret123'
    });
    assert.equal(result.user.role, 'STUDENT');
    assert.equal(request.url, '/api/auth/register');
    assert.equal(request.options.credentials, 'include');

    globalThis.fetch = async () => new Response(JSON.stringify({
      success: false,
      message: 'An account with this email address already exists.'
    }), {
      status: 409,
      headers: { 'Content-Type': 'application/json; charset=utf-8' }
    });
    await assert.rejects(
      authService.register({ name: 'Student Example', email: 'student@example.com', password: 'secret123' }),
      /already exists/i
    );

    globalThis.fetch = async () => new Response('<html>Bad Gateway</html>', {
      status: 502,
      headers: { 'Content-Type': 'text/html' }
    });
    await assert.rejects(
      authService.register({ name: 'Student Example', email: 'student@example.com', password: 'secret123' }),
      /unexpected response \(HTTP 502\)/i
    );

    globalThis.fetch = async () => new Response('', {
      status: 201,
      headers: { 'Content-Type': 'application/json' }
    });
    await assert.rejects(
      authService.register({ name: 'Student Example', email: 'student@example.com', password: 'secret123' }),
      /invalid response/i
    );

    globalThis.fetch = async () => {
      throw new TypeError('fetch failed');
    };
    await assert.rejects(
      authService.register({ name: 'Student Example', email: 'student@example.com', password: 'secret123' }),
      /Unable to connect to the registration service/i
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});
