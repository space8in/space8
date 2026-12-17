const Booking = require('../models/Booking');
const Game = require('../models/Game');
const Resource = require('../models/Resource');
const User = require('../models/User');
const { createVenueDate, getVenueDateParts } = require('../utils/helpers');

const MANUAL_SOURCE_QUERY = {
  $or: [
    { bookingSource: 'manual' },
    { notes: /manual reservation|walk-in|operations desk/i },
    { customerEmail: /^walkin_/i }
  ]
};

const WEBSITE_SOURCE_QUERY = {
  $and: [
    { bookingSource: { $ne: 'manual' } },
    { notes: { $not: /manual reservation|walk-in|operations desk/i } },
    { customerEmail: { $not: /^walkin_/i } }
  ]
};

const resolveBookingSource = (b) => {
  if (b?.bookingSource === 'manual') return 'manual';
  if (/manual reservation|walk-in|operations desk/i.test(String(b?.notes || ''))) return 'manual';
  if (/^walkin_/i.test(String(b?.customerEmail || ''))) return 'manual';
  return 'website';
};

const parseYMD = (str) => {
  if (!str || typeof str !== 'string') return null;
  const match = str.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  return { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
};

const resolveDateRangeMatch = ({ range = 'all', fromDate = '', toDate = '' }) => {
  const now = new Date();
  const parts = getVenueDateParts(now);
  const endOfToday = createVenueDate(parts.year, parts.month, parts.day, 23, 59, 59, 999);

  if (range === 'today') {
    const start = createVenueDate(parts.year, parts.month, parts.day, 0, 0, 0, 0);
    return { startAt: { $gte: start, $lte: endOfToday } };
  }
  if (range === '7d') {
    const start = createVenueDate(parts.year, parts.month, parts.day - 6, 0, 0, 0, 0);
    return { startAt: { $gte: start, $lte: endOfToday } };
  }
  if (range === '1m') {
    const start = createVenueDate(parts.year, parts.month, parts.day - 29, 0, 0, 0, 0);
    return { startAt: { $gte: start, $lte: endOfToday } };
  }
  if (range === '3m') {
    const start = createVenueDate(parts.year, parts.month, parts.day - 89, 0, 0, 0, 0);
    return { startAt: { $gte: start, $lte: endOfToday } };
  }

  const fromParts = parseYMD(fromDate);
  const toParts = parseYMD(toDate);
  if (fromParts || toParts || range === 'custom') {
    let start = fromParts ? createVenueDate(fromParts.year, fromParts.month, fromParts.day, 0, 0, 0, 0) : null;
    let end = toParts ? createVenueDate(toParts.year, toParts.month, toParts.day, 23, 59, 59, 999) : null;
    if (start && end && start > end) {
      const tmp = start;
      start = createVenueDate(toParts.year, toParts.month, toParts.day, 0, 0, 0, 0);
      end = createVenueDate(fromParts.year, fromParts.month, fromParts.day, 23, 59, 59, 999);
    }
    const rangeClause = {};
    if (start) rangeClause.$gte = start;
    if (end) rangeClause.$lte = end;
    if (Object.keys(rangeClause).length > 0) {
      return { startAt: rangeClause };
    }
  }

  return null;
};

const buildFilterClauses = ({
  source = 'all',
  paymentMode = 'all',
  paymentStatus = 'all',
  range = 'all',
  fromDate = '',
  toDate = '',
  isAdmin = false
}) => {
  const clauses = [];
  const dateMatch = resolveDateRangeMatch({ range, fromDate, toDate });
  if (dateMatch) {
    clauses.push(dateMatch);
  }
  if (source === 'manual') {
    clauses.push(MANUAL_SOURCE_QUERY);
  } else if (source === 'website') {
    clauses.push(WEBSITE_SOURCE_QUERY);
  }
  if (isAdmin) {
    if (paymentMode === 'upi' || paymentMode === 'cash') {
      clauses.push({ paymentMode });
    }
    if (paymentStatus === 'paid') {
      clauses.push({ paymentStatus: 'paid' });
    } else if (paymentStatus === 'unpaid') {
      clauses.push({ paymentStatus: { $in: ['unpaid', 'pending', 'partially_paid'] } });
    }
  }
  if (clauses.length === 0) return {};
  if (clauses.length === 1) return clauses[0];
  return { $and: clauses };
};

// @desc    Get dashboard live KPI statistics (revenue & collection amounts hidden from staff)
// @route   GET /api/admin/dashboard/stats
// @access  Admin or Staff with 'dashboard' permission
const getDashboardStats = async (req, res, next) => {
  try {
    const isAdmin = req.user.role === 'admin';
    const {
      source = 'all',
      paymentMode = 'all',
      paymentStatus = 'all',
      range = 'all',
      fromDate = '',
      toDate = ''
    } = req.query;

    const now = new Date();
    const parts = getVenueDateParts(now);
    const startOfToday = createVenueDate(parts.year, parts.month, parts.day, 0, 0, 0, 0);
    const endOfToday = createVenueDate(parts.year, parts.month, parts.day, 23, 59, 59, 999);

    const startOfMonth = createVenueDate(parts.year, parts.month, 1, 0, 0, 0, 0);
    const endOfMonth = createVenueDate(parts.year, parts.month + 1, 0, 23, 59, 59, 999);

    const baseFilterMatch = buildFilterClauses({
      source,
      paymentMode,
      paymentStatus,
      range,
      fromDate,
      toDate,
      isAdmin
    });
    const sourceOnlyMatch = buildFilterClauses({
      source,
      paymentMode: 'all',
      paymentStatus: 'all',
      range,
      fromDate,
      toDate,
      isAdmin
    });
    const modeOnlyMatch = buildFilterClauses({
      source: 'all',
      paymentMode,
      paymentStatus,
      range,
      fromDate,
      toDate,
      isAdmin
    });

    const mergeMatch = (a, b) => {
      const hasA = a && Object.keys(a).length > 0;
      const hasB = b && Object.keys(b).length > 0;
      if (!hasA) return b || {};
      if (!hasB) return a || {};
      return { $and: [a, b] };
    };

    const collectedExpr = {
      $cond: [
        { $eq: ['$paymentStatus', 'paid'] },
        { $cond: [{ $gt: ['$amountReceived', 0] }, '$amountReceived', '$totalAmount'] },
        {
          $cond: [
            { $eq: ['$paymentStatus', 'partially_paid'] },
            { $ifNull: ['$depositAmount', 0] },
            0
          ]
        }
      ]
    };

    const pendingExpr = {
      $cond: [
        { $in: ['$paymentStatus', ['unpaid', 'pending', 'partially_paid']] },
        {
          $max: [
            0,
            {
              $subtract: [
                '$totalAmount',
                {
                  $cond: [
                    { $eq: ['$paymentStatus', 'partially_paid'] },
                    { $ifNull: ['$depositAmount', 0] },
                    0
                  ]
                }
              ]
            }
          ]
        },
        0
      ]
    };

    const [
      totalBookingsToday,
      periodBookingsCount,
      upcomingBookings,
      pendingBookings,
      confirmedBookings,
      cancelledBookings,
      completedBookings,
      activeGames,
      totalResources,
      activeResources,
      totalCustomers,
      manualBookingsCount,
      websiteBookingsCount,
      todayRevenueAgg,
      monthRevenueAgg,
      periodRevenueAgg,
      filteredCollectionsAgg,
      modeSplitAgg
    ] = await Promise.all([
      Booking.countDocuments(mergeMatch({ startAt: { $gte: startOfToday, $lte: endOfToday } }, baseFilterMatch)),
      Booking.countDocuments(mergeMatch({ bookingStatus: { $ne: 'cancelled' } }, baseFilterMatch)),
      Booking.countDocuments(mergeMatch({ startAt: { $gt: now }, bookingStatus: 'confirmed' }, baseFilterMatch)),
      Booking.countDocuments(mergeMatch({ bookingStatus: 'pending' }, baseFilterMatch)),
      Booking.countDocuments(mergeMatch({ bookingStatus: 'confirmed' }, baseFilterMatch)),
      Booking.countDocuments(mergeMatch({ bookingStatus: 'cancelled' }, baseFilterMatch)),
      Booking.countDocuments(
        mergeMatch(
          {
            $or: [
              { bookingStatus: 'completed' },
              { startAt: { $lte: now }, bookingStatus: 'confirmed' }
            ]
          },
          baseFilterMatch
        )
      ),
      Game.countDocuments({ isActive: true }),
      Resource.countDocuments(),
      Resource.countDocuments({ isActive: true }),
      User.countDocuments({ role: 'customer' }),
      Booking.countDocuments(mergeMatch({ bookingStatus: { $ne: 'cancelled' } }, mergeMatch(MANUAL_SOURCE_QUERY, modeOnlyMatch))),
      Booking.countDocuments(mergeMatch({ bookingStatus: { $ne: 'cancelled' } }, mergeMatch(WEBSITE_SOURCE_QUERY, modeOnlyMatch))),
      isAdmin
        ? Booking.aggregate([
            {
              $match: mergeMatch(
                {
                  startAt: { $gte: startOfToday, $lte: endOfToday },
                  bookingStatus: { $ne: 'cancelled' }
                },
                baseFilterMatch
              )
            },
            { $group: { _id: null, total: { $sum: '$totalAmount' } } }
          ])
        : Promise.resolve([]),
      isAdmin
        ? Booking.aggregate([
            {
              $match: mergeMatch(
                {
                  startAt: { $gte: startOfMonth, $lte: endOfMonth },
                  bookingStatus: { $ne: 'cancelled' }
                },
                baseFilterMatch
              )
            },
            { $group: { _id: null, total: { $sum: '$totalAmount' } } }
          ])
        : Promise.resolve([]),
      isAdmin
        ? Booking.aggregate([
            {
              $match: mergeMatch({ bookingStatus: { $ne: 'cancelled' } }, baseFilterMatch)
            },
            { $group: { _id: null, total: { $sum: '$totalAmount' } } }
          ])
        : Promise.resolve([]),
      isAdmin
        ? Booking.aggregate([
            {
              $match: mergeMatch({ bookingStatus: { $ne: 'cancelled' } }, baseFilterMatch)
            },
            {
              $group: {
                _id: null,
                collectedAmount: { $sum: collectedExpr },
                pendingAmount: { $sum: pendingExpr },
                unpaidCount: {
                  $sum: {
                    $cond: [{ $in: ['$paymentStatus', ['unpaid', 'pending', 'partially_paid']] }, 1, 0]
                  }
                }
              }
            }
          ])
        : Promise.resolve([]),
      isAdmin
        ? Booking.aggregate([
            {
              $match: mergeMatch({ bookingStatus: { $ne: 'cancelled' }, paymentStatus: 'paid' }, sourceOnlyMatch)
            },
            {
              $group: {
                _id: '$paymentMode',
                total: { $sum: collectedExpr },
                count: { $sum: 1 }
              }
            }
          ])
        : Promise.resolve([])
    ]);

    const currentlyOccupiedResources = await Booking.distinct('resourceId', {
      bookingStatus: { $in: ['confirmed', 'pending'] },
      startAt: { $lte: now },
      endAt: { $gt: now }
    });

    const currentlyAvailableResources = Math.max(0, activeResources - currentlyOccupiedResources.length);

    const statsPayload = {
      totalBookingsToday,
      periodBookingsCount,
      upcomingBookings,
      pendingBookings,
      confirmedBookings,
      cancelledBookings,
      completedBookings,
      activeGames,
      totalResources,
      activeResources,
      currentlyAvailableResources,
      currentlyOccupiedResources: currentlyOccupiedResources.length,
      totalCustomers,
      manualBookingsCount,
      websiteBookingsCount
    };

    if (isAdmin) {
      const upiBucket = modeSplitAgg.find((m) => m._id === 'upi') || { total: 0, count: 0 };
      const cashBucket = modeSplitAgg.find((m) => m._id === 'cash') || { total: 0, count: 0 };

      statsPayload.todayRevenue = todayRevenueAgg[0]?.total || 0;
      statsPayload.monthRevenue = monthRevenueAgg[0]?.total || 0;
      statsPayload.periodRevenue = periodRevenueAgg[0]?.total || 0;
      statsPayload.collectedAmount = filteredCollectionsAgg[0]?.collectedAmount || 0;
      statsPayload.pendingAmount = filteredCollectionsAgg[0]?.pendingAmount || 0;
      statsPayload.unpaidBookingsCount = filteredCollectionsAgg[0]?.unpaidCount || 0;
      statsPayload.upiCollectedAmount = upiBucket.total || 0;
      statsPayload.upiCount = upiBucket.count || 0;
      statsPayload.cashCollectedAmount = cashBucket.total || 0;
      statsPayload.cashCount = cashBucket.count || 0;
    }

    res.json({
      success: true,
      stats: statsPayload
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get paginated dashboard booking & collection counters with filters (UPI, Cash, Manual, Site)
// @route   GET /api/admin/dashboard/bookings
// @access  Admin or Staff with 'dashboard' permission
const getDashboardBookings = async (req, res, next) => {
  try {
    const isAdmin = req.user.role === 'admin';
    const {
      source = 'all',
      paymentMode = 'all',
      paymentStatus = 'all',
      range = 'all',
      fromDate = '',
      toDate = '',
      page = 1,
      limit = 6
    } = req.query;

    const filterQuery = buildFilterClauses({
      source,
      paymentMode,
      paymentStatus,
      range,
      fromDate,
      toDate,
      isAdmin
    });
    const matchQuery =
      Object.keys(filterQuery).length > 0
        ? { $and: [{ bookingStatus: { $ne: 'cancelled' } }, filterQuery] }
        : { bookingStatus: { $ne: 'cancelled' } };

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(25, Math.max(1, parseInt(limit, 10) || 6));
    const skip = (pageNum - 1) * limitNum;

    const [rows, totalCount] = await Promise.all([
      Booking.find(matchQuery)
        .populate('gameId', 'name category')
        .populate('resourceId', 'name resourceCode')
        .sort({ startAt: -1, createdAt: -1 })
        .skip(skip)
        .limit(limitNum)
        .lean(),
      Booking.countDocuments(matchQuery)
    ]);

    const data = rows.map((row) => {
      const item = {
        ...row,
        resolvedSource: resolveBookingSource(row)
      };
      if (!isAdmin) {
        delete item.subtotal;
        delete item.discountAmount;
        delete item.depositAmount;
        delete item.totalAmount;
        delete item.paymentStatus;
        delete item.paymentTiming;
        delete item.paymentMode;
        delete item.amountReceived;
        delete item.paidAt;
        delete item.paymentReference;
        delete item.pricingSnapshot;
      }
      return item;
    });

    res.json({
      success: true,
      data,
      totalCount,
      currentPage: pageNum,
      totalPages: Math.max(1, Math.ceil(totalCount / limitNum))
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get bookings and revenue trend over last 14 days
// @route   GET /api/admin/dashboard/revenue
// @access  Admin Only
const getRevenueChart = async (req, res, next) => {
  try {
    const days = 14;
    const now = new Date();
    const parts = getVenueDateParts(now);
    const startDate = createVenueDate(parts.year, parts.month, parts.day - (days - 1), 0, 0, 0, 0);

    const bookings = await Booking.find({
      startAt: { $gte: startDate },
      bookingStatus: { $ne: 'cancelled' }
    });

    const dateMap = {};
    for (let i = 0; i < days; i++) {
      const d = new Date(startDate.getTime() + i * 24 * 60 * 60 * 1000);
      const dParts = getVenueDateParts(d);
      const dateStr = dParts.dateString;
      const label = d.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        timeZone: 'Asia/Kolkata'
      });
      dateMap[dateStr] = { date: dateStr, label, revenue: 0, bookings: 0 };
    }

    for (const b of bookings) {
      const dateStr = getVenueDateParts(new Date(b.startAt)).dateString;
      if (dateMap[dateStr]) {
        dateMap[dateStr].revenue += b.totalAmount;
        dateMap[dateStr].bookings += 1;
      }
    }

    res.json({
      success: true,
      data: Object.values(dateMap)
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get popular games distribution (revenue stripped for staff)
// @route   GET /api/admin/dashboard/popular-games
// @access  Admin or Staff with 'dashboard' permission
const getPopularGames = async (req, res, next) => {
  try {
    const isAdmin = req.user.role === 'admin';

    const projectFields = {
      _id: 1,
      name: '$gameDetails.name',
      category: '$gameDetails.category',
      bookingCount: 1
    };
    if (isAdmin) {
      projectFields.totalRevenue = 1;
    }

    const popular = await Booking.aggregate([
      { $match: { bookingStatus: { $ne: 'cancelled' } } },
      { $group: { _id: '$gameId', bookingCount: { $sum: 1 }, totalRevenue: { $sum: '$totalAmount' } } },
      { $sort: { bookingCount: -1 } },
      { $limit: 8 },
      {
        $lookup: {
          from: 'games',
          localField: '_id',
          foreignField: '_id',
          as: 'gameDetails'
        }
      },
      { $unwind: '$gameDetails' },
      { $project: projectFields }
    ]);

    const statusAgg = await Booking.aggregate([
      { $group: { _id: '$bookingStatus', count: { $sum: 1 } } }
    ]);

    const statusBreakdown = statusAgg.map((s) => ({
      name: s._id.charAt(0).toUpperCase() + s._id.slice(1).replace('_', ' '),
      value: s.count
    }));

    res.json({
      success: true,
      popularGames: popular,
      statusBreakdown
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getDashboardStats,
  getDashboardBookings,
  getRevenueChart,
  getPopularGames
};
