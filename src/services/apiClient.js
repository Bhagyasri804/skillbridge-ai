/**
 * Shared HTTP API client for SkillBridge AI backend.
 * Always sends credentials ('include') for HTTP-only JWT cookie authentication.
 */

import { requestDeadline } from './requestDeadline.js';

export class ApiError extends Error {
  constructor(message, response = null, cause = undefined) {
    super(message, { cause });
    this.name = 'ApiError';
    this.status = response?.status ?? null;
    this.requestId = response?.headers.get('x-request-id') ?? null;
    const retry = response?.headers.get('retry-after');
    this.retryAfter = retry && /^\d+$/.test(retry) ? Number(retry) : null;
  }
}

export async function apiRequest(url, options = {}) {
  const deadline = requestDeadline(options.signal, options.timeoutMs);
  try {
    return await performRequest(url, { ...options, signal: deadline.signal });
  } catch (error) {
    if (deadline.timedOut()) throw new ApiError('Request timed out. Please try again.', null, error);
    throw error;
  } finally { deadline.dispose(); }
}

async function performRequest(url, options) {
  const { method = 'GET', body, headers = {}, signal } = options;

  const config = {
    method,
    credentials: 'include',
    signal,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...headers
    }
  };

  if (body !== undefined) {
    config.body = typeof body === 'string' ? body : JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(url, config);
  } catch (error) {
    if (signal?.aborted || error?.name === 'AbortError') throw error;
    throw new ApiError('Unable to reach the server. Check your connection and try again.', null, error);
  }
  const contentType = (response.headers.get('content-type') || '').toLowerCase();
  if (response.status === 204 || response.status === 205 || method.toUpperCase() === 'HEAD') {
    if (!response.ok) throw new ApiError(`Request failed with status ${response.status}`, response);
    return null;
  }

  if (contentType.includes('application/json') || contentType.includes('+json')) {
    let data;
    try { data = await response.json(); } catch (error) {
      if (signal?.aborted || error?.name === 'AbortError') throw error;
      throw new ApiError('Server returned invalid JSON.', response);
    }
    if (!response.ok) {
      throw new ApiError(typeof data?.message === 'string' && data.message ? data.message : `Request failed with status ${response.status}`, response);
    }
    return data;
  }

  const text = await response.text();
  if (!response.ok) {
    throw new ApiError(`Request failed with status ${response.status}`, response);
  }
  return text;
}
