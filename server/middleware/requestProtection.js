import { randomUUID } from 'node:crypto';

export function securityHeaders(req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Cache-Control', 'no-store');
  next();
}

export function enforceMutationOrigin(allowedOrigin) {
  return (req, res, next) => {
    const origin = req.headers.origin;
    const safe = ['GET', 'HEAD', 'OPTIONS'].includes(req.method);
    if (!safe && origin && origin !== allowedOrigin) {
      return res.status(403).json({ success: false, message: 'Request origin is not allowed.' });
    }
    next();
  };
}

export function requestIdentity(req, res, next) {
  req.requestId = randomUUID();
  res.setHeader('X-Request-Id', req.requestId);
  next();
}
