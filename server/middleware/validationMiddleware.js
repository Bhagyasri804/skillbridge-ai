import { VALID_ROLES } from '../utils/authConfig.js';

const EMAIL_REGEX = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;

export function validateRegister(req, res, next) {
  const { name, email, password, confirmPassword, inviteToken } = req.body || {};

  if (!name || typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 120) {
    return res.status(400).json({
      success: false,
      message: 'Full Name must contain 2 to 120 characters.'
    });
  }

  if (!email || typeof email !== 'string' || email.trim().length > 254 || !EMAIL_REGEX.test(email.trim())) {
    return res.status(400).json({
      success: false,
      message: 'Please provide a valid email address.'
    });
  }

  if (!password || typeof password !== 'string' || password.length < 6) {
    return res.status(400).json({
      success: false,
      message: 'Password must be at least 6 characters long.'
    });
  }

  if (Buffer.byteLength(password, 'utf8') > 72) {
    return res.status(400).json({ success: false, message: 'Password must not exceed 72 UTF-8 bytes.' });
  }

  if (inviteToken != null && inviteToken !== '' && (typeof inviteToken !== 'string' || !/^[a-f0-9]{48}$/i.test(inviteToken.trim()))) {
    return res.status(400).json({ success: false, message: 'Invalid invitation token format.' });
  }

  if (confirmPassword !== undefined && password !== confirmPassword) {
    return res.status(400).json({
      success: false,
      message: 'Passwords do not match.'
    });
  }

  next();
}

export function validateLogin(req, res, next) {
  const { email, password } = req.body || {};

  if (!email || typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
    return res.status(400).json({
      success: false,
      message: 'Please provide a valid email address.'
    });
  }

  if (!password || typeof password !== 'string' || password.length === 0 || Buffer.byteLength(password, 'utf8') > 72) {
    return res.status(400).json({
      success: false,
      message: 'Password is required and must not exceed 72 UTF-8 bytes.'
    });
  }

  next();
}

export function validateRoleValue(role) {
  return typeof role === 'string' && VALID_ROLES.includes(role);
}

export function validateEmailFormat(email) {
  return typeof email === 'string' && email.trim().length <= 254 && EMAIL_REGEX.test(email.trim());
}
