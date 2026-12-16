import { VALID_ROLES } from './authConfig.js';
import { boundedText } from './workflowValidation.js';

export function adminQueryError(query) {
  for (const field of ['search', 'role', 'status', 'sortBy', 'sortOrder', 'page', 'pageSize']) {
    if (query[field] !== undefined && !boundedText(query[field], 0, field === 'search' ? 200 : 64)) return `Invalid ${field}.`;
  }
  const choices = {
    role: ['ALL', ...VALID_ROLES],
    status: ['ALL', 'ACTIVE', 'INACTIVE'],
    sortBy: ['name', 'email', 'role', 'is_active', 'created_at', 'last_login_at'],
    sortOrder: ['ASC', 'DESC', 'asc', 'desc']
  };
  for (const [field, allowed] of Object.entries(choices)) {
    if (query[field] !== undefined && !allowed.includes(query[field])) return `Invalid ${field}.`;
  }
  for (const field of ['page', 'pageSize']) {
    if (query[field] !== undefined && (!/^\d+$/.test(query[field]) || !Number.isSafeInteger(Number(query[field])) || Number(query[field]) < 1)) return `Invalid ${field}.`;
  }
  return null;
}

export function literalSearchPattern(value) {
  return `%${value.trim().toLowerCase().replace(/[!%_]/g, char => `!${char}`)}%`;
}

export function safeSortColumn(columns, key, fallback) {
  return Object.hasOwn(columns, key) ? columns[key] : fallback;
}
