const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const express = require('express');
const multer = require('multer');
const { protect, requirePermission } = require('../middleware/authMiddleware');

const router = express.Router();

const uploadDir = path.join(__dirname, '../uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif'
]);

const ALLOWED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif']);

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const rawExt = path.extname(file.originalname || '').toLowerCase();
    const safeExt = ALLOWED_EXTENSIONS.has(rawExt) ? rawExt : '.jpg';
    const token = crypto.randomBytes(4).toString('hex');
    cb(null, `space8-${Date.now()}-${token}${safeExt}`);
  }
});

const upload = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024 // 5 MB max
  },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const isMimeOk = ALLOWED_MIME_TYPES.has((file.mimetype || '').toLowerCase());
    const isExtOk = ALLOWED_EXTENSIONS.has(ext);
    if (!isMimeOk && !isExtOk) {
      return cb(new Error('Only JPG, PNG, WEBP, or GIF images are allowed.'));
    }
    cb(null, true);
  }
});

// @desc    Import / upload an image from computer or phone
// @route   POST /api/uploads/image
// @access  Private (Admin or Staff with gallery, games, or content permission)
router.post(
  '/image',
  protect,
  requirePermission('gallery', 'games', 'content'),
  (req, res) => {
    upload.single('image')(req, res, (err) => {
      if (err) {
        const message =
          err.code === 'LIMIT_FILE_SIZE'
            ? 'Image is too large. Maximum allowed size is 5 MB.'
            : err.message || 'Image upload failed.';
        return res.status(400).json({ success: false, message });
      }

      if (!req.file) {
        return res.status(400).json({
          success: false,
          message: 'Please select an image file to upload.'
        });
      }

      res.status(201).json({
        success: true,
        message: 'Image imported successfully.',
        data: {
          imageUrl: `/uploads/${req.file.filename}`,
          filename: req.file.filename,
          size: req.file.size
        }
      });
    });
  }
);

module.exports = router;
