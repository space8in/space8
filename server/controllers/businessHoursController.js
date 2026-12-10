const BusinessHours = require('../models/BusinessHours');
const AvailabilityException = require('../models/AvailabilityException');

// @desc    Get weekly business hours and exceptions
// @route   GET /api/business-hours
// @access  Public
const getBusinessHours = async (req, res, next) => {
  try {
    const hours = await BusinessHours.find().sort({ dayOfWeek: 1 });
    const exceptions = await AvailabilityException.find({
      date: { $gte: new Date().toISOString().split('T')[0] }
    }).sort({ date: 1 });

    res.json({
      success: true,
      hours,
      exceptions
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update weekly business hours
// @route   PUT /api/admin/business-hours
// @access  Admin
const updateBusinessHours = async (req, res, next) => {
  try {
    const { hours } = req.body; // Array of 7 days
    if (!Array.isArray(hours)) {
      return res.status(400).json({ success: false, message: 'hours must be an array of days' });
    }

    for (const day of hours) {
      await BusinessHours.findOneAndUpdate(
        { dayOfWeek: day.dayOfWeek },
        {
          isClosed: day.isClosed,
          openingTime: day.openingTime,
          closingTime: day.closingTime,
          breakPeriods: day.breakPeriods || []
        },
        { upsert: true, new: true }
      );
    }

    const updated = await BusinessHours.find().sort({ dayOfWeek: 1 });
    res.json({
      success: true,
      message: 'Business hours updated successfully.',
      data: updated
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Add holiday / closure exception
// @route   POST /api/admin/business-hours/exceptions
// @access  Admin
const addException = async (req, res, next) => {
  try {
    const { date, isClosed, specialOpenTime, specialCloseTime, reason } = req.body;

    const exception = await AvailabilityException.create({
      date,
      isClosed: isClosed !== undefined ? isClosed : true,
      specialOpenTime: specialOpenTime || null,
      specialCloseTime: specialCloseTime || null,
      reason: reason || 'Special holiday'
    });

    res.status(201).json({
      success: true,
      message: 'Exception date created.',
      data: exception
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete exception
// @route   DELETE /api/admin/business-hours/exceptions/:id
// @access  Admin
const deleteException = async (req, res, next) => {
  try {
    const { id } = req.params;
    await AvailabilityException.findByIdAndDelete(id);
    res.json({ success: true, message: 'Exception removed.' });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getBusinessHours,
  updateBusinessHours,
  addException,
  deleteException
};

