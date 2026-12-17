const express = require('express');
const router = express.Router();
const {
  createBooking,
  getMyBookings,
  getBookingByIdentifier,
  cancelBooking,
  rescheduleBooking,
  getAdminBookings,
  getAdminRecentAlerts,
  createAdminBooking,
  updateAdminBookingStatus,
  exportBookingsCSV,
  getLatestBooking,
  getActiveSessions,
  startSessionTimer,
  extendSessionTimer,
  completeSessionTimer,
  acknowledgeTimeEnded
} = require('../controllers/bookingController');
const { protect, optionalAuth, requirePermission } = require('../middleware/authMiddleware');
const { bookingLimiter } = require('../middleware/rateLimiter');
const { validateBookingCreation } = require('../validators/bookingValidator');

// Admin & Permitted Staff Bookings (placed before :identifier route to avoid ambiguity)
router.get('/admin/list', protect, requirePermission('bookings', 'calendar'), getAdminBookings);
router.get('/admin/alerts', protect, requirePermission('bookings', 'dashboard', 'calendar'), getAdminRecentAlerts);
router.get('/admin/export/csv', protect, requirePermission('bookings'), exportBookingsCSV);
router.post('/admin/create', protect, requirePermission('bookings'), createAdminBooking);
router.patch('/admin/:id/status', protect, requirePermission('bookings'), updateAdminBookingStatus);

// Customer & Guest Booking Endpoints (login optional)
router.post('/', bookingLimiter, optionalAuth, validateBookingCreation, createBooking);
router.post('/lookup', bookingLimiter, require('../controllers/bookingController').lookupBookingsByPhone);
router.get('/my', protect, getMyBookings);
router.get('/latest', protect, getLatestBooking);
router.get('/active-sessions', protect, getActiveSessions);

// Session Timers & Notifications
router.patch('/:id/session/start', protect, requirePermission('bookings'), startSessionTimer);
router.patch('/:id/session/extend', protect, requirePermission('bookings'), extendSessionTimer);
router.patch('/:id/session/complete', protect, requirePermission('bookings'), completeSessionTimer);
router.patch('/:id/session/acknowledge', protect, acknowledgeTimeEnded);

// Identifier lookup & Customer/Guest self-service booking management
router.get('/:identifier', optionalAuth, getBookingByIdentifier);
router.patch('/:id/reschedule', optionalAuth, rescheduleBooking);
router.patch('/:id/cancel', optionalAuth, cancelBooking);

module.exports = router;
