import { createAttemptWindow } from '../utils/attemptWindow.js';

export function authThrottle(options) {
  const consume = createAttemptWindow(options);
  return (req, res, next) => {
    const result = consume(req.ip || req.socket?.remoteAddress || 'unknown');
    if (result.allowed) return next();
    res.setHeader('Retry-After', String(result.retryAfter));
    return res.status(429).json({ success: false, message: 'Too many attempts. Try again later.' });
  };
}
