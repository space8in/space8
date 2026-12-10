const express = require('express');
const router = express.Router();
const {
  getCustomers,
  getCustomerDetails,
  toggleCustomerStatus
} = require('../controllers/customerController');
const { protect, requirePermission } = require('../middleware/authMiddleware');

router.get('/admin', protect, requirePermission('customers'), getCustomers);
router.get('/admin/:id', protect, requirePermission('customers'), getCustomerDetails);
router.patch('/admin/:id/status', protect, requirePermission('customers'), toggleCustomerStatus);

module.exports = router;
