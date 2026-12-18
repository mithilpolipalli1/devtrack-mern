import Issue, { diagnostics } from '../models/Issue.js';
import { ApiError } from './errors.js';

const editable = new Set(['title', 'description', 'type', 'priority', 'severity', 'status', ...diagnostics]);

export function validateWrite(req, res, next) {
  if (!req.is('application/json')) throw new ApiError(415, 'UNSUPPORTED_MEDIA_TYPE', 'Use JSON');
  const body = req.body;
  if (!body || Array.isArray(body) || typeof body !== 'object' || !Object.keys(body).length ||
      Object.keys(body).some(key => !editable.has(key) || typeof body[key] !== 'string')) {
    throw new ApiError(422, 'VALIDATION_ERROR', 'Send only editable string fields');
  }
  next();
}

export function applyChanges(issue, changes) {
  if ((changes.type ?? issue.type) === 'Task') {
    if (diagnostics.some(key => Object.hasOwn(changes, key))) {
      throw new ApiError(422, 'VALIDATION_ERROR', 'Tasks cannot include bug diagnostics');
    }
    for (const key of diagnostics) issue.set(key, undefined);
  }
  issue.set(changes);
}

export function parseSearch(query) {
  if (typeof query !== 'string' || query.length > 100) {
    throw new ApiError(400, 'BAD_REQUEST', 'Expected search text up to 100 characters');
  }
  return new RegExp(RegExp.escape(query.trim()), 'i');
}


export function checkId(req, res, next, id) {
  if (!/^[a-f\d]{24}$/i.test(id)) throw new ApiError(400, 'BAD_REQUEST', 'Invalid issue ID');
  next();
}

export function revision(req, res, next) {
  const value = req.get('X-Issue-Revision') ?? '';
  if (!/^(0|[1-9]\d*)$/.test(value) || !Number.isSafeInteger(Number(value))) {
    throw new ApiError(400, 'BAD_REQUEST', 'Expected a valid X-Issue-Revision');
  }
  req.expectedRevision = Number(value);
  next();
}

export function listOptions(query) {
  const invalid = new ApiError(400, 'BAD_REQUEST', 'Invalid list parameters');
  const filter = {};
  for (const [key, value] of Object.entries(query)) {
    if (typeof value !== 'string') throw invalid;
    if (key === 'q') {
      const pattern = parseSearch(value);
      if (value.trim()) filter.$or = [{ title: pattern }, { description: pattern }];
    } else if (['status', 'priority', 'type'].includes(key)) {
      if (!Issue.schema.path(key).enumValues.includes(value)) throw invalid;
      filter[key] = value;
    } else if (!['page', 'limit'].includes(key)) throw invalid;
  }
  function positive(value, max) {
    if (!/^[1-9]\d*$/.test(value) || Number(value) > max) throw invalid;
    return Number(value);
  }
  return { filter, page: positive(query.page ?? '1', 10000), limit: positive(query.limit ?? '20', 100) };
}
