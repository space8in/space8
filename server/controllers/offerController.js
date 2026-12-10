const Offer = require('../models/Offer');
const { pickAllowed } = require('../middleware/securityMiddleware');

const OFFER_UPDATABLE_FIELDS = [
  'code',
  'title',
  'description',
  'discountType',
  'discountValue',
  'maxDiscount',
  'applicableGameIds',
  'startAt',
  'endAt',
  'usageLimit',
  'minimumBookingAmount',
  'isActive'
];

// @desc    Get active public offers
// @route   GET /api/offers
// @access  Public
const getOffers = async (req, res, next) => {
  try {
    const now = new Date();
    const offers = await Offer.find({
      isActive: true,
      startAt: { $lte: now },
      endAt: { $gte: now }
    }).select('code title description discountType discountValue maxDiscount minimumBookingAmount endAt');

    res.json({
      success: true,
      data: offers
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Validate coupon code
// @route   POST /api/offers/validate
// @access  Public
const validateCoupon = async (req, res, next) => {
  try {
    const { code, gameId, amount } = req.body;
    if (!code) {
      return res.status(400).json({ success: false, message: 'Coupon code is required' });
    }

    const now = new Date();
    const offer = await Offer.findOne({
      code: code.trim().toUpperCase(),
      isActive: true,
      startAt: { $lte: now },
      endAt: { $gte: now }
    });

    if (!offer) {
      return res.status(404).json({
        success: false,
        message: 'Invalid or expired promo code.'
      });
    }

    if (offer.usageLimit && offer.usageCount >= offer.usageLimit) {
      return res.status(400).json({
        success: false,
        message: 'This promo code has reached its maximum redemptions.'
      });
    }

    if (amount && offer.minimumBookingAmount && amount < offer.minimumBookingAmount) {
      return res.status(400).json({
        success: false,
        message: `Minimum booking amount of ₹${offer.minimumBookingAmount} required for this code.`
      });
    }

    if (gameId && offer.applicableGameIds && offer.applicableGameIds.length > 0) {
      const match = offer.applicableGameIds.some(id => id.toString() === gameId.toString());
      if (!match) {
        return res.status(400).json({
          success: false,
          message: 'This promo code is not applicable to the selected game.'
        });
      }
    }

    let discount = 0;
    if (amount) {
      if (offer.discountType === 'percentage') {
        discount = Math.round((amount * offer.discountValue) / 100);
        if (offer.maxDiscount && discount > offer.maxDiscount) {
          discount = offer.maxDiscount;
        }
      } else {
        discount = Math.min(offer.discountValue, amount);
      }
    }

    res.json({
      success: true,
      message: `Coupon '${offer.code}' applied!`,
      data: {
        code: offer.code,
        discountType: offer.discountType,
        discountValue: offer.discountValue,
        calculatedDiscount: discount
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all offers for Admin
// @route   GET /api/admin/offers
// @access  Admin
const getAdminOffers = async (req, res, next) => {
  try {
    const offers = await Offer.find().populate('applicableGameIds', 'name').sort({ createdAt: -1 });
    res.json({
      success: true,
      data: offers
    });
  } catch (error) {
    next(error);
  }
};

const normalizeOfferEndDate = (endAtVal) => {
  const d = new Date(endAtVal);
  if (isNaN(d.getTime())) return d;
  // If date was submitted as YYYY-MM-DD (UTC midnight), keep it valid through the end of that day
  if (
    typeof endAtVal === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(endAtVal.trim())
  ) {
    d.setHours(23, 59, 59, 999);
  } else if (d.getUTCHours() === 0 && d.getUTCMinutes() === 0 && d.getUTCSeconds() === 0) {
    d.setUTCHours(23, 59, 59, 999);
  }
  return d;
};

// @desc    Create an offer
// @route   POST /api/admin/offers
// @access  Admin
const createOffer = async (req, res, next) => {
  try {
    const {
      code,
      title,
      description,
      discountType,
      discountValue,
      maxDiscount,
      applicableGameIds,
      startAt,
      endAt,
      usageLimit,
      minimumBookingAmount,
      isActive
    } = req.body;

    const offer = await Offer.create({
      code: code.trim().toUpperCase(),
      title: title.trim(),
      description: description || '',
      discountType: discountType || 'percentage',
      discountValue: Number(discountValue),
      maxDiscount: maxDiscount ? Number(maxDiscount) : null,
      applicableGameIds: applicableGameIds || [],
      startAt: new Date(startAt),
      endAt: normalizeOfferEndDate(endAt),
      usageLimit: usageLimit !== undefined ? Number(usageLimit) : 500,
      minimumBookingAmount: Number(minimumBookingAmount) || 0,
      isActive: isActive !== undefined ? isActive : true
    });

    res.status(201).json({
      success: true,
      message: 'Offer created successfully.',
      data: offer
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update an offer
// @route   PUT /api/admin/offers/:id
// @access  Admin
const updateOffer = async (req, res, next) => {
  try {
    const { id } = req.params;
    const safeUpdates = pickAllowed(req.body, OFFER_UPDATABLE_FIELDS);
    if (safeUpdates.code) safeUpdates.code = safeUpdates.code.trim().toUpperCase();
    if (safeUpdates.endAt) safeUpdates.endAt = normalizeOfferEndDate(safeUpdates.endAt);

    const offer = await Offer.findByIdAndUpdate(id, safeUpdates, { new: true, runValidators: true });
    if (!offer) {
      return res.status(404).json({ success: false, message: 'Offer not found' });
    }

    res.json({
      success: true,
      message: 'Offer updated successfully.',
      data: offer
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete an offer
// @route   DELETE /api/admin/offers/:id
// @access  Admin
const deleteOffer = async (req, res, next) => {
  try {
    const { id } = req.params;
    await Offer.findByIdAndDelete(id);
    res.json({ success: true, message: 'Offer deleted successfully.' });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getOffers,
  validateCoupon,
  getAdminOffers,
  createOffer,
  updateOffer,
  deleteOffer
};

