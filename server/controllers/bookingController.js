const mongoose = require('mongoose');
const Booking = require('../models/Booking');
const Game = require('../models/Game');
const Resource = require('../models/Resource');
const User = require('../models/User');
const SiteSettings = require('../models/SiteSettings');
const Offer = require('../models/Offer');
const AuditLog = require('../models/AuditLog');
const {
  generateBookingReference,
  generateOrderId,
  calculateEndTime,
  createVenueDate,
  getVenueDateParts
} = require('../utils/helpers');
const { calculateBookingPrice } = require('../services/pricingService');
const { checkResourceConflict, getAvailableSlots } = require('../services/availabilityService');
const { sendBookingConfirmationEmail, sendBookingCancellationEmail } = require('../services/emailService');
const { isValidPersonName, isValidPhoneNumber } = require('../utils/phoneHelper');

const isAdminUser = (user) => Boolean(user && user.role === 'admin');
const isStaffWithPermission = (user, ...perms) => {
  if (!user || user.role !== 'staff') return false;
  if (perms.length === 0) return true;
  const userPerms = Array.isArray(user.permissions) ? user.permissions : [];
  return perms.some((p) => userPerms.includes(p));
};

const stripPaymentFieldsForStaff = (bookingDoc, user) => {
  if (!bookingDoc || !user || user.role !== 'staff') return bookingDoc;
  const obj = typeof bookingDoc.toObject === 'function' ? bookingDoc.toObject() : { ...bookingDoc };
  delete obj.extraAmount;
  delete obj.subtotal;
  delete obj.discountAmount;
  delete obj.depositAmount;
  delete obj.totalAmount;
  delete obj.paymentStatus;
  delete obj.paymentTiming;
  delete obj.paymentMode;
  delete obj.amountReceived;
  delete obj.paidAt;
  delete obj.paymentReference;
  delete obj.refundAmount;
  delete obj.refundMode;
  delete obj.refundedAt;
  delete obj.refundReference;
  delete obj.refundReason;
  delete obj.pricingSnapshot;
  return obj;
};

// @desc    Create a new booking (Customer or Guest)
// @route   POST /api/bookings
// @access  Public (Guest) or Private (Customer)
const createBooking = async (req, res, next) => {
  try {
    const {
      gameId,
      resourceId,
      date,
      time,
      durationMinutes,
      customerName,
      customerEmail,
      customerPhone,
      notes,
      promoCode
    } = req.body;

    if (!req.user && promoCode && String(promoCode).trim() !== '') {
      return res.status(403).json({
        success: false,
        message: 'Coupon codes are available only for registered members. Please sign in to use a coupon.'
      });
    }

    const settings = (await SiteSettings.findOne()) || {};
    const bookingSettings = settings.bookingSettings || {};

    // 1. Resolve Customer Details (Logged-in users auto-fill from account; Guests only need Name + Mobile)
    let resolvedName = customerName ? customerName.trim() : '';
    let resolvedEmail = customerEmail ? customerEmail.trim().toLowerCase() : '';
    let resolvedPhone = customerPhone ? customerPhone.trim() : '';

    if (req.user) {
      resolvedName = resolvedName || req.user.name || 'Space8 Member';
      resolvedEmail = resolvedEmail || req.user.email;
      resolvedPhone = resolvedPhone || req.user.phone || '';
    } else {
      if (!resolvedName || !resolvedPhone) {
        return res.status(400).json({
          success: false,
          message: 'Please provide your full name and mobile number to complete the booking.'
        });
      }
      if (!isValidPersonName(resolvedName)) {
        return res.status(400).json({
          success: false,
          message: 'Please enter a valid full name (letters only, at least 2 characters).'
        });
      }
      if (!isValidPhoneNumber(resolvedPhone)) {
        return res.status(400).json({
          success: false,
          message: 'Please enter a valid 10-digit mobile number (e.g. +91 98765 43210).'
        });
      }
      if (!resolvedEmail) {
        const cleanDigits = resolvedPhone.replace(/[^a-zA-Z0-9]/g, '') || Date.now();
        resolvedEmail = `guest_${cleanDigits}_${Date.now().toString(36)}@space8.local`;
      }
    }

    // 2. Validate Game
    const game = await Game.findById(gameId);
    if (!game || !game.isActive || !game.onlineBookingEnabled) {
      return res.status(400).json({
        success: false,
        message: 'Selected game is currently unavailable for online booking.'
      });
    }

    // 3. Validate Date & Time in venue timezone
    const timeZone = settings.timeZone || 'Asia/Kolkata';
    const [year, month, day] = date.split('-').map(Number);
    const [hours, minutes] = time.split(':').map(Number);
    const startAt = createVenueDate(year, month, day, hours, minutes, 0, 0, timeZone);

    const duration = parseInt(durationMinutes, 10);
    const endAt = calculateEndTime(startAt, duration);

    // Prevent bookings in the past
    const now = new Date();
    if (startAt <= now) {
      return res.status(400).json({
        success: false,
        message: 'Booking start time must be in the future.'
      });
    }

    // Check advance booking window (strictly latest 4 days: today + next 3 days)
    const nowParts = getVenueDateParts(now, timeZone);
    const maxWindowDays = Math.min(game.advanceBookingDays || bookingSettings.maxAdvanceDays || 3, 3);
    const maxEnd = createVenueDate(nowParts.year, nowParts.month, nowParts.day + maxWindowDays, 23, 59, 59, 999, timeZone);
    if (startAt > maxEnd) {
      return res.status(400).json({
        success: false,
        message: `Bookings can only be scheduled within the latest ${maxWindowDays + 1} days.`
      });
    }

    // 4. Resolve Resource (Specific or Auto-Assign)
    let assignedResource = null;

    if (resourceId && resourceId !== 'auto') {
      assignedResource = await Resource.findById(resourceId);
      if (!assignedResource || !assignedResource.isActive) {
        return res.status(400).json({
          success: false,
          message: 'Selected table or station is not active.'
        });
      }
      if (assignedResource.gameId.toString() !== game._id.toString()) {
        return res.status(400).json({
          success: false,
          message: 'Selected resource does not belong to this game.'
        });
      }

      // Check conflict for this resource
      const conflictCheck = await checkResourceConflict(assignedResource._id, startAt, endAt);
      if (conflictCheck.hasConflict) {
        return res.status(409).json({
          success: false,
          message: conflictCheck.reason || 'This table is already booked for the selected time.'
        });
      }
    } else {
      // Auto-assign first available resource for this game
      const candidateResources = await Resource.find({ gameId: game._id, isActive: true });
      if (candidateResources.length === 0) {
        return res.status(400).json({
          success: false,
          message: 'No active tables available for this game.'
        });
      }

      for (const resCandidate of candidateResources) {
        const conflictCheck = await checkResourceConflict(resCandidate._id, startAt, endAt);
        if (!conflictCheck.hasConflict) {
          assignedResource = resCandidate;
          break;
        }
      }

      if (!assignedResource) {
        return res.status(409).json({
          success: false,
          message: 'All tables/stations for this game are fully booked during the selected time slot.'
        });
      }
    }

    // 5. Backend Price Recalculation (Never trust client prices)
    const priceCalc = await calculateBookingPrice(
      game,
      assignedResource,
      startAt,
      duration,
      promoCode
    );

    // Pay After Play policy: no upfront deposit or pre-payment collected during online booking
    const depositRequired = 0;

    // 6. Generate Unique Booking Reference & Order ID
    const bookingReference = generateBookingReference();
    const orderId = generateOrderId();

    // 7. Concurrency-Safe Save with strict overlap prevention
    // Query directly inside an atomic check to guarantee no concurrent duplicate
    const overlapExisting = await Booking.findOne({
      resourceId: assignedResource._id,
      bookingStatus: { $in: ['confirmed', 'pending'] },
      startAt: { $lt: endAt },
      endAt: { $gt: startAt }
    });

    if (overlapExisting) {
      return res.status(409).json({
        success: false,
        message: 'This time slot was just claimed by another player. Please select another slot or table.'
      });
    }

    const booking = await Booking.create({
      bookingReference,
      orderId,
      customerId: req.user ? req.user._id : null,
      customerName: resolvedName,
      customerEmail: resolvedEmail,
      customerPhone: resolvedPhone,
      gameId: game._id,
      resourceId: assignedResource._id,
      startAt,
      endAt,
      durationMinutes: duration,
      pricingSnapshot: priceCalc.pricingSnapshot,
      subtotal: priceCalc.subtotal,
      discountAmount: priceCalc.discountAmount,
      depositAmount: 0,
      totalAmount: priceCalc.totalAmount,
      currency: settings.currency || 'INR',
      bookingStatus: 'confirmed', // Confirmed booking
      bookingSource: 'website',
      paymentStatus: 'unpaid',
      paymentTiming: 'pay_after_play',
      notes: notes ? notes.trim() : ''
    });

    // Increment promo usage if applied
    if (priceCalc.appliedOffer) {
      await Offer.findByIdAndUpdate(priceCalc.appliedOffer._id, { $inc: { usageCount: 1 } });
    }

    // Send confirmation email asynchronously only when a real customer email is provided
    if (resolvedEmail && !resolvedEmail.endsWith('.local')) {
      sendBookingConfirmationEmail(booking, game.name, assignedResource.name).catch(err => {
        console.error('[Async Email Error]', err.message);
      });
    }

    // Populate game and resource for response
    const populatedBooking = await Booking.findById(booking._id)
      .populate('gameId', 'name category coverImage')
      .populate('resourceId', 'name resourceCode');

    res.status(201).json({
      success: true,
      message: 'Reservation confirmed successfully!',
      data: populatedBooking
    });
  } catch (error) {
    next(error);
  }
};

// Build owner query matching user ID, email, or phone number (for merged guest bookings)
const buildCustomerOwnerFilter = (user) => {
  const conditions = [{ customerId: user._id }];
  if (user.email) {
    conditions.push({ customerEmail: user.email.toLowerCase() });
  }
  if (user.phone) {
    const cleanPhone = String(user.phone).trim();
    const digits = cleanPhone.replace(/\D/g, '');
    const last10 = digits.length >= 10 ? digits.slice(-10) : digits;
    if (last10) {
      const escaped = last10.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      conditions.push({ customerPhone: { $regex: `${escaped}$` } });
    } else if (cleanPhone) {
      conditions.push({ customerPhone: cleanPhone });
    }
  }
  return { $or: conditions };
};

// @desc    Get logged in customer's bookings
// @route   GET /api/bookings/my
// @access  Private (Customer)
const getMyBookings = async (req, res, next) => {
  try {
    const bookings = await Booking.find(buildCustomerOwnerFilter(req.user))
      .populate('gameId', 'name category coverImage advanceBookingDays bookingIncrement pricingConfiguration')
      .populate('resourceId', 'name resourceCode')
      .sort({ startAt: -1 });

    res.json({
      success: true,
      count: bookings.length,
      data: bookings
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single booking by ID or reference (Secure lookup)
// @route   GET /api/bookings/:identifier
// @access  Public / Private (Scoped)
const getBookingByIdentifier = async (req, res, next) => {
  try {
    const { identifier } = req.params;
    let query = {};

    if (mongoose.Types.ObjectId.isValid(identifier)) {
      query = { _id: identifier };
    } else {
      const upper = identifier.toUpperCase();
      query = { $or: [{ bookingReference: upper }, { orderId: upper }] };
    }

    const booking = await Booking.findOne(query)
      .populate('gameId', 'name category coverImage rules')
      .populate('resourceId', 'name resourceCode');

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: 'Reservation not found.'
      });
    }

    const { escapeRegex, buildFlexiblePhoneRegex } = require('../utils/phoneHelper');

    // Authorization check:
    // - Raw MongoDB _id always requires authentication.
    // - Registered member bookings (customerId present) require authentication and matching owner/admin/staff.
    // - Guest bookings (!customerId) allow receipt lookup by bookingReference/orderId when unauthenticated,
    //   but if a logged-in customer accesses a guest booking, verify they own it.
    const isRawIdLookup = mongoose.Types.ObjectId.isValid(identifier);
    const hasAdminOrBookingAccess =
      req.user &&
      (isAdminUser(req.user) || isStaffWithPermission(req.user, 'bookings', 'calendar'));

    if (isRawIdLookup && !req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required to inspect booking by internal ID.'
      });
    }

    if (booking.customerId) {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          message: 'Please sign in to view this member reservation.'
        });
      }
      if (!hasAdminOrBookingAccess && !isMatchingCustomerOwner(booking, req.user)) {
        return res.status(403).json({
          success: false,
          message: 'Access forbidden. You do not have permission to view this reservation.'
        });
      }
    } else if (req.user && !hasAdminOrBookingAccess) {
      if (!isMatchingCustomerOwner(booking, req.user)) {
        return res.status(403).json({
          success: false,
          message: 'Access forbidden. You do not have permission to view this reservation.'
        });
      }
    }

    res.json({
      success: true,
      data: stripPaymentFieldsForStaff(booking, req.user)
    });
  } catch (error) {
    next(error);
  }
};

const normalizeLast10Digits = (phone) => {
  const digits = String(phone || '').replace(/\D/g, '');
  return digits.length >= 10 ? digits.slice(-10) : digits;
};

const isMatchingCustomerOwner = (booking, user) => {
  if (!booking || !user) return false;
  if (booking.customerId && booking.customerId.toString() === user._id.toString()) {
    return true;
  }
  if (user.email && booking.customerEmail && booking.customerEmail.toLowerCase() === user.email.toLowerCase()) {
    return true;
  }
  const userPhone = normalizeLast10Digits(user.phone);
  const bookingPhone = normalizeLast10Digits(booking.customerPhone);
  if (userPhone && bookingPhone && userPhone === bookingPhone) {
    return true;
  }
  return false;
};

const verifyBookingManageAccess = (booking, req) => {
  if (req.user) {
    const isOps = isAdminUser(req.user) || isStaffWithPermission(req.user, 'bookings');
    if (isOps) {
      return { authorized: true, isOps: true };
    }
    if (isMatchingCustomerOwner(booking, req.user)) {
      return { authorized: true, isOps: false };
    }
    return {
      authorized: false,
      status: 403,
      message: 'Unauthorized. You cannot modify someone else’s reservation.'
    };
  }

  // Unauthenticated guest verification: only guest bookings (no customerId) with matching Ref/OrderId + Phone/Email
  if (booking.customerId) {
    return {
      authorized: false,
      status: 401,
      message: 'Please sign in to manage this reservation.'
    };
  }

  const { bookingReference, orderId, customerPhone, email } = req.body || {};
  const suppliedRef = String(bookingReference || orderId || '').trim().toUpperCase();
  const refMatches =
    suppliedRef &&
    (suppliedRef === String(booking.bookingReference || '').toUpperCase() ||
      (booking.orderId && suppliedRef === String(booking.orderId).toUpperCase()));

  const suppliedPhone = normalizeLast10Digits(customerPhone);
  const bookingPhone = normalizeLast10Digits(booking.customerPhone);
  const phoneMatches = suppliedPhone && bookingPhone && suppliedPhone === bookingPhone;
  const emailMatches =
    email &&
    booking.customerEmail &&
    String(email).trim().toLowerCase() === booking.customerEmail.toLowerCase();

  if (refMatches && (phoneMatches || emailMatches)) {
    return { authorized: true, isOps: false };
  }

  return {
    authorized: false,
    status: 401,
    message: 'Authentication or matching guest booking reference and mobile number required.'
  };
};

// @desc    Cancel booking (Customer / Verified Guest)
// @route   PATCH /api/bookings/:id/cancel
// @access  Public (Verified Guest) / Private (Owner Customer, Admin, Staff)
const cancelBooking = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { cancellationReason } = req.body;

    const booking = await Booking.findById(id).populate('gameId resourceId');
    if (!booking) {
      return res.status(404).json({ success: false, message: 'Reservation not found' });
    }

    const access = verifyBookingManageAccess(booking, req);
    if (!access.authorized) {
      return res.status(access.status).json({
        success: false,
        message: access.message
      });
    }

    if (booking.bookingStatus === 'cancelled') {
      return res.status(400).json({
        success: false,
        message: 'This booking has already been cancelled.'
      });
    }

    if (booking.bookingStatus === 'completed') {
      return res.status(400).json({
        success: false,
        message: 'Past completed sessions cannot be cancelled.'
      });
    }

    // Check cancellation policy deadline (1 hour prior to playing time)
    const settings = (await SiteSettings.findOne()) || {};
    const configuredHours = settings.cancellationPolicy?.allowedHoursBefore;
    const allowedHours = configuredHours && configuredHours !== 2 ? Number(configuredHours) : 1;
    const deadline = new Date(booking.startAt.getTime() - allowedHours * 60 * 60 * 1000);
    const now = new Date();

    if (!access.isOps && now > deadline) {
      return res.status(400).json({
        success: false,
        message: `Cancellations are only permitted at least ${allowedHours} hour${allowedHours === 1 ? '' : 's'} prior to the session start time.`
      });
    }

    booking.bookingStatus = 'cancelled';
    booking.cancellationReason = cancellationReason || 'Cancelled by customer';
    booking.cancelledAt = new Date();
    booking.cancelledBy = access.isOps ? 'admin' : 'customer';

    await booking.save();

    // Send cancellation notification
    sendBookingCancellationEmail(booking, booking.cancellationReason).catch(err => {
      console.error('[Async Cancellation Email Error]', err.message);
    });

    res.json({
      success: true,
      message: 'Reservation cancelled successfully. The resource has been released.',
      data: booking
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Reschedule / change booking slot (permitted >1 hour before startAt)
// @route   PATCH /api/bookings/:id/reschedule
// @access  Public (Verified Guest) / Private (Owner Customer, Admin, Staff)
const rescheduleBooking = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { date, time, resourceId } = req.body;

    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({ success: false, message: 'Valid date (YYYY-MM-DD) is required.' });
    }
    if (!time || !/^\d{2}:\d{2}$/.test(time)) {
      return res.status(400).json({ success: false, message: 'Valid start time (HH:mm) is required.' });
    }

    const booking = await Booking.findById(id).populate('gameId resourceId');
    if (!booking) {
      return res.status(404).json({ success: false, message: 'Reservation not found.' });
    }

    const access = verifyBookingManageAccess(booking, req);
    if (!access.authorized) {
      return res.status(access.status).json({
        success: false,
        message: access.message
      });
    }
    const hasOpsAccess = access.isOps;

    if (!['confirmed', 'pending'].includes(booking.bookingStatus)) {
      return res.status(400).json({
        success: false,
        message: `Cannot change slot for a reservation with status "${booking.bookingStatus}".`
      });
    }

    if (booking.sessionStatus === 'in_progress') {
      return res.status(400).json({
        success: false,
        message: 'Cannot change slot while a session is already in progress.'
      });
    }

    // Strict 1-hour cutoff rule before scheduled booking time
    const now = new Date();
    const RESCHEDULE_CUTOFF_HOURS = 1;
    const cutoffDeadline = new Date(booking.startAt.getTime() - RESCHEDULE_CUTOFF_HOURS * 60 * 60 * 1000);
    if (!hasOpsAccess && now >= cutoffDeadline) {
      return res.status(400).json({
        success: false,
        message: 'Slot changes are only permitted more than 1 hour before your scheduled booking time.'
      });
    }

    const game = await Game.findById(booking.gameId?._id || booking.gameId);
    if (!game || !game.isActive || !game.onlineBookingEnabled) {
      return res.status(400).json({
        success: false,
        message: 'Selected game is currently unavailable for online scheduling.'
      });
    }

    const settings = (await SiteSettings.findOne()) || {};
    const timeZone = settings.timeZone || 'Asia/Kolkata';

    const [year, month, day] = date.split('-').map(Number);
    const [hours, minutes] = time.split(':').map(Number);
    const newStartAt = createVenueDate(year, month, day, hours, minutes, 0, 0, timeZone);
    const duration = booking.durationMinutes || 60;
    const newEndAt = calculateEndTime(newStartAt, duration);

    if (newStartAt <= now) {
      return res.status(400).json({
        success: false,
        message: 'The new slot start time must be in the future.'
      });
    }

    const nowParts = getVenueDateParts(now, timeZone);
    const maxWindowDays = Math.min(game.advanceBookingDays || settings.bookingSettings?.maxAdvanceDays || 3, 3);
    const maxEnd = createVenueDate(nowParts.year, nowParts.month, nowParts.day + maxWindowDays, 23, 59, 59, 999, timeZone);
    if (newStartAt > maxEnd) {
      return res.status(400).json({
        success: false,
        message: `Bookings can only be scheduled within the latest ${maxWindowDays + 1} days.`
      });
    }

    // Verify new slot against business hours, breaks, maintenance, and availability (excluding this booking)
    const targetResourceParam = resourceId && resourceId !== 'auto' ? resourceId : null;
    const availability = await getAvailableSlots(game, date, duration, targetResourceParam, booking._id);
    if (!availability.isAvailable) {
      return res.status(400).json({
        success: false,
        message: availability.reason || 'No slots available on the selected date.'
      });
    }

    const matchingSlot = availability.slots.find((s) => s.time === time);
    if (!matchingSlot || !matchingSlot.availableResources || matchingSlot.availableResources.length === 0) {
      return res.status(409).json({
        success: false,
        message: 'Selected time slot is no longer available. Please pick another time.'
      });
    }

    let assignedResource = null;
    if (targetResourceParam) {
      assignedResource = await Resource.findById(targetResourceParam);
      if (!assignedResource || !assignedResource.isActive || assignedResource.gameId.toString() !== game._id.toString()) {
        return res.status(400).json({ success: false, message: 'Selected table or station is invalid.' });
      }
      const conflictCheck = await checkResourceConflict(assignedResource._id, newStartAt, newEndAt, booking._id);
      if (conflictCheck.hasConflict) {
        return res.status(409).json({ success: false, message: conflictCheck.reason });
      }
    } else {
      // Prefer same table if free, else pick first free table
      const currentResId = booking.resourceId?._id?.toString() || booking.resourceId?.toString();
      const sameTableCandidate = matchingSlot.availableResources.find((r) => r._id.toString() === currentResId);
      const chosenId = sameTableCandidate ? sameTableCandidate._id : matchingSlot.availableResources[0]._id;
      assignedResource = await Resource.findById(chosenId);
      const conflictCheck = await checkResourceConflict(assignedResource._id, newStartAt, newEndAt, booking._id);
      if (conflictCheck.hasConflict) {
        return res.status(409).json({ success: false, message: conflictCheck.reason });
      }
    }

    // Final atomic overlap check excluding this booking
    const overlapExisting = await Booking.findOne({
      _id: { $ne: booking._id },
      resourceId: assignedResource._id,
      bookingStatus: { $in: ['confirmed', 'pending'] },
      startAt: { $lt: newEndAt },
      endAt: { $gt: newStartAt }
    });

    if (overlapExisting) {
      return res.status(409).json({
        success: false,
        message: 'This slot was just claimed by another player. Please choose another time.'
      });
    }

    const previousStartAt = booking.startAt;

    // Recalculate price on backend if booking has not already been paid
    if (booking.paymentStatus !== 'paid') {
      const promoCode = booking.pricingSnapshot?.appliedOfferCode || null;
      const priceCalc = await calculateBookingPrice(game, assignedResource, newStartAt, duration, promoCode);
      booking.pricingSnapshot = priceCalc.pricingSnapshot;
      booking.subtotal = priceCalc.subtotal;
      booking.discountAmount = priceCalc.discountAmount;
      booking.totalAmount = priceCalc.totalAmount;
    }

    booking.resourceId = assignedResource._id;
    booking.startAt = newStartAt;
    booking.endAt = newEndAt;
    booking.sessionStatus = 'scheduled';
    booking.actualStartTime = null;
    booking.sessionEndTime = null;
    booking.timeEndedNotified = false;
    booking.timeEndedNotifiedAdmin = false;
    booking.timeEndedNotifiedCustomer = false;

    await booking.save();

    await AuditLog.create({
      userId: req.user._id,
      action: 'RESCHEDULE_BOOKING_SLOT',
      resourceType: 'Booking',
      resourceId: booking._id.toString(),
      details: {
        bookingReference: booking.bookingReference,
        previousStartAt,
        newStartAt,
        resourceName: assignedResource.name
      }
    });

    sendBookingConfirmationEmail(booking, game.name, assignedResource.name).catch((err) => {
      console.error('[Async Reschedule Email Error]', err.message);
    });

    const populated = await Booking.findById(booking._id)
      .populate('gameId', 'name category coverImage advanceBookingDays bookingIncrement pricingConfiguration')
      .populate('resourceId', 'name resourceCode');

    res.json({
      success: true,
      message: 'Booking slot updated successfully!',
      data: stripPaymentFieldsForStaff(populated, req.user)
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all bookings (Admin) with filtering, search, pagination
// @route   GET /api/admin/bookings
// @access  Admin
const getAdminBookings = async (req, res, next) => {
  try {
    await closeExpiredSessions();

    const {
      search,
      status,
      gameId,
      resourceId,
      date,
      startDate,
      endDate,
      paymentStatus,
      page = 1,
      limit = 20
    } = req.query;

    const query = {};

    if (status && status !== 'all') {
      if (status === 'recently_completed') {
        query.bookingStatus = 'completed';
      } else {
        query.bookingStatus = status;
      }
    }

    if (paymentStatus && paymentStatus !== 'all' && req.user.role === 'admin') {
      if (paymentStatus === 'pending_payment') {
        query.paymentStatus = { $in: ['unpaid', 'pending', 'partially_paid'] };
        if (!status || status === 'all') {
          query.bookingStatus = { $nin: ['cancelled', 'no_show'] };
        }
      } else {
        query.paymentStatus = paymentStatus;
      }
    }

    if (gameId && gameId !== 'all') {
      query.gameId = gameId;
    }

    if (resourceId && resourceId !== 'all') {
      query.resourceId = resourceId;
    }

    // Exact date filter or range
    if (date) {
      const [y, m, d] = date.split('-').map(Number);
      const startOfDay = new Date(y, m - 1, d, 0, 0, 0);
      const endOfDay = new Date(y, m - 1, d, 23, 59, 59);
      query.startAt = { $gte: startOfDay, $lte: endOfDay };
    } else if (startDate || endDate) {
      query.startAt = {};
      if (startDate) query.startAt.$gte = new Date(startDate);
      if (endDate) query.startAt.$lte = new Date(endDate);
    }

    // Search by reference, customer name, email, or phone (flexible phone digit matching)
    if (search && search.trim() !== '') {
      const { escapeRegex, buildFlexiblePhoneRegex } = require('../utils/phoneHelper');
      const trimmed = search.trim();
      const regex = new RegExp(escapeRegex(trimmed), 'i');
      const orClauses = [
        { bookingReference: regex },
        { orderId: regex },
        { customerName: regex },
        { customerEmail: regex },
        { customerPhone: regex }
      ];
      const phoneRegex = buildFlexiblePhoneRegex(trimmed);
      if (phoneRegex) {
        orClauses.push({ customerPhone: phoneRegex });
      }
      query.$or = orClauses;
    }

    const pageNum = parseInt(page, 10) || 1;
    const limitNum = parseInt(limit, 10) || 20;
    const skip = (pageNum - 1) * limitNum;

    const sortOption =
      status === 'recently_completed' || status === 'completed'
        ? { sessionCompletedAt: -1, endAt: -1, updatedAt: -1 }
        : { createdAt: -1, startAt: -1 };

    const [bookings, totalCount] = await Promise.all([
      Booking.find(query)
        .populate('gameId', 'name category')
        .populate('resourceId', 'name resourceCode')
        .sort(sortOption)
        .skip(skip)
        .limit(limitNum),
      Booking.countDocuments(query)
    ]);

    res.json({
      success: true,
      totalCount,
      totalPages: Math.ceil(totalCount / limitNum),
      currentPage: pageNum,
      data: bookings.map((b) => stripPaymentFieldsForStaff(b, req.user))
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Admin: Create manual booking (walk-in desk reservation)
// @route   POST /api/bookings/admin/create
// @access  Admin
const createAdminBooking = async (req, res, next) => {
  try {
    const {
      gameId,
      resourceId,
      date,
      time,
      durationMinutes,
      customerName,
      customerEmail,
      customerPhone,
      notes,
      totalAmount,
      bookingStatus,
      paymentStatus,
      paymentMode,
      amountReceived,
      paymentReference,
      promoCode
    } = req.body;

    // Validate minimum required inputs
    if (!gameId) {
      return res.status(400).json({ success: false, message: 'Game selection is required.' });
    }

    if (!date || !time) {
      return res.status(400).json({ success: false, message: 'Reservation date and time are required.' });
    }

    if (!customerName || !customerName.trim()) {
      return res.status(400).json({ success: false, message: 'Customer name is required.' });
    }

    const resolvedPhone = customerPhone ? customerPhone.trim() : '';

    const game = await Game.findById(gameId);
    if (!game) {
      return res.status(404).json({ success: false, message: 'Selected game does not exist.' });
    }

    const settings = (await SiteSettings.findOne()) || {};
    const timeZone = settings.timeZone || 'Asia/Kolkata';

    const [year, month, day] = date.split('-').map(Number);
    const [hours, minutes] = time.split(':').map(Number);
    const startAt = createVenueDate(year, month, day, hours, minutes, 0, 0, timeZone);
    const duration = parseInt(durationMinutes, 10) || 60;
    const endAt = calculateEndTime(startAt, duration);

    // Resolve resource (explicit ID or auto-assign)
    let assignedResource = null;

    if (resourceId && resourceId !== 'auto' && mongoose.Types.ObjectId.isValid(resourceId)) {
      assignedResource = await Resource.findById(resourceId);
      if (!assignedResource || !assignedResource.isActive) {
        return res.status(400).json({
          success: false,
          message: 'Selected table or station is inactive or not found.'
        });
      }
      if (assignedResource.gameId.toString() !== game._id.toString()) {
        return res.status(400).json({
          success: false,
          message: 'Selected table or resource does not belong to this game.'
        });
      }

      // Check conflict for explicit resource
      const conflictCheck = await checkResourceConflict(assignedResource._id, startAt, endAt);
      if (conflictCheck.hasConflict) {
        return res.status(409).json({
          success: false,
          message: conflictCheck.reason
        });
      }
    } else {
      // Auto-assign: query all active resources belonging to this game
      const activeResources = await Resource.find({ gameId: game._id, isActive: true });
      if (activeResources.length === 0) {
        return res.status(400).json({
          success: false,
          message: 'No active tables or stations configured for this game.'
        });
      }

      for (const resItem of activeResources) {
        const conflict = await checkResourceConflict(resItem._id, startAt, endAt);
        if (!conflict.hasConflict) {
          assignedResource = resItem;
          break;
        }
      }

      if (!assignedResource) {
        return res.status(409).json({
          success: false,
          message: 'All tables/stations for this game are fully booked during the selected time slot.'
        });
      }
    }

    // Resolve customer email (allow walk-in without phone or email; create fallback address)
    const cleanPhone = resolvedPhone.replace(/[^a-zA-Z0-9]/g, '') || Date.now().toString(36);
    const fallbackEmail = `walkin_${cleanPhone}@space8.local`;
    const resolvedEmail = (customerEmail && customerEmail.trim()) ? customerEmail.trim().toLowerCase() : fallbackEmail;

    // Concurrency conflict check on resolved resource
    const overlapExisting = await Booking.findOne({
      resourceId: assignedResource._id,
      bookingStatus: { $in: ['confirmed', 'pending'] },
      startAt: { $lt: endAt },
      endAt: { $gt: startAt }
    });

    if (overlapExisting) {
      return res.status(409).json({
        success: false,
        message: 'This table has just been reserved by another booking for this time slot.'
      });
    }

    // Calculate dynamic pricing (apply optional promoCode if supplied)
    const priceCalc = await calculateBookingPrice(
      game,
      assignedResource,
      startAt,
      duration,
      promoCode || null
    );

    // Apply custom price override and paymentStatus ONLY if caller is admin
    let finalAmount = priceCalc.totalAmount;
    const isCallerAdmin = isAdminUser(req.user);
    if (
      isCallerAdmin &&
      totalAmount !== undefined &&
      totalAmount !== null &&
      totalAmount !== '' &&
      !isNaN(Number(totalAmount))
    ) {
      finalAmount = Math.max(0, Number(totalAmount));
    }

    // Check if customer exists in users collection
    const existingUser = await User.findOne({ email: resolvedEmail });

    const bookingReference = generateBookingReference();
    const orderId = generateOrderId();

    const resolvedPaymentStatus = isCallerAdmin && paymentStatus ? paymentStatus : 'unpaid';
    const isPaidNow = resolvedPaymentStatus === 'paid';

    const booking = await Booking.create({
      bookingReference,
      orderId,
      customerId: existingUser ? existingUser._id : null,
      customerName: customerName.trim(),
      customerEmail: resolvedEmail,
      customerPhone: resolvedPhone,
      gameId: game._id,
      resourceId: assignedResource._id,
      startAt,
      endAt,
      durationMinutes: duration,
      pricingSnapshot: priceCalc.pricingSnapshot,
      subtotal: priceCalc.subtotal,
      discountAmount: priceCalc.discountAmount,
      depositAmount: 0,
      totalAmount: finalAmount,
      bookingStatus: bookingStatus || 'confirmed',
      bookingSource: 'manual',
      paymentStatus: resolvedPaymentStatus,
      paymentTiming: isPaidNow ? 'prepaid' : 'pay_after_play',
      paymentMode: isPaidNow && paymentMode ? paymentMode : null,
      amountReceived: isPaidNow
        ? (amountReceived !== undefined && amountReceived !== '' && !isNaN(Number(amountReceived))
          ? Number(amountReceived)
          : finalAmount)
        : 0,
      paidAt: isPaidNow ? new Date() : null,
      paymentReference: isPaidNow && paymentReference ? paymentReference.trim() : null,
      notes: notes || 'Booked directly via operations desk'
    });

    if (priceCalc.appliedOffer) {
      await Offer.findByIdAndUpdate(priceCalc.appliedOffer._id, { $inc: { usageCount: 1 } });
    }

    await AuditLog.create({
      userId: req.user._id,
      action: 'ADMIN_CREATE_BOOKING',
      resourceType: 'Booking',
      resourceId: booking._id.toString(),
      details: {
        bookingReference,
        customerName: customerName.trim(),
        resourceName: assignedResource.name
      }
    });

    const populated = await Booking.findById(booking._id)
      .populate('gameId', 'name')
      .populate('resourceId', 'name resourceCode');

    res.status(201).json({
      success: true,
      message: 'Walk-in reservation created successfully.',
      data: stripPaymentFieldsForStaff(populated, req.user)
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Admin: Update booking status (confirm, cancel, complete, no_show)
// @route   PATCH /api/admin/bookings/:id/status
// @access  Admin
const updateAdminBookingStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const {
      bookingStatus,
      paymentStatus,
      paymentMode,
      amountReceived,
      paymentReference,
      cancellationReason,
      refundAmount,
      refundMode,
      refundReference,
      refundReason
    } = req.body;

    const booking = await Booking.findById(id).populate('gameId resourceId');
    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found' });
    }

    if (
      (paymentStatus ||
        paymentMode ||
        amountReceived !== undefined ||
        refundAmount !== undefined ||
        refundMode ||
        refundReference ||
        refundReason) &&
      req.user.role !== 'admin'
    ) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. Only administrators can view or modify payment or refund status.'
      });
    }

    if (bookingStatus) {
      booking.bookingStatus = bookingStatus;
      if (bookingStatus === 'cancelled') {
        booking.cancelledAt = new Date();
        booking.cancelledBy = 'admin';
        booking.cancellationReason = cancellationReason || 'Cancelled due to shop/operational issue';
        if (booking.sessionStatus === 'in_progress') {
          booking.sessionStatus = 'completed';
          booking.sessionCompletedAt = new Date();
        }
      }
      if (bookingStatus === 'completed') {
        const closeNow = new Date();
        const wasActiveOrExtended =
          booking.sessionStatus === 'in_progress' ||
          Number(booking.extraMinutes || 0) > 0 ||
          Number(booking.extraAmount || 0) > 0;
        if (wasActiveOrExtended) {
          recalculateExtraTimeOnClose(booking, closeNow);
        }
        booking.sessionStatus = 'completed';
        booking.sessionCompletedAt = closeNow;
        booking.sessionCompletedNotifiedAdmin = false;
        booking.sessionCompletedNotifiedCustomer = false;
      }
    }

    if (paymentStatus && req.user.role === 'admin') {
      booking.paymentStatus = paymentStatus;
      if (paymentStatus === 'paid') {
        if (paymentMode) booking.paymentMode = paymentMode;
        booking.amountReceived =
          amountReceived !== undefined && amountReceived !== '' && !isNaN(Number(amountReceived))
            ? Number(amountReceived)
            : booking.totalAmount;
        booking.paidAt = new Date();
        if (paymentReference !== undefined) {
          booking.paymentReference = paymentReference ? paymentReference.trim() : null;
        }
      } else if (paymentStatus === 'unpaid') {
        booking.paymentMode = null;
        booking.amountReceived = 0;
        booking.paidAt = null;
      } else if (paymentStatus === 'refunded') {
        const defaultRefund =
          Number(booking.amountReceived) > 0
            ? Number(booking.amountReceived)
            : Number(booking.totalAmount) || 0;
        booking.refundAmount =
          refundAmount !== undefined && refundAmount !== '' && !isNaN(Number(refundAmount))
            ? Math.max(0, Number(refundAmount))
            : defaultRefund;
        booking.refundMode = refundMode || booking.paymentMode || 'cash';
        booking.refundedAt = new Date();
        booking.refundReference = refundReference ? refundReference.trim() : null;
        booking.refundReason =
          refundReason || cancellationReason || 'Refunded by lounge administration';
      }
    }

    await booking.save();

    if (
      bookingStatus === 'cancelled' &&
      booking.customerEmail &&
      !booking.customerEmail.endsWith('.local')
    ) {
      sendBookingCancellationEmail(booking, booking.cancellationReason).catch((err) => {
        console.error('[Async Admin Cancellation Email Error]', err.message);
      });
    }

    await AuditLog.create({
      userId: req.user._id,
      action: 'UPDATE_BOOKING_STATUS',
      resourceType: 'Booking',
      resourceId: id,
      details: {
        bookingStatus,
        cancellationReason,
        ...(req.user.role === 'admin'
          ? {
            paymentStatus,
            paymentMode,
            amountReceived,
            refundAmount: booking.refundAmount,
            refundMode: booking.refundMode
          }
          : {})
      }
    });

    const updated = await Booking.findById(id)
      .populate('gameId', 'name')
      .populate('resourceId', 'name resourceCode');

    res.json({
      success: true,
      message: 'Booking status updated successfully.',
      data: stripPaymentFieldsForStaff(updated, req.user)
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Admin: Export bookings as CSV
// @route   GET /api/admin/bookings/export-csv
// @access  Admin
const exportBookingsCSV = async (req, res, next) => {
  try {
    const isAdmin = isAdminUser(req.user);
    const bookings = await Booking.find()
      .populate('gameId', 'name')
      .populate('resourceId', 'name resourceCode')
      .sort({ startAt: -1 })
      .limit(1000);

    let csv = isAdmin
      ? 'Booking Reference,Customer Name,Email,Phone,Game,Resource,Start Time,End Time,Duration (Mins),Total (INR),Booking Status,Payment Status\n'
      : 'Booking Reference,Customer Name,Email,Phone,Game,Resource,Start Time,End Time,Duration (Mins),Booking Status\n';

    for (const b of bookings) {
      const start = new Date(b.startAt).toLocaleString('en-IN');
      const end = new Date(b.endAt).toLocaleString('en-IN');
      const gameName = b.gameId ? b.gameId.name : 'Unknown';
      const resourceName = b.resourceId ? `${b.resourceId.name} (${b.resourceId.resourceCode})` : 'Unassigned';

      if (isAdmin) {
        csv += `"${b.bookingReference}","${b.customerName}","${b.customerEmail}","${b.customerPhone}","${gameName}","${resourceName}","${start}","${end}",${b.durationMinutes},${b.totalAmount},"${b.bookingStatus}","${b.paymentStatus}"\n`;
      } else {
        csv += `"${b.bookingReference}","${b.customerName}","${b.customerEmail}","${b.customerPhone}","${gameName}","${resourceName}","${start}","${end}",${b.durationMinutes},"${b.bookingStatus}"\n`;
      }
    }

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="space8_bookings.csv"');
    res.status(200).send(csv);
  } catch (error) {
    next(error);
  }
};

// @desc    Get next upcoming or currently playing booking ordered by time (not latest created)
// @route   GET /api/bookings/latest
// @access  Private
const getLatestBooking = async (req, res, next) => {
  try {
    await closeExpiredSessions();

    const isAdmin = isAdminUser(req.user);
    const hasStaffDeskAccess = isStaffWithPermission(req.user, 'bookings', 'dashboard', 'calendar');

    if (!isAdmin && !hasStaffDeskAccess && req.user.role === 'staff') {
      return res.json({ success: true, data: null });
    }

    const ownerScope =
      !isAdmin && !hasStaffDeskAccess ? buildCustomerOwnerFilter(req.user) : {};

    const now = new Date();
    const graceCutoff = new Date(now.getTime() - 15 * 60 * 1000);

    // 1. Prefer a currently active playing session (in_progress) sorted by earliest end/start
    let booking = await Booking.findOne({
      ...ownerScope,
      bookingStatus: { $in: ['confirmed', 'in_progress'] },
      sessionStatus: 'in_progress'
    })
      .populate('gameId', 'name category coverImage pricingConfiguration')
      .populate('resourceId', 'name resourceCode')
      .sort({ sessionEndTime: 1, startAt: 1 });

    // 2. Otherwise pick the earliest upcoming booking based on scheduled time (startAt ascending)
    if (!booking) {
      booking = await Booking.findOne({
        ...ownerScope,
        bookingStatus: { $in: ['confirmed', 'pending', 'in_progress'] },
        startAt: { $gte: graceCutoff }
      })
        .populate('gameId', 'name category coverImage pricingConfiguration')
        .populate('resourceId', 'name resourceCode')
        .sort({ startAt: 1 });
    }

    // 3. Fallback to most recent non-cancelled booking if no upcoming slots exist
    if (!booking) {
      booking = await Booking.findOne({
        ...ownerScope,
        bookingStatus: { $ne: 'cancelled' }
      })
        .populate('gameId', 'name category coverImage pricingConfiguration')
        .populate('resourceId', 'name resourceCode')
        .sort({ startAt: -1, createdAt: -1 });
    }

    res.json({
      success: true,
      data: stripPaymentFieldsForStaff(booking, req.user) || null
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Automatically close running sessions whose staff-started play time has ended.
 * Note: Sessions only start running when Staff or Admin explicitly starts the timer.
 */
const closeExpiredSessions = async () => {
  const now = new Date();
  await Booking.updateMany(
    {
      bookingStatus: { $in: ['confirmed', 'in_progress'] },
      sessionStatus: 'in_progress',
      sessionEndTime: { $lte: now }
    },
    [
      {
        $set: {
          bookingStatus: 'completed',
          sessionStatus: 'completed',
          sessionCompletedAt: { $ifNull: ['$sessionEndTime', now] },
          timeEndedNotified: true
        }
      }
    ]
  );
};

// @desc    Get active/today's sessions for live timer tracking (current date only, ordered by time)
// @route   GET /api/bookings/active-sessions
// @access  Private
const getActiveSessions = async (req, res, next) => {
  try {
    const isAdmin = isAdminUser(req.user);
    const hasStaffDeskAccess = isStaffWithPermission(req.user, 'bookings', 'dashboard', 'calendar');

    if (req.user.role === 'staff' && !hasStaffDeskAccess) {
      return res.json({ success: true, count: 0, data: [] });
    }

    await closeExpiredSessions();

    const nowParts = getVenueDateParts(new Date());
    const startOfDay = createVenueDate(nowParts.year, nowParts.month, nowParts.day, 0, 0, 0, 0);

    // Keep Time Closed / completed sessions visible for strictly 10 minutes so alerts & quick extra-time work cleanly, then remove them automatically.
    const recentClosedThreshold = new Date(Date.now() - 10 * 60 * 1000);

    let query = {};

    if (!isAdmin && !hasStaffDeskAccess) {
      query = {
        ...buildCustomerOwnerFilter(req.user),
        $or: [
          { bookingStatus: { $in: ['confirmed', 'in_progress'] } },
          { sessionStatus: 'in_progress' },
          {
            bookingStatus: 'completed',
            sessionCompletedAt: { $gte: recentClosedThreshold },
            paymentStatus: { $ne: 'paid' }
          }
        ]
      };
    } else {
      // Admin / Permitted Staff Desk:
      // 1) Currently playing sessions (sessionStatus: 'in_progress')
      // 2) Upcoming today's bookings starting within the next 1 hour (waiting for staff/admin start)
      // 3) Recently closed sessions (strictly last 10m) before auto-removal
      const nowTime = new Date();
      const oneHourAhead = new Date(nowTime.getTime() + 60 * 60 * 1000);
      query = {
        $or: [
          {
            bookingStatus: { $in: ['confirmed', 'in_progress'] },
            sessionStatus: 'in_progress'
          },
          {
            bookingStatus: 'confirmed',
            sessionStatus: { $ne: 'completed' },
            startAt: { $gte: startOfDay, $lte: oneHourAhead },
            endAt: { $gt: new Date(nowTime.getTime() - 10 * 60 * 1000) }
          },
          {
            bookingStatus: 'completed',
            sessionCompletedAt: { $gte: recentClosedThreshold },
            paymentStatus: { $ne: 'paid' }
          }
        ]
      };
    }

    const sessions = await Booking.find(query)
      .populate('gameId', 'name category coverImage')
      .populate('resourceId', 'name resourceCode')
      .sort({ startAt: 1 });

    res.json({
      success: true,
      count: sessions.length,
      data: sessions.map((s) => stripPaymentFieldsForStaff(s, req.user))
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Start session timer (Strictly Admin or Staff with 'bookings' permission)
// @route   PATCH /api/bookings/:id/session/start
// @access  Private (Admin or Staff with 'bookings' permission)
const startSessionTimer = async (req, res, next) => {
  try {
    const { id } = req.params;
    const booking = await Booking.findById(id).populate('gameId resourceId');
    if (!booking) {
      return res.status(404).json({ success: false, message: 'Reservation not found' });
    }

    const isAllowed =
      isAdminUser(req.user) ||
      isStaffWithPermission(req.user, 'bookings');

    if (!isAllowed) {
      return res.status(403).json({
        success: false,
        message: 'Only lounge staff or administrators can start the session timer.'
      });
    }

    const now = new Date();
    booking.actualStartTime = now;
    booking.bookingStatus = 'confirmed';
    booking.sessionStatus = 'in_progress';
    booking.sessionCompletedAt = null;
    const totalMinutes = booking.durationMinutes + (booking.extraMinutes || 0);
    booking.sessionEndTime = new Date(now.getTime() + totalMinutes * 60 * 1000);
    booking.timeEndedNotified = false;
    booking.timeEndedNotifiedAdmin = false;
    booking.timeEndedNotifiedCustomer = false;
    booking.timeEndedNotifiedStaff = false;
    booking.sessionCompletedNotifiedAdmin = false;
    booking.sessionCompletedNotifiedCustomer = false;
    booking.sessionCompletedNotifiedStaff = false;

    await booking.save();

    res.json({
      success: true,
      message: 'Session timer started successfully!',
      data: stripPaymentFieldsForStaff(booking, req.user)
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Extend session timer (Add extra minutes by Admin or Permitted Staff and refresh timer)
// @route   PATCH /api/bookings/:id/session/extend
const calculateExtraTimeAmount = (booking, addMinutes) => {
  const pricing = booking?.gameId?.pricingConfiguration || {};
  const extra15 = pricing.extra15MinPrice;
  const extra30 = pricing.extra30MinPrice;

  if (
    addMinutes === 15 &&
    extra15 !== null &&
    extra15 !== undefined &&
    Number.isFinite(Number(extra15)) &&
    Number(extra15) >= 0
  ) {
    return Math.round(Number(extra15));
  }
  if (
    addMinutes === 30 &&
    extra30 !== null &&
    extra30 !== undefined &&
    Number.isFinite(Number(extra30)) &&
    Number(extra30) >= 0
  ) {
    return Math.round(Number(extra30));
  }

  if (
    addMinutes % 30 === 0 &&
    extra30 !== null &&
    extra30 !== undefined &&
    Number.isFinite(Number(extra30)) &&
    Number(extra30) >= 0
  ) {
    return Math.round(Number(extra30) * (addMinutes / 30));
  }
  if (
    addMinutes % 15 === 0 &&
    extra15 !== null &&
    extra15 !== undefined &&
    Number.isFinite(Number(extra15)) &&
    Number(extra15) >= 0
  ) {
    return Math.round(Number(extra15) * (addMinutes / 15));
  }

  const snapRate = Number(booking?.pricingSnapshot?.hourlyEquivalent);
  let hourlyRate = Number.isFinite(snapRate) && snapRate > 0 ? snapRate : 0;
  if (!hourlyRate) {
    const resOverride = booking?.resourceId?.pricingOverride;
    const baseRate =
      resOverride !== null && resOverride !== undefined && Number.isFinite(Number(resOverride))
        ? Number(resOverride)
        : Number(pricing.basePrice || 0);
    const unit = pricing.priceUnit || 'per_hour';
    hourlyRate = unit === 'per_30_min' ? baseRate * 2 : baseRate;
  }

  return Math.max(0, Math.round(hourlyRate * (addMinutes / 60)));
};

// @access  Private (Admin or Staff with 'bookings' permission)
const extendSessionTimer = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { minutes = 15, extraAmount: customExtraAmount } = req.body;
    const addMinutes = parseInt(minutes, 10);

    if (!Number.isFinite(addMinutes) || addMinutes < 1 || addMinutes > 480) {
      return res.status(400).json({
        success: false,
        message: 'Extra time must be between 1 and 480 minutes.'
      });
    }

    const booking = await Booking.findById(id).populate('gameId resourceId');
    if (!booking) {
      return res.status(404).json({ success: false, message: 'Reservation not found' });
    }

    const isAllowed = isAdminUser(req.user) || isStaffWithPermission(req.user, 'bookings');
    if (!isAllowed) {
      return res.status(403).json({
        success: false,
        message: 'Only lounge staff or administrators can add extra play time.'
      });
    }

    if (['cancelled', 'no_show'].includes(booking.bookingStatus)) {
      return res.status(400).json({
        success: false,
        message: 'Cannot add extra time to a cancelled or no-show booking.'
      });
    }

    const now = new Date();
    const existingEnd = booking.sessionEndTime
      ? new Date(booking.sessionEndTime)
      : booking.endAt
        ? new Date(booking.endAt)
        : null;

    // If session already closed/expired, start the refreshed countdown from right now;
    // if still running, append extra minutes to its current remaining end time.
    const isAlreadyClosedOrExpired =
      booking.bookingStatus === 'completed' ||
      booking.sessionStatus === 'completed' ||
      !existingEnd ||
      existingEnd <= now;

    const refreshedEnd = isAlreadyClosedOrExpired
      ? new Date(now.getTime() + addMinutes * 60 * 1000)
      : new Date(existingEnd.getTime() + addMinutes * 60 * 1000);

    if (!booking.actualStartTime) {
      booking.actualStartTime =
        booking.startAt && new Date(booking.startAt) <= now ? new Date(booking.startAt) : now;
    }

    let addedAmount = calculateExtraTimeAmount(booking, addMinutes);
    if (
      isAdminUser(req.user) &&
      customExtraAmount !== undefined &&
      customExtraAmount !== null &&
      customExtraAmount !== ''
    ) {
      const parsedOverride = Number(customExtraAmount);
      if (Number.isFinite(parsedOverride) && parsedOverride >= 0) {
        addedAmount = Math.round(parsedOverride);
      }
    }

    const prevTotal = Number(booking.totalAmount || 0);
    if (addedAmount > 0 && booking.paymentStatus === 'paid') {
      const priorSettled = Number(booking.amountReceived) > 0 ? Number(booking.amountReceived) : prevTotal;
      booking.depositAmount = Math.max(Number(booking.depositAmount || 0), priorSettled);
      booking.paymentStatus = 'partially_paid';
    }

    booking.extraMinutes = (booking.extraMinutes || 0) + addMinutes;
    booking.extraAmount = (booking.extraAmount || 0) + addedAmount;
    booking.subtotal = (booking.subtotal || 0) + addedAmount;
    booking.totalAmount = prevTotal + addedAmount;
    booking.sessionEndTime = refreshedEnd;
    booking.endAt = refreshedEnd;
    booking.bookingStatus = 'confirmed';
    booking.sessionStatus = 'in_progress';
    booking.sessionCompletedAt = null;
    booking.timeEndedNotified = false;
    booking.timeEndedNotifiedAdmin = false;
    booking.timeEndedNotifiedCustomer = false;
    booking.timeEndedNotifiedStaff = false;
    booking.sessionCompletedNotifiedAdmin = false;
    booking.sessionCompletedNotifiedCustomer = false;
    booking.sessionCompletedNotifiedStaff = false;

    await booking.save();

    const adminAmountSuffix =
      isAdminUser(req.user) && addedAmount > 0
        ? ` (+₹${addedAmount} added to bill — New Total: ₹${booking.totalAmount})`
        : '';

    res.json({
      success: true,
      message: `Added ${addMinutes} extra minutes. Session timer refreshed!${adminAmountSuffix}`,
      data: stripPaymentFieldsForStaff(booking, req.user)
    });
  } catch (error) {
    next(error);
  }
};

const recalculateExtraTimeOnClose = (booking, closeTime = new Date()) => {
  const prevExtraMinutes = Number(booking.extraMinutes || 0);
  const prevExtraAmount = Number(booking.extraAmount || 0);

  if (prevExtraMinutes <= 0 && prevExtraAmount <= 0) {
    return;
  }

  const startRef = booking.actualStartTime || booking.startAt;
  const startMs = new Date(startRef).getTime();
  const closeMs = closeTime.getTime();
  const bookedDuration = Number(booking.durationMinutes || 60);
  const actualElapsedMinutes = Math.max(0, Math.round((closeMs - startMs) / 60000));
  const rawExtraUsed = actualElapsedMinutes - bookedDuration;

  let recalcExtraMinutes = prevExtraMinutes;
  let recalcExtraAmount = prevExtraAmount;

  // 5-minute grace window: within 5 mins over booked slot counts as booked base duration only
  if (rawExtraUsed <= 5) {
    recalcExtraMinutes = 0;
    recalcExtraAmount = 0;
  } else if (prevExtraMinutes > 0 && rawExtraUsed < prevExtraMinutes) {
    recalcExtraMinutes = rawExtraUsed;
    recalcExtraAmount = calculateExtraTimeAmount(booking, rawExtraUsed);
  }

  const baseSubtotal = Math.max(0, Number(booking.subtotal || 0) - prevExtraAmount);
  const baseTotal = Math.max(0, Number(booking.totalAmount || 0) - prevExtraAmount);

  booking.extraMinutes = recalcExtraMinutes;
  booking.extraAmount = recalcExtraAmount;
  booking.subtotal = baseSubtotal + recalcExtraAmount;
  booking.totalAmount = baseTotal + recalcExtraAmount;
  booking.sessionEndTime = closeTime;

  if (recalcExtraMinutes < prevExtraMinutes) {
    booking.endAt = closeTime;
  }

  if (
    booking.paymentStatus === 'partially_paid' &&
    Number(booking.depositAmount || 0) >= booking.totalAmount
  ) {
    booking.paymentStatus = 'paid';
    booking.amountReceived = Math.max(
      Number(booking.amountReceived || 0),
      Number(booking.depositAmount || 0)
    );
  }
};

// @desc    Complete / End session timer
// @route   PATCH /api/bookings/:id/session/complete
// @access  Private (Admin or Staff with 'bookings')
const completeSessionTimer = async (req, res, next) => {
  try {
    const { id } = req.params;
    const booking = await Booking.findById(id).populate('gameId resourceId');
    if (!booking) {
      return res.status(404).json({ success: false, message: 'Reservation not found' });
    }

    const closeNow = new Date();
    recalculateExtraTimeOnClose(booking, closeNow);

    booking.sessionStatus = 'completed';
    booking.bookingStatus = 'completed';
    booking.sessionCompletedAt = closeNow;
    booking.timeEndedNotified = true;
    // Admin/Staff just triggered Finish on desk; keep customer flag false so customer gets pop-up + sound + payment info
    booking.sessionCompletedNotifiedAdmin = isAdminUser(req.user);
    booking.sessionCompletedNotifiedStaff = req.user.role === 'staff';
    booking.sessionCompletedNotifiedCustomer = false;

    await booking.save();

    res.json({
      success: true,
      message: 'Session marked as closed and completed.',
      data: stripPaymentFieldsForStaff(booking, req.user)
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Acknowledge time ended or completed notification
// @route   PATCH /api/bookings/:id/session/acknowledge
// @access  Private
const acknowledgeTimeEnded = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { type } = req.body || {}; // 'expired' or 'completed'

    const existingBooking = await Booking.findById(id);
    if (!existingBooking) {
      return res.status(404).json({ success: false, message: 'Reservation not found' });
    }

    const isAdmin = isAdminUser(req.user);
    const isStaff = isStaffWithPermission(req.user, 'bookings', 'dashboard', 'calendar');
    const isOwner = isMatchingCustomerOwner(existingBooking, req.user);

    if (!isAdmin && !isStaff && !isOwner) {
      return res.status(403).json({ success: false, message: 'Unauthorized' });
    }

    const updateFields = {
      timeEndedNotified: true
    };

    if (type === 'completed') {
      if (isAdmin) {
        updateFields.sessionCompletedNotifiedAdmin = true;
      } else if (isStaff) {
        updateFields.sessionCompletedNotifiedStaff = true;
      } else {
        updateFields.sessionCompletedNotifiedCustomer = true;
      }
    } else {
      if (isAdmin) {
        updateFields.timeEndedNotifiedAdmin = true;
        updateFields.sessionCompletedNotifiedAdmin = true;
      } else if (isStaff) {
        updateFields.timeEndedNotifiedStaff = true;
        updateFields.sessionCompletedNotifiedStaff = true;
      } else {
        updateFields.timeEndedNotifiedCustomer = true;
        updateFields.sessionCompletedNotifiedCustomer = true;
      }

      // Close the session cleanly when time ends up (no overdue state)
      if (existingBooking.sessionStatus !== 'completed') {
        updateFields.sessionStatus = 'completed';
        updateFields.bookingStatus = 'completed';
        updateFields.sessionCompletedAt = existingBooking.sessionCompletedAt || new Date();
      }
    }

    const booking = await Booking.findByIdAndUpdate(
      id,
      updateFields,
      { new: true }
    ).populate('gameId resourceId');

    res.json({
      success: true,
      data: stripPaymentFieldsForStaff(booking, req.user)
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Lookup bookings by phone number + booked name when not signed in via email
// @route   POST /api/bookings/lookup
// @access  Public (requires matching phone digits AND booked customer name)
const lookupBookingsByPhone = async (req, res, next) => {
  try {
    const { buildFlexiblePhoneRegex } = require('../utils/phoneHelper');
    const customerPhone = String(req.body?.customerPhone || '').trim();
    const customerName = String(req.body?.customerName || '').trim();

    const phoneDigits = normalizeLast10Digits(customerPhone);
    if (phoneDigits.length < 7) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a valid mobile number (at least 7 digits).'
      });
    }

    if (customerName.length < 2) {
      return res.status(400).json({
        success: false,
        message: 'Please enter the booked full name to verify ownership.'
      });
    }

    const phoneRegex = buildFlexiblePhoneRegex(phoneDigits);
    const candidates = await Booking.find({ customerPhone: phoneRegex })
      .populate('gameId', 'name slug category coverImage')
      .populate('resourceId', 'name resourceCode')
      .sort({ startAt: -1 })
      .limit(30);

    const normalizedTargetName = customerName.toLowerCase();
    const matched = candidates.filter(
      (b) => (b.customerName || '').trim().toLowerCase() === normalizedTargetName
    );

    if (matched.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'No reservations found matching that mobile number and name.'
      });
    }

    res.json({
      success: true,
      count: matched.length,
      data: matched
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get recent customer bookings for live Admin/Staff booking alert polling
// @route   GET /api/bookings/admin/alerts
// @access  Private (Admin or Staff with 'bookings', 'dashboard', or 'calendar' permission)
const getAdminRecentAlerts = async (req, res, next) => {
  try {
    const isAllowed =
      isAdminUser(req.user) ||
      isStaffWithPermission(req.user, 'bookings', 'dashboard', 'calendar');

    if (!isAllowed) {
      return res.json({ success: true, count: 0, data: [] });
    }

    const since = new Date(Date.now() - 30 * 60 * 1000);
    const recent = await Booking.find({
      createdAt: { $gte: since },
      bookingStatus: { $ne: 'cancelled' }
    })
      .populate('gameId', 'name category coverImage')
      .populate('resourceId', 'name resourceCode')
      .sort({ createdAt: -1 })
      .limit(15);

    res.json({
      success: true,
      count: recent.length,
      data: recent.map((b) => stripPaymentFieldsForStaff(b, req.user))
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createBooking,
  getMyBookings,
  getBookingByIdentifier,
  lookupBookingsByPhone,
  cancelBooking,
  rescheduleBooking,
  getAdminBookings,
  getAdminRecentAlerts,
  createAdminBooking,
  updateAdminBookingStatus,
  exportBookingsCSV,
  getLatestBooking,
  getActiveSessions,
  startSessionTimer,
  extendSessionTimer,
  completeSessionTimer,
  acknowledgeTimeEnded
};

