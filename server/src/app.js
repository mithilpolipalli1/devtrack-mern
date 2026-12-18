import express from 'express';
import issues from './routes/issues.js';
import { errors, ApiError } from './middleware/errors.js';

export const app = express();
app.set('etag', false);
app.get('/api/health', (req, res) => res.json({ status: 'ok', scope: 'process' }));
app.use('/api/issues', express.json({ strict: false, limit: '128kb' }), issues);
app.use(() => { throw new ApiError(404, 'NOT_FOUND', 'Route not found'); });
app.use(errors);
