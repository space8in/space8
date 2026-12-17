const mongoose = require('mongoose');
const User = require('../models/User');
const Booking = require('../models/Booking');
const {
  normalizeLast10Digits,
  escapeRegex,
  buildFlexiblePhoneRegex
} = require('../utils/phoneHelper');

/**
 * Compute booking summary counters for a set of bookings
 */
const summarizeBookings = (bookingList) => {
  const now = new Date();
  let totalBookings = 0;
  let upcomingBookings = 0;
  let completedBookings = 0;
  let cancelledBookings = 0;

  for (const b of bookingList) {
    totalBookings += 1;
    const endDt = new Date(b.endAt || b.startAt);
    if (b.bookingStatus === 'cancelled') {
      cancelledBookings += 1;
    } else if (
      b.bookingStatus === 'completed' ||
      (endDt <= now && b.bookingStatus === 'confirmed')
    ) {
      completedBookings += 1;
    } else if (
      endDt > now &&
      ['confirmed', 'pending'].includes(b.bookingStatus)
    ) {
      upcomingBookings += 1;
    }
  }

  return { totalBookings, upcomingBookings, completedBookings, cancelledBookings };
};

/**
 * Format display email for walk-in / phone-only records
 */
const formatCustomerEmail = (email) => {
  if (!email || email.endsWith('@space8.local') || email.endsWith('@billiardslounge.local')) {
    return 'Phone Booking (No Email)';
  }
  return email;
};

// @desc    Get all customers (registered + phone-booked guests) with booking counts & flexible phone search
// @route   GET /api/admin/customers/admin
// @access  Private (Admin / Staff with 'customers' permission)
const getCustomers = async (req, res, next) => {
  try {
    const { search = '' } = req.query;
    const trimmed = String(search).trim();

    const userFilter = { role: 'customer' };
    if (trimmed) {
      const regex = new RegExp(escapeRegex(trimmed), 'i');
      const phoneRegex = buildFlexiblePhoneRegex(trimmed);
      const orClauses = [{ name: regex }, { email: regex }, { phone: regex }];
      if (phoneRegex) {
        orClauses.push({ phone: phoneRegex });
      }
      userFilter.$or = orClauses;
    }

    const [matchedUsers, allCustomers, allBookings] = await Promise.all([
      User.find(userFilter).select('-passwordHash').sort({ createdAt: -1 }).lean(),
      User.find({ role: 'customer' }).select('_id email phone').lean(),
      Booking.find({})
        .select('customerId customerName customerEmail customerPhone startAt endAt bookingStatus createdAt')
        .sort({ createdAt: -1 })
        .lean()
    ]);

    // Index registered customers by email and last-10 phone digits so bookings placed
    // without signing in via email are still attributed to existing accounts cleanly.
    const registeredEmailSet = new Set();
    const registeredPhoneSet = new Set();
    for (const u of allCustomers) {
      if (u.email) registeredEmailSet.add(u.email.toLowerCase());
      const p10 = normalizeLast10Digits(u.phone);
      if (p10.length >= 7) registeredPhoneSet.add(p10);
    }

    const enrichedUsers = matchedUsers.map((user) => {
      const uEmail = (user.email || '').toLowerCase();
      const uPhone10 = normalizeLast10Digits(user.phone);

      const userBookings = allBookings.filter((b) => {
        if (b.customerId && b.customerId.toString() === user._id.toString()) return true;
        if (uEmail && (b.customerEmail || '').toLowerCase() === uEmail) return true;
        if (uPhone10.length >= 7 && normalizeLast10Digits(b.customerPhone) === uPhone10) return true;
        return false;
      });

      return {
        ...user,
        isGuest: false,
        ...summarizeBookings(userBookings)
      };
    });

    // Aggregate un-registered phone-booked guests so admin can also search/view them by phone
    const guestMap = new Map();
    for (const b of allBookings) {
      if (b.customerId) continue;
      const bEmail = (b.customerEmail || '').toLowerCase();
      const bPhone10 = normalizeLast10Digits(b.customerPhone);
      if (registeredEmailSet.has(bEmail) || (bPhone10.length >= 7 && registeredPhoneSet.has(bPhone10))) {
        continue;
      }

      const key = bPhone10.length >= 7 ? bPhone10 : bEmail || b._id.toString();
      if (!guestMap.has(key)) {
        guestMap.set(key, {
          key,
          name: b.customerName || 'Guest Player',
          email: formatCustomerEmail(b.customerEmail),
          rawEmail: bEmail,
          phone: b.customerPhone || 'N/A',
          createdAt: b.createdAt,
          bookings: []
        });
      }
      const entry = guestMap.get(key);
      entry.bookings.push(b);
      if (b.createdAt && new Date(b.createdAt) < new Date(entry.createdAt)) {
        entry.createdAt = b.createdAt;
      }
    }

    const textRegex = trimmed ? new RegExp(escapeRegex(trimmed), 'i') : null;
    const phoneSearchRegex = trimmed ? buildFlexiblePhoneRegex(trimmed) : null;

    const guestRows = [];
    for (const g of guestMap.values()) {
      if (trimmed) {
        const matchesText =
          textRegex.test(g.name) ||
          textRegex.test(g.email) ||
          textRegex.test(g.rawEmail) ||
          textRegex.test(g.phone);
        const matchesPhone = phoneSearchRegex ? phoneSearchRegex.test(g.phone) : false;
        if (!matchesText && !matchesPhone) continue;
      }

      guestRows.push({
        _id: `guest_${g.key}`,
        name: g.name,
        email: g.email,
        phone: g.phone,
        isActive: true,
        isGuest: true,
        createdAt: g.createdAt,
        ...summarizeBookings(g.bookings)
      });
    }

    const combined = [...enrichedUsers, ...guestRows].sort(
      (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
    );

    res.json({
      success: true,
      count: combined.length,
      data: combined
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single customer details & full booking history (supports registered users & guest_<phone> records)
// @route   GET /api/admin/customers/admin/:id
// @access  Private (Admin / Staff with 'customers' permission)
const getCustomerDetails = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (id.startsWith('guest_')) {
      const phoneKey = id.replace(/^guest_/, '');
      const phoneRegex = buildFlexiblePhoneRegex(phoneKey);
      const query = phoneRegex
        ? { customerId: null, customerPhone: phoneRegex }
        : { customerId: null, customerEmail: phoneKey.toLowerCase() };

      const bookings = await Booking.find(query)
        .populate('gameId', 'name slug')
        .populate('resourceId', 'name resourceCode')
        .sort({ startAt: -1 });

      if (bookings.length === 0) {
        return res.status(404).json({ success: false, message: 'Guest customer record not found.' });
      }

      const latest = bookings[0];
      return res.json({
        success: true,
        data: {
          customer: {
            _id: id,
            name: latest.customerName,
            email: formatCustomerEmail(latest.customerEmail),
            phone: latest.customerPhone,
            isGuest: true,
            isActive: true,
            createdAt: bookings[bookings.length - 1].createdAt
          },
          bookings
        }
      });
    }

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid customer identifier.' });
    }

    const customer = await User.findById(id).select('-passwordHash');
    if (!customer) {
      return res.status(404).json({ success: false, message: 'Customer not found.' });
    }

    const orClauses = [{ customerId: customer._id }];
    if (customer.email) {
      orClauses.push({ customerEmail: customer.email.toLowerCase() });
    }
    const phone10 = normalizeLast10Digits(customer.phone);
    const phoneRegex = phone10.length >= 7 ? buildFlexiblePhoneRegex(phone10) : null;
    if (phoneRegex) {
      orClauses.push({ customerPhone: phoneRegex });
    }

    const bookings = await Booking.find({ $or: orClauses })
      .populate('gameId', 'name slug')
      .populate('resourceId', 'name resourceCode')
      .sort({ startAt: -1 });

    res.json({
      success: true,
      data: {
        customer,
        bookings
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Activate or deactivate registered customer account
// @route   PATCH /api/admin/customers/admin/:id/status
// @access  Private (Admin / Staff with 'customers' permission)
const toggleCustomerStatus = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (id.startsWith('guest_')) {
      return res.status(400).json({
        success: false,
        message: 'Phone guest records do not have a login account to activate or deactivate.'
      });
    }

    const customer = await User.findById(id).select('-passwordHash');
    if (!customer) {
      return res.status(404).json({ success: false, message: 'Customer not found.' });
    }

    if (customer.role !== 'customer') {
      return res.status(400).json({ success: false, message: 'Can only toggle customer accounts here.' });
    }

    customer.isActive = !customer.isActive;
    await customer.save();

    res.json({
      success: true,
      message: `Customer account ${customer.isActive ? 'activated' : 'deactivated'}.`,
      data: customer
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getCustomers,
  getCustomerDetails,
  toggleCustomerStatus
};
