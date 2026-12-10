const express = require('express');
const router = express.Router();
const {
  getGames,
  getGameBySlug,
  getAdminGames,
  createGame,
  updateGame,
  deleteGame,
  toggleGameStatus
} = require('../controllers/gameController');
const { protect, requirePermission } = require('../middleware/authMiddleware');

// Public routes
router.get('/', getGames);
router.get('/slug/:slug', getGameBySlug);

// Admin & Permitted Staff routes
router.get('/admin/all', protect, requirePermission('games', 'bookings', 'calendar', 'resources'), getAdminGames);
router.post('/admin', protect, requirePermission('games'), createGame);
router.put('/admin/:id', protect, requirePermission('games'), updateGame);
router.delete('/admin/:id', protect, requirePermission('games'), deleteGame);
router.patch('/admin/:id/status', protect, requirePermission('games'), toggleGameStatus);

module.exports = router;
