import { boundedText } from './workflowValidation.js';

export function organizationError({ name, code, location }) {
  if (!boundedText(name, 2, 120)) return 'Name must contain 2 to 120 characters.';
  if (code != null && !boundedText(code, 0, 40)) return 'Code must contain at most 40 characters.';
  if (location != null && !boundedText(location, 0, 200)) return 'Location must contain at most 200 characters.';
  return null;
}

export function optionalText(value) {
  return value == null ? null : value.trim() || null;
}
