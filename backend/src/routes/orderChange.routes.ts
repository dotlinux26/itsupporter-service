import { Router } from 'express';
import { authenticate } from '../middleware/auth.js';
import { strictRateLimiter } from '../middleware/rateLimit.js';
import { orderChangePostGuard } from '../middleware/orderChangePostGuard.js';
import { createOrderChangeHandler, listOrderChangesHandler, orderChangeSlotsHandler, reviewOrderChangeHandler } from '../controllers/orderChangeController.js';

const router = Router();
router.get('/:id/change-requests', authenticate, listOrderChangesHandler);
router.get('/:id/change-slots', authenticate, orderChangeSlotsHandler);
router.post('/:id/change-requests', authenticate, orderChangePostGuard, strictRateLimiter, createOrderChangeHandler);
router.post('/:id/change-requests/:requestId/review', authenticate, orderChangePostGuard, strictRateLimiter, reviewOrderChangeHandler);
export default router;
