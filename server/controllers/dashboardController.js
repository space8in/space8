const Booking = require('../models/Booking');
const Game = require('../models/Game');
const Resource = require('../models/Resource');
const User = require('../models/User');

// @desc    Get dashboard live KPI statistics (revenue hidden from staff)
// @route   GET /api/admin/dashboard/stats
// @access  Admin or Staff with 'dashboard' permission
const getDashboardStats = async (req, res, next) => {
  try {
    const isAdmin = req.user.role === 'admin';
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
    const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);

    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0);
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);

    const [
      totalBookingsToday,
      upcomingBookings,
      pendingBookings,
      confirmedBookings,
      cancelledBookings,
      completedBookings,
      activeGames,
      totalResources,
      activeResources,
      totalCustomers,
      todayRevenueAgg,
      monthRevenueAgg
    ] = await Promise.all([
      Booking.countDocuments({ startAt: { $gte: startOfToday, $lte: endOfToday } }),
      Booking.countDocuments({ startAt: { $gt: now }, bookingStatus: 'confirmed' }),
      Booking.countDocuments({ bookingStatus: 'pending' }),
      Booking.countDocuments({ bookingStatus: 'confirmed' }),
      Booking.countDocuments({ bookingStatus: 'cancelled' }),
      Booking.countDocuments({
        $or: [
          { bookingStatus: 'completed' },
          { startAt: { $lte: now }, bookingStatus: 'confirmed' }
        ]
      }),
      Game.countDocuments({ isActive: true }),
      Resource.countDocuments(),
      Resource.countDocuments({ isActive: true }),
      User.countDocuments({ role: 'customer' }),
      isAdmin
        ? Booking.aggregate([
            {
              $match: {
                startAt: { $gte: startOfToday, $lte: endOfToday },
                bookingStatus: { $ne: 'cancelled' }
              }
            },
            { $group: { _id: null, total: { $sum: '$totalAmount' } } }
          ])
        : Promise.resolve([]),
      isAdmin
        ? Booking.aggregate([
            {
              $match: {
                startAt: { $gte: startOfMonth, $lte: endOfMonth },
                bookingStatus: { $ne: 'cancelled' }
              }
            },
            { $group: { _id: null, total: { $sum: '$totalAmount' } } }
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
      totalCustomers
    };

    if (isAdmin) {
      statsPayload.todayRevenue = todayRevenueAgg[0]?.total || 0;
      statsPayload.monthRevenue = monthRevenueAgg[0]?.total || 0;
    }

    res.json({
      success: true,
      stats: statsPayload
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
    const startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (days - 1), 0, 0, 0);

    const bookings = await Booking.find({
      startAt: { $gte: startDate },
      bookingStatus: { $ne: 'cancelled' }
    });

    const dateMap = {};
    for (let i = 0; i < days; i++) {
      const d = new Date(startDate.getTime() + i * 24 * 60 * 60 * 1000);
      const dateStr = d.toISOString().split('T')[0];
      const label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      dateMap[dateStr] = { date: dateStr, label, revenue: 0, bookings: 0 };
    }

    for (const b of bookings) {
      const dateStr = new Date(b.startAt).toISOString().split('T')[0];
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
  getRevenueChart,
  getPopularGames
};
