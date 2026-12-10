const express = require('express');
const router = express.Router();
const { getRates, updateGameRate } = require('../controllers/ratesController');
const { protect, adminOnly } = require('../middleware/authMiddleware');

router.get('/', getRates);
router.put('/admin/:gameId', protect, adminOnly, updateGameRate);

module.exports = router;

