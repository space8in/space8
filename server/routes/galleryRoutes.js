const express = require('express');
const router = express.Router();
const {
  getGallery,
  createGalleryItem,
  updateGalleryItem,
  deleteGalleryItem
} = require('../controllers/galleryController');
const { protect, requirePermission } = require('../middleware/authMiddleware');

router.get('/', getGallery);
router.post('/admin', protect, requirePermission('gallery'), createGalleryItem);
router.put('/admin/:id', protect, requirePermission('gallery'), updateGalleryItem);
router.delete('/admin/:id', protect, requirePermission('gallery'), deleteGalleryItem);

module.exports = router;
