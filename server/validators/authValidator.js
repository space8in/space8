const { body, validationResult } = require('express-validator');

const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: errors.array()[0].msg,
      errors: errors.array().reduce((acc, err) => {
        acc[err.path] = err.msg;
        return acc;
      }, {})
    });
  }
  next();
};

const validateRegister = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Full name is required')
    .isLength({ max: 100 })
    .withMessage('Name too long'),
  body('email')
    .trim()
    .isEmail()
    .withMessage('Please enter a valid email address')
    .normalizeEmail({ gmail_remove_dots: false }),
  body('phone')
    .trim()
    .notEmpty()
    .withMessage('Phone number is required')
    .matches(/^[0-9+\s-]{8,20}$/)
    .withMessage('Please enter a valid phone number'),
  body('password')
    .isLength({ min: 6 })
    .withMessage('Password must be at least 6 characters long'),
  handleValidationErrors
];

const validateOtpVerification = [
  body('email')
    .trim()
    .isEmail()
    .withMessage('Please enter a valid email address')
    .normalizeEmail({ gmail_remove_dots: false }),
  body('otp')
    .trim()
    .matches(/^\d{6}$/)
    .withMessage('Verification code must be a 6-digit number'),
  handleValidationErrors
];

const validateResendOtp = [
  body('email')
    .trim()
    .isEmail()
    .withMessage('Please enter a valid email address')
    .normalizeEmail({ gmail_remove_dots: false }),
  handleValidationErrors
];

const validateLogin = [
  body('email').trim().notEmpty().withMessage('Please enter your email address'),
  body('password').notEmpty().withMessage('Password is required'),
  handleValidationErrors
];

const validateProfile = [
  body('name').trim().notEmpty().withMessage('Name cannot be empty'),
  body('phone').trim().notEmpty().withMessage('Phone number cannot be empty'),
  handleValidationErrors
];

const validatePasswordChange = [
  body('currentPassword').notEmpty().withMessage('Current password is required'),
  body('newPassword')
    .isLength({ min: 6 })
    .withMessage('New password must be at least 6 characters'),
  handleValidationErrors
];

const validateStaffCreate = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Staff full name is required')
    .isLength({ max: 100 })
    .withMessage('Name too long'),
  body('email')
    .trim()
    .isEmail()
    .withMessage('Please enter a valid staff email address')
    .normalizeEmail({ gmail_remove_dots: false }),
  body('phone')
    .trim()
    .notEmpty()
    .withMessage('Staff phone number is required')
    .matches(/^[0-9+\s-]{8,20}$/)
    .withMessage('Please enter a valid phone number'),
  body('password')
    .isLength({ min: 6 })
    .withMessage('Staff password must be at least 6 characters long'),
  body('permissions')
    .optional()
    .isArray()
    .withMessage('Permissions must be an array'),
  handleValidationErrors
];

module.exports = {
  validateRegister,
  validateOtpVerification,
  validateResendOtp,
  validateLogin,
  validateProfile,
  validatePasswordChange,
  validateStaffCreate,
  handleValidationErrors
};
