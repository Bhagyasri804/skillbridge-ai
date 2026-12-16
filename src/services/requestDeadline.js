export function requestDeadline(signal, timeoutMs) {
  if (timeoutMs == null) return { signal, timedOut: () => false, dispose() {} };
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0 || timeoutMs > 300000) throw new RangeError('Invalid request timeout');
  const controller = new AbortController();
  let expired = false;
  const abort = () => controller.abort(signal.reason);
  if (signal?.aborted) abort();
  else signal?.addEventListener('abort', abort, { once: true });
  const timer = setTimeout(() => { expired = true; controller.abort(new DOMException('Request timed out', 'TimeoutError')); }, timeoutMs);
  return { signal: controller.signal, timedOut: () => expired, dispose() { clearTimeout(timer); signal?.removeEventListener('abort', abort); } };
}
