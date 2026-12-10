const express = require('express');
const router = express.Router();
const {
  getOffers,
  validateCoupon,
  getAdminOffers,
  createOffer,
  updateOffer,
  deleteOffer
} = require('../controllers/offerController');
const { protect, requirePermission } = require('../middleware/authMiddleware');

router.get('/', getOffers);
router.post('/validate', validateCoupon);

router.get('/admin', protect, requirePermission('offers'), getAdminOffers);
router.post('/admin', protect, requirePermission('offers'), createOffer);
router.put('/admin/:id', protect, requirePermission('offers'), updateOffer);
router.delete('/admin/:id', protect, requirePermission('offers'), deleteOffer);

module.exports = router;
