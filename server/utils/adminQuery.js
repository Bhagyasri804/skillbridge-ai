import { boundedText } from './workflowValidation.js';

export function adminQueryError(query) {
  for (const field of ['search', 'role', 'status', 'sortBy', 'sortOrder', 'page', 'pageSize']) {
    if (query[field] !== undefined && !boundedText(query[field], 0, field === 'search' ? 200 : 64)) return `Invalid ${field}.`;
  }
  return null;
}

export function safeSortColumn(columns, key, fallback) {
  return Object.hasOwn(columns, key) ? columns[key] : fallback;
}
