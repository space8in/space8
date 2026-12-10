const GalleryItem = require('../models/GalleryItem');
const { pickAllowed } = require('../middleware/securityMiddleware');

const GALLERY_UPDATABLE_FIELDS = [
  'title',
  'imageUrl',
  'category',
  'caption',
  'isFeatured',
  'displayOrder'
];

// @desc    Get gallery items
// @route   GET /api/gallery
// @access  Public
const getGallery = async (req, res, next) => {
  try {
    const { category } = req.query;
    const filter = {};
    if (category && category !== 'All') {
      filter.category = category;
    }

    const items = await GalleryItem.find(filter).sort({ displayOrder: 1, createdAt: -1 });

    res.json({
      success: true,
      data: items
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create gallery item
// @route   POST /api/admin/gallery
// @access  Admin
const createGalleryItem = async (req, res, next) => {
  try {
    const { title, imageUrl, category, caption, isFeatured, displayOrder } = req.body;

    const item = await GalleryItem.create({
      title: title.trim(),
      imageUrl: imageUrl.trim(),
      category: category || 'Lounge Ambiance',
      caption: caption || '',
      isFeatured: isFeatured !== undefined ? isFeatured : false,
      displayOrder: Number(displayOrder) || 0
    });

    res.status(201).json({
      success: true,
      message: 'Image added to gallery.',
      data: item
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update gallery item
// @route   PUT /api/admin/gallery/:id
// @access  Admin
const updateGalleryItem = async (req, res, next) => {
  try {
    const { id } = req.params;
    const safeUpdates = pickAllowed(req.body, GALLERY_UPDATABLE_FIELDS);
    const item = await GalleryItem.findByIdAndUpdate(id, safeUpdates, { new: true, runValidators: true });
    if (!item) {
      return res.status(404).json({ success: false, message: 'Gallery item not found' });
    }
    res.json({ success: true, message: 'Gallery item updated.', data: item });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete gallery item
// @route   DELETE /api/admin/gallery/:id
// @access  Admin
const deleteGalleryItem = async (req, res, next) => {
  try {
    const { id } = req.params;
    await GalleryItem.findByIdAndDelete(id);
    res.json({ success: true, message: 'Gallery item deleted.' });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getGallery,
  createGalleryItem,
  updateGalleryItem,
  deleteGalleryItem
};

