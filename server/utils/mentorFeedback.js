import { boundedText } from './workflowValidation.js';

export const FEEDBACK_STATUSES = Object.freeze(['PENDING', 'REVIEWED', 'NEEDS_REVISION']);
export const FEEDBACK_CATEGORIES = Object.freeze(['GENERAL', 'SKILL_GAP', 'ROADMAP', 'ASSESSMENT']);

export function feedbackFilterError({ studentId, reviewStatus }) {
  if (!boundedText(studentId, 1, 128)) return 'Invalid student filter.';
  if (reviewStatus !== 'ALL' && !FEEDBACK_STATUSES.includes(reviewStatus)) return 'Invalid review status filter.';
  return null;
}
