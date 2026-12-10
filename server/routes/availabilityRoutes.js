const express = require('express');
const router = express.Router();
const { getAvailability, calculatePrice } = require('../controllers/availabilityController');

router.get('/', getAvailability);
router.post('/calculate-price', calculatePrice);

module.exports = router;

