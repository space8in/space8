const Game = require('../models/Game');
const Resource = require('../models/Resource');
const Booking = require('../models/Booking');
const AuditLog = require('../models/AuditLog');
const { escapeRegex } = require('../utils/phoneHelper');
const { pickAllowed } = require('../middleware/securityMiddleware');

const GAME_UPDATABLE_FIELDS = [
  'name',
  'slug',
  'category',
  'shortDescription',
  'description',
  'coverImage',
  'galleryImages',
  'pricingConfiguration',
  'allowedDurations',
  'minimumDuration',
  'maximumDuration',
  'bookingIncrement',
  'advanceBookingDays',
  'isActive',
  'isFeatured',
  'onlineBookingEnabled',
  'bookingRules'
];

const getGameOrderPriority = (game) => {
  const slug = String(game?.slug || '').toLowerCase();
  const name = String(game?.name || '').toLowerCase();
  if (slug.includes('8-ball') || name.includes('8-ball') || name.includes('8 ball')) return 0;
  if (slug.includes('snooker') || name.includes('snooker')) return 1;
  if (slug.includes('ps5') || name.includes('ps5')) return 2;
  if (slug.includes('massage') || name.includes('massage')) return 3;
  return 4;
};

const sortGamesPoolFirst = (list = []) =>
  [...list].sort((a, b) => {
    const activeDiff = (b.isActive === false ? 0 : 1) - (a.isActive === false ? 0 : 1);
    if (activeDiff !== 0) return activeDiff;
    const rankDiff = getGameOrderPriority(a) - getGameOrderPriority(b);
    if (rankDiff !== 0) return rankDiff;
    return 0;
  });

// @desc    Get all active games (Public)
// @route   GET /api/games
// @access  Public
const getGames = async (req, res, next) => {
  try {
    const { category, search, sort, featured } = req.query;
    const query = { isActive: true };

    if (category && category !== 'All') {
      query.category = category;
    }

    if (search && search.trim() !== '') {
      query.name = { $regex: escapeRegex(search.trim()), $options: 'i' };
    }

    if (featured === 'true') {
      query.isFeatured = true;
    }

    let sortOption = { isFeatured: -1, createdAt: -1 };
    if (sort === 'price_asc') {
      sortOption = { 'pricingConfiguration.basePrice': 1 };
    } else if (sort === 'price_desc') {
      sortOption = { 'pricingConfiguration.basePrice': -1 };
    } else if (sort === 'name_asc') {
      sortOption = { name: 1 };
    }

    const games = await Game.find(query)
      .select('-description -galleryImages -__v')
      .sort(sortOption)
      .lean();

    // Get count of available resources per game
    const gameIds = games.map(g => g._id);
    const resources = await Resource.find({ gameId: { $in: gameIds }, isActive: true })
      .select('gameId')
      .lean();

    const resourceCountByGame = new Map();
    for (const r of resources) {
      const key = r.gameId.toString();
      resourceCountByGame.set(key, (resourceCountByGame.get(key) || 0) + 1);
    }

    const gamesWithResourceCount = games.map((game) => ({
      ...game,
      resourceCount: resourceCountByGame.get(game._id.toString()) || 0
    }));

    const orderedGames = sort ? gamesWithResourceCount : sortGamesPoolFirst(gamesWithResourceCount);

    res.json({
      success: true,
      count: orderedGames.length,
      data: orderedGames
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single game by slug with its active resources
// @route   GET /api/games/:slug
// @access  Public
const getGameBySlug = async (req, res, next) => {
  try {
    const { slug } = req.params;
    const game = await Game.findOne({ slug: slug.toLowerCase() });

    if (!game) {
      return res.status(404).json({
        success: false,
        message: `Game with slug '${slug}' not found.`
      });
    }

    const resources = await Resource.find({ gameId: game._id, isActive: true });

    res.json({
      success: true,
      data: {
        ...game.toObject(),
        resources
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all games for Admin
// @route   GET /api/admin/games
// @access  Admin
const getAdminGames = async (req, res, next) => {
  try {
    const filter = req.query.activeOnly === 'true' ? { isActive: true } : {};
    const games = await Game.find(filter).sort({ createdAt: -1 });

    const gameIds = games.map(g => g._id);
    const resources = await Resource.find({ gameId: { $in: gameIds } });

    const gamesWithResources = games.map(game => {
      const gameObj = game.toObject();
      const gameResources = resources.filter(r => r.gameId.toString() === game._id.toString());
      gameObj.resourceCount = gameResources.length;
      gameObj.activeResourceCount = gameResources.filter(r => r.isActive).length;
      return gameObj;
    });

    res.json({
      success: true,
      data: sortGamesPoolFirst(gamesWithResources)
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create a new game
// @route   POST /api/admin/games
// @access  Admin
const createGame = async (req, res, next) => {
  try {
    const {
      name,
      slug,
      category,
      shortDescription,
      description,
      coverImage,
      galleryImages,
      pricingConfiguration,
      allowedDurations,
      minimumDuration,
      maximumDuration,
      bookingIncrement,
      isActive,
      isFeatured,
      onlineBookingEnabled,
      bookingRules,
      initialResourceCount,
      resourcePrefix
    } = req.body;

    // Generate slug if not provided
    const cleanSlug = slug
      ? slug.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-')
      : name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-');

    // Prevent storing slow inline base64 image blobs inside MongoDB Game documents
    const rawCover = String(coverImage || '').trim();
    const safeCoverImage =
      rawCover && !rawCover.startsWith('data:image/')
        ? rawCover
        : '/images/games/8-ball-pool.jpg';

    const game = await Game.create({
      name: name.trim(),
      slug: cleanSlug,
      category: category.trim(),
      shortDescription,
      description,
      coverImage: safeCoverImage,
      galleryImages: galleryImages || [],
      pricingConfiguration: {
        basePrice: Number(pricingConfiguration?.basePrice) || 100,
        priceUnit: pricingConfiguration?.priceUnit || 'per_hour',
        peakPrice: pricingConfiguration?.peakPrice ? Number(pricingConfiguration.peakPrice) : null,
        peakHoursStart: pricingConfiguration?.peakHoursStart || null,
        peakHoursEnd: pricingConfiguration?.peakHoursEnd || null,
        weekendMultiplier: Number(pricingConfiguration?.weekendMultiplier) || 1.0
      },
      allowedDurations: allowedDurations || [60, 90, 120],
      minimumDuration: Number(minimumDuration) || 60,
      maximumDuration: Number(maximumDuration) || 240,
      bookingIncrement: Number(bookingIncrement) || 30,
      isActive: isActive !== undefined ? isActive : true,
      isFeatured: isFeatured !== undefined ? isFeatured : false,
      onlineBookingEnabled: onlineBookingEnabled !== undefined ? onlineBookingEnabled : true,
      bookingRules: bookingRules || []
    });

    // Optionally create initial resources (e.g. 2 tables/stations)
    const count = parseInt(initialResourceCount, 10) || 0;
    if (count > 0) {
      const prefix = resourcePrefix || name.split(' ')[0];
      const resourcesToCreate = [];
      for (let i = 1; i <= count; i++) {
        resourcesToCreate.push({
          name: `${name} ${i}`,
          gameId: game._id,
          resourceCode: `${prefix.substring(0, 4).toUpperCase()}-${String(i).padStart(2, '0')}`,
          description: `Standard ${name} station`,
          capacity: 4,
          isActive: true
        });
      }
      await Resource.insertMany(resourcesToCreate);
    }

    // Audit log
    await AuditLog.create({
      userId: req.user._id,
      action: 'CREATE_GAME',
      resourceType: 'Game',
      resourceId: game._id.toString(),
      details: { name: game.name, slug: game.slug }
    });

    res.status(201).json({
      success: true,
      message: 'Game created successfully.',
      data: game
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update a game
// @route   PUT /api/admin/games/:id
// @access  Admin
const updateGame = async (req, res, next) => {
  try {
    const { id } = req.params;
    let game = await Game.findById(id);

    if (!game) {
      return res.status(404).json({
        success: false,
        message: 'Game not found.'
      });
    }

    const safeUpdates = pickAllowed(req.body, GAME_UPDATABLE_FIELDS);
    if (safeUpdates.coverImage && String(safeUpdates.coverImage).startsWith('data:image/')) {
      delete safeUpdates.coverImage;
    }
    if (safeUpdates.slug) {
      safeUpdates.slug = safeUpdates.slug.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-');
    }

    game = await Game.findByIdAndUpdate(id, safeUpdates, {
      new: true,
      runValidators: true
    });

    // Audit log
    await AuditLog.create({
      userId: req.user._id,
      action: 'UPDATE_GAME',
      resourceType: 'Game',
      resourceId: game._id.toString(),
      details: { name: game.name }
    });

    res.json({
      success: true,
      message: 'Game updated successfully.',
      data: game
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete or archive a game
// @route   DELETE /api/admin/games/:id
// @access  Admin
const deleteGame = async (req, res, next) => {
  try {
    const { id } = req.params;
    const game = await Game.findById(id);

    if (!game) {
      return res.status(404).json({
        success: false,
        message: 'Game not found.'
      });
    }

    // Check if any bookings exist for this game to preserve booking history
    const bookingsCount = await Booking.countDocuments({ gameId: id });

    if (bookingsCount > 0) {
      // Safely archive / deactivate rather than destroying historical references
      game.isActive = false;
      game.onlineBookingEnabled = false;
      await game.save();

      await AuditLog.create({
        userId: req.user._id,
        action: 'ARCHIVE_GAME',
        resourceType: 'Game',
        resourceId: id,
        details: { name: game.name, reason: 'Preserved due to existing bookings' }
      });

      return res.json({
        success: true,
        message: `Game has ${bookingsCount} existing bookings. It has been deactivated and archived to preserve history.`
      });
    }

    // If no bookings, safe to delete game and resources
    await Resource.deleteMany({ gameId: id });
    await Game.findByIdAndDelete(id);

    await AuditLog.create({
      userId: req.user._id,
      action: 'DELETE_GAME',
      resourceType: 'Game',
      resourceId: id,
      details: { name: game.name }
    });

    res.json({
      success: true,
      message: 'Game and associated resources deleted successfully.'
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Toggle active status
// @route   PATCH /api/admin/games/:id/status
// @access  Admin
const toggleGameStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const game = await Game.findById(id);

    if (!game) {
      return res.status(404).json({ success: false, message: 'Game not found' });
    }

    game.isActive = !game.isActive;
    await game.save();

    res.json({
      success: true,
      message: `Game status changed to ${game.isActive ? 'Active' : 'Inactive'}.`,
      data: game
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getGames,
  getGameBySlug,
  getAdminGames,
  createGame,
  updateGame,
  deleteGame,
  toggleGameStatus
};

