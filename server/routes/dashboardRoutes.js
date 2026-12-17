const express = require('express');
const router = express.Router();
const {
  getDashboardStats,
  getDashboardBookings,
  getRevenueChart,
  getPopularGames
} = require('../controllers/dashboardController');
const { protect, adminOnly, requirePermission } = require('../middleware/authMiddleware');

router.get('/stats', protect, requirePermission('dashboard'), getDashboardStats);
router.get('/bookings', protect, requirePermission('dashboard'), getDashboardBookings);
router.get('/revenue', protect, adminOnly, getRevenueChart);
router.get('/popular-games', protect, requirePermission('dashboard'), getPopularGames);

module.exports = router;
