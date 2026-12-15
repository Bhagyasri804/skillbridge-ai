import { boundedText, optionalScore } from './workflowValidation.js';

export function placementRecordError({ trainingRequired, aptitudeScore, mockInterviewScore, remarks }) {
  if (typeof trainingRequired !== 'boolean') return 'Training required must be a boolean.';
  if (!optionalScore(aptitudeScore, 0, 100) || !optionalScore(mockInterviewScore, 0, 100)) return 'Scores must be between 0 and 100.';
  if (!boundedText(remarks, 0, 4000)) return 'Remarks must contain at most 4000 characters.';
  return null;
}

export function normalizedScore(value) {
  return value == null || value === '' ? null : Number(value);
}
