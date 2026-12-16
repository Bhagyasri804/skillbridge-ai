// Controllers consume named fields rather than top-level JSON arrays or primitives.
export function requireObjectBody(req, res, next) {
  if (!['POST', 'PUT', 'PATCH'].includes(req.method)) return next();
  if (req.body === undefined) {
    req.body = {};
    return next();
  }
  if (req.body === null || typeof req.body !== 'object' || Array.isArray(req.body)) {
    return res.status(400).json({ success: false, message: 'Request body must be an object.' });
  }
  return next();
}
