import { boundedText, optionalScore } from './workflowValidation.js';

export function placementRecordError({ trainingRequired, aptitudeScore, mockInterviewScore, remarks }) {
  if (typeof trainingRequired !== 'boolean') return 'Training required must be a boolean.';
  if (!optionalScore(aptitudeScore, 0, 100) || !optionalScore(mockInterviewScore, 0, 100)) return 'Scores must be between 0 and 100.';
  if (!boundedText(remarks, 0, 4000)) return 'Remarks must contain at most 4000 characters.';
  return null;
}

export function placementFilterError({ departmentId, status, search, readinessRange, trainingRequired }) {
  if (!boundedText(departmentId, 1, 128) || !boundedText(search, 0, 200)) return 'Invalid department or search.';
  if (!['ALL', 'NOT_STARTED', 'IN_TRAINING', 'MOCK_INTERVIEWS', 'PLACEMENT_READY', 'PLACED', 'TRAINING_REQUIRED'].includes(status)) return 'Invalid preparation filter.';
  if (!['ALL', 'LOW', 'MEDIUM', 'HIGH'].includes(readinessRange) || !['ALL', 'YES', 'NO'].includes(trainingRequired)) return 'Invalid readiness or training filter.';
  return null;
}

export function normalizedScore(value) {
  return value == null || value === '' ? null : Number(value);
}
