import { CAREER_MAP, SKILL_MAP } from './careerEngine.js';
import { boundedText, optionalScore } from './workflowValidation.js';

export function candidateFilterError({ search, skills, career, minReadiness, shortlistedOnly }) {
  if (!boundedText(search, 0, 200)) return 'Invalid search.';
  if (!boundedText(skills, 0, 500) || skills.split(',').map(s => s.trim()).filter(Boolean).some(id => !SKILL_MAP.has(id))) return 'Invalid skills filter.';
  if (career !== 'ALL' && !CAREER_MAP.has(career)) return 'Invalid career filter.';
  if (!optionalScore(minReadiness, 0, 100)) return 'Invalid readiness filter.';
  if (!['true', 'false'].includes(shortlistedOnly)) return 'Invalid shortlist filter.';
  return null;
}
