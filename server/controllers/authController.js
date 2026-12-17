const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { sendEmail, sendOtpEmail } = require('../services/emailService');
const { getJwtSecret } = require('../middleware/authMiddleware');

const OTP_EXPIRY_MINUTES = 10;
const OTP_RESEND_COOLDOWN_SECONDS = 60;
const MAX_OTP_ATTEMPTS = 5;

const generateToken = (user) => {
  // No time expiration: session remains valid until the user explicitly logs out
  return jwt.sign(
    { id: user._id, role: user.role, email: user.email },
    getJwtSecret()
  );
};

const setAuthCookie = (res, token) => {
  res.cookie('token', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    expires: new Date('2099-12-31T23:59:59.000Z')
  });
};

const formatUserResponse = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  phone: user.phone,
  role: user.role,
  permissions: user.role === 'staff' ? (user.permissions || []) : [],
  staffPosition: user.staffPosition || '',
  isEmailVerified: Boolean(user.isEmailVerified),
  createdAt: user.createdAt
});

const generateOtpData = () => {
  const otp = crypto.randomInt(100000, 999999).toString();
  const otpHash = crypto.createHash('sha256').update(otp).digest('hex');
  const otpExpire = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);
  return { otp, otpHash, otpExpire };
};

// @desc    Register a new customer account (direct registration, no email OTP required)
// @route   POST /api/auth/register
// @access  Public
const register = async (req, res, next) => {
  try {
    const { name, email, phone, password } = req.body;
    const normalizedEmail = email.trim().toLowerCase();

    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email address already exists.'
      });
    }

    const passwordHash = await User.hashPassword(password);

    // Explicitly enforce role as 'customer' to prevent privilege escalation
    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      phone: phone.trim(),
      passwordHash,
      role: 'customer',
      permissions: [],
      isActive: true,
      isEmailVerified: true,
      emailOtpHash: null,
      emailOtpExpire: null,
      emailOtpAttempts: 0
    });

    const token = generateToken(user);
    setAuthCookie(res, token);

    res.status(201).json({
      success: true,
      message: 'Account created successfully! Welcome to Space8.',
      token,
      user: formatUserResponse(user)
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Verify Email OTP and activate customer account
// @route   POST /api/auth/verify-email-otp
// @access  Public
const verifyEmailOtp = async (req, res, next) => {
  try {
    const { email, otp } = req.body;
    const normalizedEmail = email.trim().toLowerCase();

    const user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'No account found with this email address.'
      });
    }

    if (user.role !== 'admin' && user.isEmailVerified) {
      return res.status(400).json({
        success: false,
        message: 'This email address is already verified. Please sign in.'
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: 'Your account is deactivated. Please contact support.'
      });
    }

    if ((user.emailOtpAttempts || 0) >= MAX_OTP_ATTEMPTS) {
      return res.status(429).json({
        success: false,
        message: 'Too many invalid OTP attempts. Please click Resend OTP to get a fresh code.'
      });
    }

    if (!user.emailOtpHash || !user.emailOtpExpire || user.emailOtpExpire < new Date()) {
      return res.status(400).json({
        success: false,
        message: 'Your verification code has expired. Please request a new OTP.'
      });
    }

    const candidateHash = crypto.createHash('sha256').update(otp.trim()).digest('hex');
    const isValid =
      candidateHash.length === user.emailOtpHash.length &&
      crypto.timingSafeEqual(
        Buffer.from(candidateHash, 'utf8'),
        Buffer.from(user.emailOtpHash, 'utf8')
      );

    if (!isValid) {
      user.emailOtpAttempts = (user.emailOtpAttempts || 0) + 1;
      await user.save();
      const remaining = Math.max(0, MAX_OTP_ATTEMPTS - user.emailOtpAttempts);
      return res.status(400).json({
        success: false,
        message:
          remaining > 0
            ? `Invalid verification code. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`
            : 'Invalid verification code. Maximum attempts reached; please resend a new OTP.'
      });
    }

    user.isEmailVerified = true;
    user.emailOtpHash = null;
    user.emailOtpExpire = null;
    user.emailOtpAttempts = 0;
    await user.save();

    const token = generateToken(user);
    setAuthCookie(res, token);

    res.json({
      success: true,
      message: 'Email verified successfully! Welcome to Space8.',
      token,
      user: formatUserResponse(user)
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Resend Email Verification OTP via Resend
// @route   POST /api/auth/resend-otp
// @access  Public
const resendEmailOtp = async (req, res, next) => {
  try {
    const { email } = req.body;
    const normalizedEmail = email.trim().toLowerCase();

    const user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'No account found with this email address.'
      });
    }

    if (user.role !== 'admin' && user.isEmailVerified) {
      return res.status(400).json({
        success: false,
        message: 'This email address is already verified. Please log in.'
      });
    }

    if (user.emailOtpLastSentAt) {
      const secondsSinceLast = Math.floor((Date.now() - new Date(user.emailOtpLastSentAt).getTime()) / 1000);
      if (secondsSinceLast < OTP_RESEND_COOLDOWN_SECONDS) {
        const waitSeconds = OTP_RESEND_COOLDOWN_SECONDS - secondsSinceLast;
        return res.status(429).json({
          success: false,
          retryAfter: waitSeconds,
          message: `Please wait ${waitSeconds} seconds before requesting another OTP.`
        });
      }
    }

    const { otp, otpHash, otpExpire } = generateOtpData();
    user.emailOtpHash = otpHash;
    user.emailOtpExpire = otpExpire;
    user.emailOtpAttempts = 0;
    user.emailOtpLastSentAt = new Date();
    await user.save();

    const emailResult = await sendOtpEmail({
      to: user.email,
      name: user.name,
      otp,
      expiresMinutes: OTP_EXPIRY_MINUTES
    });

    if (!emailResult.sent && process.env.NODE_ENV !== 'test') {
      return res.status(503).json({
        success: false,
        message:
          emailResult.error ||
          emailResult.reason ||
          'Failed to send OTP email via Resend. Please check RESEND_API_KEY configuration.'
      });
    }

    res.json({
      success: true,
      emailSent: Boolean(emailResult.sent),
      expiresMinutes: OTP_EXPIRY_MINUTES,
      message: 'A fresh 6-digit verification code has been sent to your email.'
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Customer, Staff & Admin login (unified single login endpoint)
// @route   POST /api/auth/login
// @access  Public
const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required.'
      });
    }

    const cleanInput = email.trim().toLowerCase();
    const envAdminEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
    const configuredAdminEmail =
      envAdminEmail && envAdminEmail !== 'super8.in@gmail.com' ? envAdminEmail : 'space8.in@gmail.com';

    // Optional shortcut for exact 'admin' username only (still verified strictly via bcrypt passwordHash)
    const lookupEmail = cleanInput === 'admin' ? configuredAdminEmail : cleanInput;
    const user = await User.findOne({ email: lookupEmail });

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.'
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: 'Your account is deactivated. Please contact Space8 administration.'
      });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.'
      });
    }

    // ONLY Admin accounts require Email OTP verification step before entering the dashboard
    if (user.role === 'admin') {
      const { otp, otpHash, otpExpire } = generateOtpData();
      user.emailOtpHash = otpHash;
      user.emailOtpExpire = otpExpire;
      user.emailOtpAttempts = 0;
      user.emailOtpLastSentAt = new Date();
      await user.save();

      const emailResult = await sendOtpEmail({
        to: user.email,
        name: user.name,
        otp,
        expiresMinutes: OTP_EXPIRY_MINUTES
      });

      if (!emailResult.sent && process.env.NODE_ENV === 'production') {
        return res.status(503).json({
          success: false,
          message:
            emailResult.error ||
            emailResult.reason ||
            'Failed to send admin verification OTP email. Check RESEND_API_KEY configuration.'
        });
      }

      return res.json({
        success: true,
        requiresOtp: true,
        email: user.email,
        emailSent: Boolean(emailResult.sent),
        expiresMinutes: OTP_EXPIRY_MINUTES,
        message: `Admin verification OTP sent to ${user.email}.`
      });
    }

    // Customers and Staff sign in directly without email OTP verification
    if (!user.isEmailVerified) {
      user.isEmailVerified = true;
      user.emailOtpHash = null;
      user.emailOtpExpire = null;
      await user.save();
    }

    const token = generateToken(user);
    setAuthCookie(res, token);

    res.json({
      success: true,
      message: 'Logged in successfully.',
      token,
      user: formatUserResponse(user)
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Logout user
// @route   POST /api/auth/logout
// @access  Public
const logout = async (req, res) => {
  res.clearCookie('token', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict'
  });
  res.json({
    success: true,
    message: 'Logged out successfully.'
  });
};

// @desc    Get current logged in user profile
// @route   GET /api/auth/me
// @access  Private
const getMe = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).select(
      '-passwordHash -emailOtpHash -resetPasswordToken'
    );
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    res.json({
      success: true,
      user: formatUserResponse(user)
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update profile (name, phone) - never allows role/permissions escalation
// @route   PUT /api/auth/profile
// @access  Private
const updateProfile = async (req, res, next) => {
  try {
    const { name, phone } = req.body;

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    if (name) user.name = name.trim();
    if (phone) user.phone = phone.trim();

    await user.save();

    res.json({
      success: true,
      message: 'Profile updated successfully.',
      user: formatUserResponse(user)
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Change password
// @route   PUT /api/auth/change-password
// @access  Private
const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;

    const user = await User.findById(req.user._id);
    const isMatch = await user.comparePassword(currentPassword);
    if (!isMatch) {
      return res.status(400).json({
        success: false,
        message: 'Current password does not match our records.'
      });
    }

    user.passwordHash = await User.hashPassword(newPassword);
    await user.save();

    res.json({
      success: true,
      message: 'Password changed successfully.'
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Forgot password
// @route   POST /api/auth/forgot-password
// @access  Public
const forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;
    const user = await User.findOne({ email: email ? email.toLowerCase().trim() : '' });

    if (!user) {
      return res.json({
        success: true,
        message: 'If that email address is in our system, a password reset link has been dispatched.'
      });
    }

    const resetToken = crypto.randomBytes(32).toString('hex');
    user.resetPasswordToken = crypto.createHash('sha256').update(resetToken).digest('hex');
    user.resetPasswordExpire = Date.now() + 60 * 60 * 1000;
    await user.save();

    const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';
    const resetUrl = `${clientUrl}/reset-password?token=${resetToken}`;

    await sendEmail({
      to: user.email,
      subject: 'Password Reset Request — Space8',
      html: `
        <div style="font-family: Arial, sans-serif; background: #180A10; color: #FFF7F2; padding: 25px; border-radius: 8px;">
          <h2 style="color: #D4AF70;">Reset Your Space8 Password</h2>
          <p>You requested a password reset. Click the button below to choose a new password:</p>
          <p><a href="${resetUrl}" style="background: #800020; color: #FFF7F2; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold; display: inline-block;">Reset Password</a></p>
          <p style="color: #C8B8BF; font-size: 13px;">This link will expire in 1 hour. If you did not request this, please ignore this email.</p>
        </div>
      `
    });

    res.json({
      success: true,
      message: 'If that email address is in our system, a password reset link has been dispatched.',
      ...(process.env.NODE_ENV === 'test' && { devResetUrl: resetUrl })
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Reset password using token
// @route   POST /api/auth/reset-password
// @access  Public
const resetPassword = async (req, res, next) => {
  try {
    const { token, newPassword } = req.body;

    if (!token || !newPassword || newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Valid token and a new password (at least 6 characters) are required.'
      });
    }

    const hashedToken = crypto.createHash('sha256').update(token).digest('hex');

    const user = await User.findOne({
      resetPasswordToken: hashedToken,
      resetPasswordExpire: { $gt: Date.now() }
    });

    if (!user) {
      return res.status(400).json({
        success: false,
        message: 'Invalid or expired password reset token.'
      });
    }

    user.passwordHash = await User.hashPassword(newPassword);
    user.resetPasswordToken = null;
    user.resetPasswordExpire = null;
    await user.save();

    res.json({
      success: true,
      message: 'Password has been reset successfully. You may now log in.'
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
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
};
