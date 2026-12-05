import { Router } from 'express';
import { authenticate, requireRole } from '../middleware/auth.js';
import { bookingRateLimiter, bookingCooldownLimiter, strictRateLimiter } from '../middleware/rateLimit.js';
import {
  acceptBookingInvitationHandler,
  createBookingHandler,
  createBookingInvitationHandler,
  getOrderDetailHandler,
  getBookingInvitationHandler,
  listBookingInvitationsHandler,
  listMyOrdersHandler,
  getOrderTimelineHandler,
  revokeBookingInvitationHandler,
  rotateBookingInvitationHandler,
  technicianConfirmHandler,
  technicianStartHandler,
  technicianCompleteHandler,
} from '../controllers/orderController.js';

const router = Router();

router.post('/invitations/resolve', strictRateLimiter, getBookingInvitationHandler);
router.post('/invitations/accept', authenticate, requireRole('GUEST'), bookingCooldownLimiter, bookingRateLimiter, acceptBookingInvitationHandler);
router.post('/invitations', authenticate, requireRole('TECHNICIAN'), bookingRateLimiter, createBookingInvitationHandler);
router.get('/invitations', authenticate, requireRole('TECHNICIAN'), strictRateLimiter, listBookingInvitationsHandler);
router.post('/invitations/:id/revoke', authenticate, requireRole('TECHNICIAN'), strictRateLimiter, revokeBookingInvitationHandler);
router.post('/invitations/:id/rotate', authenticate, requireRole('TECHNICIAN'), strictRateLimiter, rotateBookingInvitationHandler);
router.post('/', authenticate, bookingCooldownLimiter, bookingRateLimiter, createBookingHandler);
router.get('/', authenticate, listMyOrdersHandler);
router.get('/:id', authenticate, getOrderDetailHandler);
router.get('/:id/timeline', authenticate, getOrderTimelineHandler);

router.post('/:id/confirm', authenticate, requireRole('TECHNICIAN'), technicianConfirmHandler);
router.post('/:id/start', authenticate, requireRole('TECHNICIAN'), technicianStartHandler);
router.post('/:id/complete', authenticate, requireRole('TECHNICIAN'), technicianCompleteHandler);

export default router;