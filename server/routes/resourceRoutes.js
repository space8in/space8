const express = require('express');
const router = express.Router();
const {
  getGameResources,
  getAdminResources,
  createResource,
  updateResource,
  deleteResource,
  addMaintenanceBlock,
  removeMaintenanceBlock
} = require('../controllers/resourceController');
const { protect, requirePermission } = require('../middleware/authMiddleware');

// Public
router.get('/game/:gameId', getGameResources);

// Admin & Permitted Staff
router.get('/admin/all', protect, requirePermission('resources', 'bookings', 'calendar'), getAdminResources);
router.post('/admin', protect, requirePermission('resources'), createResource);
router.put('/admin/:id', protect, requirePermission('resources'), updateResource);
router.delete('/admin/:id', protect, requirePermission('resources'), deleteResource);
router.post('/admin/:id/maintenance', protect, requirePermission('resources'), addMaintenanceBlock);
router.delete('/admin/:id/maintenance/:maintenanceId', protect, requirePermission('resources'), removeMaintenanceBlock);

module.exports = router;
