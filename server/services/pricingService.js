const Offer = require('../models/Offer');
const { getVenueDateParts } = require('../utils/helpers');

/**
 * Calculates pricing for a reservation request on the backend.
 *
 * @param {Object} game - Game document or lean object
 * @param {Object} resource - Resource document or lean object (optional for overrides)
 * @param {Date} startAt - Booking start timestamp
 * @param {Number} durationMinutes - Booking duration in minutes
 * @param {String} promoCode - Optional promo code applied
 * @returns {Object} Price calculation breakdown and snapshot
 */
const calculateBookingPrice = async (game, resource, startAt, durationMinutes, promoCode = null) => {
  // Determine applicable pricing configuration
  const basePrice = (resource && resource.pricingOverride && resource.pricingOverride.basePrice != null)
    ? resource.pricingOverride.basePrice
    : game.pricingConfiguration.basePrice;

  const priceUnit = (resource && resource.pricingOverride && resource.pricingOverride.priceUnit)
    ? resource.pricingOverride.priceUnit
    : (game.pricingConfiguration.priceUnit || 'per_hour');

  // Convert to hourly equivalent rate
  let hourlyEquivalent = priceUnit === 'per_30_min' ? basePrice * 2 : basePrice;

  // Check if weekend (Saturday: 6, Sunday: 0) in venue timezone
  const venueParts = getVenueDateParts(startAt);
  const dayOfWeek = venueParts.dayOfWeek;
  const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
  const weekendMultiplier = (isWeekend && game.pricingConfiguration.weekendMultiplier)
    ? game.pricingConfiguration.weekendMultiplier
    : 1.0;

  // Check if peak hours apply
  let peakRateApplied = false;
  if (game.pricingConfiguration.peakPrice && game.pricingConfiguration.peakHoursStart && game.pricingConfiguration.peakHoursEnd) {
    const startHour = venueParts.hours;
    const startMinute = venueParts.minutes;
    const currentMinutesFromMidnight = startHour * 60 + startMinute;

    const [pStartH, pStartM] = game.pricingConfiguration.peakHoursStart.split(':').map(Number);
    const [pEndH, pEndM] = game.pricingConfiguration.peakHoursEnd.split(':').map(Number);
    const peakStartMinutes = pStartH * 60 + (pStartM || 0);
    const peakEndMinutes = pEndH * 60 + (pEndM || 0);

    if (currentMinutesFromMidnight >= peakStartMinutes && currentMinutesFromMidnight < peakEndMinutes) {
      hourlyEquivalent = game.pricingConfiguration.peakPrice;
      peakRateApplied = true;
    }
  }

  // Calculate rate with weekend multiplier
  const effectiveHourlyRate = Math.round(hourlyEquivalent * weekendMultiplier);

  // Subtotal calculated strictly by exact minutes
  // e.g. 60 mins = 1.0 * hourlyRate; 30 mins = 0.5 * hourlyRate; 90 mins = 1.5 * hourlyRate
  const durationHours = durationMinutes / 60;
  const subtotal = Math.round(effectiveHourlyRate * durationHours);

  // Process promo code if provided
  let discountAmount = 0;
  let appliedOffer = null;
  let promoStatus = 'none';
  let promoMessage = null;

  if (promoCode && promoCode.trim() !== '') {
    const cleanCode = promoCode.trim().toUpperCase();
    const now = new Date();
    const offer = await Offer.findOne({ code: cleanCode });

    if (!offer || !offer.isActive) {
      promoStatus = 'invalid';
      promoMessage = `Promo code '${cleanCode}' is invalid or inactive.`;
    } else if (now < new Date(offer.startAt) || now > new Date(offer.endAt)) {
      promoStatus = 'invalid';
      promoMessage = `Promo code '${cleanCode}' is expired or not yet active.`;
    } else if (offer.usageLimit && offer.usageCount >= offer.usageLimit) {
      promoStatus = 'invalid';
      promoMessage = `Promo code '${cleanCode}' has reached its maximum redemptions.`;
    } else if (offer.minimumBookingAmount && subtotal < offer.minimumBookingAmount) {
      promoStatus = 'invalid';
      promoMessage = `Minimum booking amount of ₹${offer.minimumBookingAmount} required for '${cleanCode}'.`;
    } else if (
      offer.applicableGameIds &&
      offer.applicableGameIds.length > 0 &&
      !offer.applicableGameIds.some((id) => id.toString() === game._id.toString())
    ) {
      promoStatus = 'invalid';
      promoMessage = `Promo code '${cleanCode}' is not applicable to ${game.name}.`;
    } else {
      if (offer.discountType === 'percentage') {
        let calcDiscount = Math.round((subtotal * offer.discountValue) / 100);
        if (offer.maxDiscount && calcDiscount > offer.maxDiscount) {
          calcDiscount = offer.maxDiscount;
        }
        discountAmount = calcDiscount;
      } else if (offer.discountType === 'fixed') {
        discountAmount = Math.min(offer.discountValue, subtotal);
      }
      appliedOffer = offer;
      promoStatus = 'applied';
      promoMessage = `Coupon '${cleanCode}' applied! Saving ₹${discountAmount}.`;
    }
  }

  const totalAmount = Math.max(0, subtotal - discountAmount);

  // Snapshot to store permanently on the booking document
  const pricingSnapshot = {
    baseRate: basePrice,
    priceUnit,
    hourlyEquivalent: effectiveHourlyRate,
    peakRateApplied,
    weekendMultiplierApplied: weekendMultiplier,
    appliedOfferCode: appliedOffer ? appliedOffer.code : null,
    discountPercentage: appliedOffer && appliedOffer.discountType === 'percentage' ? appliedOffer.discountValue : 0
  };

  return {
    subtotal,
    discountAmount,
    totalAmount,
    appliedOffer,
    promoStatus,
    promoMessage,
    pricingSnapshot
  };
};

module.exports = { calculateBookingPrice };

