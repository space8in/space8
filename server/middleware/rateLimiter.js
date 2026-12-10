const rateLimit = require('express-rate-limit');

// Rate limiter for authentication endpoints (prevent brute-force attacks)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: process.env.NODE_ENV === 'production' ? 50 : 200,
  skipSuccessfulRequests: true,
  message: {
    success: false,
    message: 'Too many failed login attempts from this IP. Please try again after 15 minutes.'
  },
  standardHeaders: true,
  legacyHeaders: false
});

// Rate limiter for booking creations to prevent spamming
const bookingLimiter = rateLimit({
  windowMs: 10 * 60 * 1000, // 10 minutes
  max: 20, // Limit to 20 bookings creation attempts per 10 min
  message: {
    success: false,
    message: 'Booking request limit exceeded. Please wait a few moments before trying again.'
  },
  standardHeaders: true,
  legacyHeaders: false
});

// General API limiter
const apiLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 200, // 200 requests per minute
  standardHeaders: true,
  legacyHeaders: false
});

module.exports = { authLimiter, bookingLimiter, apiLimiter };

