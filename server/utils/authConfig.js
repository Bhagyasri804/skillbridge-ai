import crypto from 'crypto';

export const ROLES = Object.freeze({
  STUDENT: 'STUDENT',
  ADMIN: 'ADMIN',
  MENTOR: 'MENTOR',
  RECRUITER: 'RECRUITER',
  PLACEMENT_OFFICER: 'PLACEMENT_OFFICER'
});

export const VALID_ROLES = Object.values(ROLES);

export const PRIVILEGED_ROLES = [
  ROLES.ADMIN,
  ROLES.MENTOR,
  ROLES.RECRUITER,
  ROLES.PLACEMENT_OFFICER
];

let ephemeralSecret = null;

/**
 * Returns the JWT signing secret from environment variables.
 * Never falls back to a hardcoded static string.
 * In production, JWT_SECRET is strictly required.
 * In development/test, generates a cryptographically random process-scoped secret if unset.
 */
export function getJwtSecret() {
  const envSecret = process.env.JWT_SECRET && process.env.JWT_SECRET.trim();
  if (envSecret) {
    return envSecret;
  }

  if (process.env.NODE_ENV === 'production') {
    throw new Error('FATAL: JWT_SECRET environment variable must be configured in production.');
  }

  if (!ephemeralSecret) {
    ephemeralSecret = crypto.randomBytes(64).toString('hex');
    if (process.env.NODE_ENV !== 'test') {
      console.warn(
        '[SECURITY WARNING] JWT_SECRET is not set in server/.env. Using an ephemeral random secret for this process; sessions will reset on restart.'
      );
    }
  }

  return ephemeralSecret;
}

export function getCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    path: '/'
  };
}
