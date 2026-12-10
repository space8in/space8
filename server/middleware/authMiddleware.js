const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const User = require('../models/User');

// Ephemeral per-process fallback used ONLY in non-production if JWT_SECRET is unset
const EPHEMERAL_DEV_SECRET = crypto.randomBytes(48).toString('hex');

const getJwtSecret = () => {
  const configured = (process.env.JWT_SECRET || '').trim();
  if (configured && configured.length >= 32) {
    return configured;
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('FATAL: A strong JWT_SECRET (>= 32 chars) must be configured in production.');
  }
  return configured || EPHEMERAL_DEV_SECRET;
};

const extractToken = (req) => {
  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith('Bearer ')
  ) {
    return req.headers.authorization.split(' ')[1];
  }
  if (req.cookies && req.cookies.token) {
    return req.cookies.token;
  }
  return null;
};

const protect = async (req, res, next) => {
  const token = extractToken(req);

  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required. Please log in to continue.'
    });
  }

  try {
    const decoded = jwt.verify(token, getJwtSecret());
    const user = await User.findById(decoded.id).select(
      '-passwordHash -emailOtpHash -resetPasswordToken'
    );

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'The user belonging to this token no longer exists.'
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: 'Your account has been deactivated. Please contact support.'
      });
    }

    if (user.role === 'customer' && !user.isEmailVerified) {
      return res.status(403).json({
        success: false,
        requiresVerification: true,
        email: user.email,
        message: 'Please verify your email address before accessing your account.'
      });
    }

    req.user = user;
    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: 'Invalid or expired authentication token. Please log in again.'
    });
  }
};

const adminOnly = (req, res, next) => {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({
      success: false,
      message: 'Access denied. Administrator privileges are required.'
    });
  }
  next();
};

const adminOrAnyStaff = (req, res, next) => {
  if (!req.user || (req.user.role !== 'admin' && req.user.role !== 'staff')) {
    return res.status(403).json({
      success: false,
      message: 'Access denied. Staff or Administrator privileges are required.'
    });
  }
  next();
};

/**
 * Allows Admin unconditionally, or Staff only if they possess at least one
 * of the specified permission keys.
 */
const requirePermission = (...allowedPermissions) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required.'
      });
    }

    if (req.user.role === 'admin') {
      return next();
    }

    if (req.user.role === 'staff') {
      const userPerms = Array.isArray(req.user.permissions) ? req.user.permissions : [];
      if (allowedPermissions.length === 0 || allowedPermissions.some((p) => userPerms.includes(p))) {
        return next();
      }
      return res.status(403).json({
        success: false,
        message: 'Access denied. Your staff account does not have permission for this module.'
      });
    }

    return res.status(403).json({
      success: false,
      message: 'Access denied. Administrative or authorized staff privileges required.'
    });
  };
};

const optionalAuth = async (req, res, next) => {
  const token = extractToken(req);

  if (token) {
    try {
      const decoded = jwt.verify(token, getJwtSecret());
      const user = await User.findById(decoded.id).select(
        '-passwordHash -emailOtpHash -resetPasswordToken'
      );
      if (
        user &&
        user.isActive &&
        (user.role !== 'customer' || user.isEmailVerified)
      ) {
        req.user = user;
      } else {
        req.user = null;
      }
    } catch (err) {
      req.user = null;
    }
  } else {
    req.user = null;
  }
  next();
};

module.exports = {
  protect,
  adminOnly,
  adminOrAnyStaff,
  requirePermission,
  optionalAuth,
  getJwtSecret
};
