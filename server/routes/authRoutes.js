const express = require('express');
const router = express.Router();
const {
  register,
  verifyEmailOtp,
  resendEmailOtp,
  login,
  logout,
  getMe,
  updateProfile,
  changePassword,
  forgotPassword,
  resetPassword
} = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');
const { authLimiter } = require('../middleware/rateLimiter');
const {
  validateRegister,
  validateOtpVerification,
  validateResendOtp,
  validateLogin,
  validateProfile,
  validatePasswordChange
} = require('../validators/authValidator');

router.post('/register', authLimiter, validateRegister, register);
router.post('/verify-email-otp', authLimiter, validateOtpVerification, verifyEmailOtp);
router.post('/verify-admin-otp', authLimiter, validateOtpVerification, verifyEmailOtp);
router.post('/resend-otp', authLimiter, validateResendOtp, resendEmailOtp);
router.post('/resend-admin-otp', authLimiter, validateResendOtp, resendEmailOtp);
router.post('/login', authLimiter, validateLogin, login);
router.post('/logout', logout);
router.get('/me', protect, getMe);
router.put('/profile', protect, validateProfile, updateProfile);
router.put('/change-password', protect, validatePasswordChange, changePassword);
router.post('/forgot-password', authLimiter, forgotPassword);
router.post('/reset-password', authLimiter, resetPassword);

module.exports = router;
