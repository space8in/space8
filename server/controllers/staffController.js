const User = require('../models/User');
const AuditLog = require('../models/AuditLog');
const { STAFF_PERMISSIONS, sanitizeStaffPermissions } = require('../constants/permissions');

// @desc    Get list of assignable staff permissions
// @route   GET /api/admin/staff/permissions
// @access  Admin Only
const getStaffPermissionsCatalog = async (req, res) => {
  res.json({
    success: true,
    data: STAFF_PERMISSIONS
  });
};

// @desc    Get all staff accounts
// @route   GET /api/admin/staff
// @access  Admin Only
const getStaffAccounts = async (req, res, next) => {
  try {
    const staffMembers = await User.find({ role: 'staff' })
      .select('-passwordHash -emailOtpHash -resetPasswordToken -resetPasswordExpire')
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      count: staffMembers.length,
      data: staffMembers
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create a new staff account with selected module permissions
// @route   POST /api/admin/staff
// @access  Admin Only
const createStaffAccount = async (req, res, next) => {
  try {
    const { name, email, phone, password, staffPosition, permissions } = req.body;
    const normalizedEmail = email.trim().toLowerCase();

    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email address already exists.'
      });
    }

    const passwordHash = await User.hashPassword(password);
    const cleanPermissions = sanitizeStaffPermissions(permissions);

    const staffUser = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      phone: phone.trim(),
      passwordHash,
      role: 'staff',
      permissions: cleanPermissions,
      staffPosition: staffPosition ? staffPosition.trim() : 'Lounge Staff',
      createdBy: req.user._id,
      isActive: true,
      isEmailVerified: true
    });

    await AuditLog.create({
      userId: req.user._id,
      action: 'CREATE_STAFF_ACCOUNT',
      resourceType: 'User',
      resourceId: staffUser._id.toString(),
      details: {
        staffEmail: staffUser.email,
        permissions: cleanPermissions
      }
    });

    const sanitized = await User.findById(staffUser._id).select(
      '-passwordHash -emailOtpHash -resetPasswordToken -resetPasswordExpire'
    );

    res.status(201).json({
      success: true,
      message: 'Staff account created successfully.',
      data: sanitized
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update staff account details, permissions, or active status
// @route   PUT /api/admin/staff/:id
// @access  Admin Only
const updateStaffAccount = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { name, phone, staffPosition, permissions, isActive, password } = req.body;

    const staffUser = await User.findOne({ _id: id, role: 'staff' });
    if (!staffUser) {
      return res.status(404).json({
        success: false,
        message: 'Staff account not found.'
      });
    }

    if (name !== undefined && name.trim()) staffUser.name = name.trim();
    if (phone !== undefined && phone.trim()) staffUser.phone = phone.trim();
    if (staffPosition !== undefined) staffUser.staffPosition = staffPosition.trim();
    if (permissions !== undefined) {
      staffUser.permissions = sanitizeStaffPermissions(permissions);
    }
    if (typeof isActive === 'boolean') {
      staffUser.isActive = isActive;
    }
    if (password && password.length >= 6) {
      staffUser.passwordHash = await User.hashPassword(password);
    }

    await staffUser.save();

    await AuditLog.create({
      userId: req.user._id,
      action: 'UPDATE_STAFF_ACCOUNT',
      resourceType: 'User',
      resourceId: staffUser._id.toString(),
      details: {
        permissions: staffUser.permissions,
        isActive: staffUser.isActive
      }
    });

    const sanitized = await User.findById(staffUser._id).select(
      '-passwordHash -emailOtpHash -resetPasswordToken -resetPasswordExpire'
    );

    res.json({
      success: true,
      message: 'Staff account updated successfully.',
      data: sanitized
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete a staff account
// @route   DELETE /api/admin/staff/:id
// @access  Admin Only
const deleteStaffAccount = async (req, res, next) => {
  try {
    const { id } = req.params;
    const staffUser = await User.findOne({ _id: id, role: 'staff' });
    if (!staffUser) {
      return res.status(404).json({
        success: false,
        message: 'Staff account not found.'
      });
    }

    await User.deleteOne({ _id: staffUser._id });

    await AuditLog.create({
      userId: req.user._id,
      action: 'DELETE_STAFF_ACCOUNT',
      resourceType: 'User',
      resourceId: id,
      details: { staffEmail: staffUser.email }
    });

    res.json({
      success: true,
      message: 'Staff account removed successfully.'
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getStaffPermissionsCatalog,
  getStaffAccounts,
  createStaffAccount,
  updateStaffAccount,
  deleteStaffAccount
};
