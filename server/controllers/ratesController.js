const Game = require('../models/Game');
const SiteSettings = require('../models/SiteSettings');

// @desc    Get current rates and pricing rules for all games
// @route   GET /api/rates
// @access  Public
const getRates = async (req, res, next) => {
  try {
    const games = await Game.find({ isActive: true }).select(
      'name slug category pricingConfiguration allowedDurations minimumDuration coverImage shortDescription'
    );
    const settings = await SiteSettings.findOne().select('currency currencySymbol cancellationPolicy');

    res.json({
      success: true,
      currency: settings?.currency || 'INR',
      currencySymbol: settings?.currencySymbol || '₹',
      cancellationPolicy: settings?.cancellationPolicy,
      rates: games
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update game rate or pricing configuration
// @route   PUT /api/admin/rates/:gameId
// @access  Admin
const updateGameRate = async (req, res, next) => {
  try {
    const { gameId } = req.params;
    const {
      basePrice,
      priceUnit,
      peakPrice,
      peakHoursStart,
      peakHoursEnd,
      weekendMultiplier,
      extra15MinPrice,
      extra30MinPrice
    } = req.body;

    const game = await Game.findById(gameId);
    if (!game) {
      return res.status(404).json({ success: false, message: 'Game not found' });
    }

    if (basePrice !== undefined) game.pricingConfiguration.basePrice = Number(basePrice);
    if (priceUnit !== undefined) game.pricingConfiguration.priceUnit = priceUnit;
    if (peakPrice !== undefined) game.pricingConfiguration.peakPrice = peakPrice ? Number(peakPrice) : null;
    if (peakHoursStart !== undefined) game.pricingConfiguration.peakHoursStart = peakHoursStart;
    if (peakHoursEnd !== undefined) game.pricingConfiguration.peakHoursEnd = peakHoursEnd;
    if (weekendMultiplier !== undefined) game.pricingConfiguration.weekendMultiplier = Number(weekendMultiplier);
    if (extra15MinPrice !== undefined) {
      const parsed15 = extra15MinPrice === '' || extra15MinPrice === null ? null : Number(extra15MinPrice);
      game.pricingConfiguration.extra15MinPrice = (parsed15 !== null && Number.isFinite(parsed15) && parsed15 >= 0) ? parsed15 : null;
    }
    if (extra30MinPrice !== undefined) {
      const parsed30 = extra30MinPrice === '' || extra30MinPrice === null ? null : Number(extra30MinPrice);
      game.pricingConfiguration.extra30MinPrice = (parsed30 !== null && Number.isFinite(parsed30) && parsed30 >= 0) ? parsed30 : null;
    }

    await game.save();

    res.json({
      success: true,
      message: `Pricing updated for ${game.name}.`,
      data: game
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getRates,
  updateGameRate
};

