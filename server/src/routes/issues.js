import { Router } from 'express';
import { checkId, revision, validateWrite } from '../middleware/validation.js';
import * as issues from '../controllers/issues.js';

const router = Router();
router.param('id', checkId);
router.get('/', issues.list);
router.get('/stats', issues.stats);
router.get('/:id', issues.detail);
router.post('/', validateWrite, issues.create);
router.patch('/:id', revision, validateWrite, issues.update);
router.delete('/:id', revision, issues.remove);

export default router;
