const express = require('express');
const router = express.Router();
const {
  getBusinessHours,
  updateBusinessHours,
  addException,
  deleteException
} = require('../controllers/businessHoursController');
const { protect, requirePermission } = require('../middleware/authMiddleware');

router.get('/', getBusinessHours);
router.put('/admin', protect, requirePermission('hours'), updateBusinessHours);
router.post('/admin/exceptions', protect, requirePermission('hours'), addException);
router.delete('/admin/exceptions/:id', protect, requirePermission('hours'), deleteException);

module.exports = router;
