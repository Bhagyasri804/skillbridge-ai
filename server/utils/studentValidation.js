import { CAREER_MAP, SKILL_MAP } from './careerEngine.js';

export function profileError(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return 'Profile must be an object.';
  const limits = { name: 120, college: 200, degree: 120, bio: 2000, graduationYear: 4 };
  for (const [field, max] of Object.entries(limits)) {
    if (body[field] !== undefined && (typeof body[field] !== 'string' || body[field].length > max)) {
      return `${field} must be text of at most ${max} characters.`;
    }
  }
  if (body.graduationYear && !/^\d{4}$/.test(body.graduationYear)) return 'Graduation year must have four digits.';
  if (body.shareWithRecruiters !== undefined && typeof body.shareWithRecruiters !== 'boolean') return 'Recruiter consent must be a boolean.';
  return null;
}
