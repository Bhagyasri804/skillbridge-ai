import { boundedText } from './workflowValidation.js';

export function assignmentError({ mentorId, studentId, notes = '' }) {
  if (!boundedText(mentorId, 1, 128) || !boundedText(studentId, 1, 128)) return 'Valid mentor and student IDs are required.';
  if (mentorId === studentId) return 'Mentor and student must be different accounts.';
  if (!boundedText(notes, 0, 4000)) return 'Notes must contain at most 4000 characters.';
  return null;
}
