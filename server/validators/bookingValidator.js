const { body } = require('express-validator');
const { handleValidationErrors } = require('./authValidator');

const validateBookingCreation = [
  body('gameId').isMongoId().withMessage('Valid Game ID is required'),
  body('resourceId').optional({ nullable: true }).isMongoId().withMessage('Invalid Resource ID'),
  body('date').matches(/^\d{4}-\d{2}-\d{2}$/).withMessage('Valid date in YYYY-MM-DD format is required'),
  body('time').matches(/^([01]\d|2[0-3]):[0-5]\d$/).withMessage('Valid time in HH:mm format is required'),
  body('durationMinutes').isInt({ min: 15, max: 720 }).withMessage('Duration must be between 15 and 720 minutes'),
  body('customerName').optional({ nullable: true, checkFalsy: true }).trim(),
  body('customerEmail').optional({ nullable: true, checkFalsy: true }).trim().isEmail().withMessage('Please provide a valid email address').normalizeEmail({ gmail_remove_dots: false }),
  body('customerPhone').optional({ nullable: true, checkFalsy: true }).trim(),
  body('promoCode').optional({ nullable: true }).trim(),
  handleValidationErrors
];

module.exports = {
  validateBookingCreation
};

