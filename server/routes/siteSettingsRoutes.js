const express = require('express');
const router = express.Router();
const { getSettings, updateSettings } = require('../controllers/siteSettingsController');
const { protect, requirePermission } = require('../middleware/authMiddleware');

router.get('/', getSettings);
router.put('/admin', protect, requirePermission('content'), updateSettings);

module.exports = router;
