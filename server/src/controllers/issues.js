import { createHash } from 'node:crypto';
import Issue from '../models/Issue.js';
import { applyChanges, listOptions } from '../middleware/validation.js';
import { ApiError } from '../middleware/errors.js';



export async function create(req, res) {
  const submissionKey = req.get('Idempotency-Key');
  if (!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(submissionKey ?? '')) {
    throw new ApiError(400, 'BAD_REQUEST', 'Expected a lowercase UUID Idempotency-Key');
  }
  const issue = new Issue({ submissionKey });
  applyChanges(issue, req.body);
  await issue.validate();
  const values = Object.keys(req.body).concat('status').sort();
  const normalized = Object.fromEntries(values.map(key => [key, issue.get(key)]));
  issue.submissionHash = createHash('sha256').update(JSON.stringify(normalized)).digest('hex');
  try {
    await issue.save();
  } catch (error) {
    if (error.code !== 11000 || !error.keyPattern?.submissionKey) throw error;
    const saved = await Issue.findOne({ submissionKey }).select('+submissionHash');
    if (!saved || saved.submissionHash !== issue.submissionHash) {
      throw new ApiError(409, 'KEY_CONFLICT', 'Submission key already used. Check the issue list.');
    }
    return res.json({ issue: saved });
  }
  res.status(201).json({ issue });
}

export async function update(req, res) {
  const issue = await Issue.findById(req.params.id);
  if (!issue) throw new ApiError(404, 'NOT_FOUND', 'Issue not found');
  if (issue.revision !== req.expectedRevision) {
    throw new ApiError(409, 'CONFLICT', 'Reload the issue before editing');
  }
  applyChanges(issue, req.body);
  if (issue.isModified()) await issue.save();
  res.json({ issue });
}

export async function list(req, res) {
  const { filter, page, limit } = listOptions(req.query);
  const [issues, total] = await Promise.all([
    Issue.find(filter).sort({ updatedAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    Issue.countDocuments(filter)
  ]);
  res.json({ issues, total, page, limit });
}

export async function detail(req, res) {
  const issue = await Issue.findById(req.params.id).lean();
  if (!issue) throw new ApiError(404, 'NOT_FOUND', 'Issue not found');
  res.json({ issue });
}

export async function remove(req, res) {
  const _id = req.params.id;
  const result = await Issue.deleteOne({ _id, revision: req.expectedRevision });
  if (result.deletedCount) return res.status(204).end();
  if (await Issue.exists({ _id })) throw new ApiError(409, 'CONFLICT', 'Reload before deleting');
  throw new ApiError(404, 'NOT_FOUND', 'Issue not found');
}

export async function stats(req, res) {
  const rows = await Issue.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]);
  const counts = Object.fromEntries(rows.map(row => [row._id, row.count]));
  res.json({
    total: rows.reduce((sum, row) => sum + row.count, 0),
    open: counts.Open ?? 0,
    inProgress: counts['In Progress'] ?? 0,
    resolved: counts.Resolved ?? 0
  });
}
