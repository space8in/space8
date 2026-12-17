const express = require('express');
const router = express.Router();
const { getAvailability, calculatePrice } = require('../controllers/availabilityController');
const { optionalAuth } = require('../middleware/authMiddleware');

router.get('/', getAvailability);
router.post('/calculate-price', optionalAuth, calculatePrice);

module.exports = router;

