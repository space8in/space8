const Game = require('../models/Game');
const Resource = require('../models/Resource');
const SiteSettings = require('../models/SiteSettings');
const { getAvailableSlots } = require('../services/availabilityService');
const { calculateBookingPrice } = require('../services/pricingService');
const { createVenueDate } = require('../utils/helpers');

// @desc    Get available slots for a given date, game, and duration
// @route   GET /api/availability
// @access  Public
const getAvailability = async (req, res, next) => {
  try {
    const { gameId, date, durationMinutes = 60, resourceId, excludeBookingId } = req.query;

    if (!gameId) {
      return res.status(400).json({ success: false, message: 'gameId parameter is required' });
    }

    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({ success: false, message: 'Valid date (YYYY-MM-DD) is required' });
    }

    const game = await Game.findById(gameId);
    if (!game) {
      return res.status(404).json({ success: false, message: 'Game not found' });
    }

    if (!game.isActive || !game.onlineBookingEnabled) {
      return res.status(400).json({
        success: false,
        message: 'This game is currently not available for online booking.'
      });
    }

    const duration = parseInt(durationMinutes, 10);
    const result = await getAvailableSlots(game, date, duration, resourceId || null, excludeBookingId || null);

    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Calculate and preview price on the backend
// @route   POST /api/availability/calculate-price
// @access  Public
const calculatePrice = async (req, res, next) => {
  try {
    const { gameId, resourceId, date, time, durationMinutes, promoCode } = req.body;

    if (!gameId || !date || !time || !durationMinutes) {
      return res.status(400).json({
        success: false,
        message: 'gameId, date, time, and durationMinutes are required'
      });
    }

    const game = await Game.findById(gameId);
    if (!game) {
      return res.status(404).json({ success: false, message: 'Game not found' });
    }

    let resource = null;
    if (resourceId) {
      resource = await Resource.findById(resourceId);
    }

    const settings = (await SiteSettings.findOne()) || {};
    const timeZone = settings.timeZone || 'Asia/Kolkata';

    const [year, month, day] = date.split('-').map(Number);
    const [hours, minutes] = time.split(':').map(Number);
    const startAt = createVenueDate(year, month, day, hours, minutes, 0, 0, timeZone);

    const cleanPromo = promoCode && String(promoCode).trim() !== '' ? String(promoCode).trim() : null;
    const isRegisteredUser = Boolean(req.user);

    const priceDetails = await calculateBookingPrice(
      game,
      resource,
      startAt,
      parseInt(durationMinutes, 10),
      isRegisteredUser ? cleanPromo : null
    );

    if (cleanPromo && !isRegisteredUser) {
      priceDetails.promoStatus = 'invalid';
      priceDetails.promoMessage = 'Coupon codes are exclusive to registered Space8 members. Please sign in to apply.';
    }

    res.json({
      success: true,
      data: priceDetails
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAvailability,
  calculatePrice
};

