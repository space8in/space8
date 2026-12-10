const Resource = require('../models/Resource');
const Booking = require('../models/Booking');
const AuditLog = require('../models/AuditLog');
const { pickAllowed } = require('../middleware/securityMiddleware');

const RESOURCE_UPDATABLE_FIELDS = [
  'name',
  'gameId',
  'resourceCode',
  'description',
  'capacity',
  'pricingOverride',
  'isActive'
];

// @desc    Get resources by game ID
// @route   GET /api/games/:gameId/resources
// @access  Public
const getGameResources = async (req, res, next) => {
  try {
    const { gameId } = req.params;
    const resources = await Resource.find({ gameId, isActive: true }).sort({ resourceCode: 1 });
    res.json({
      success: true,
      count: resources.length,
      data: resources
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all resources for Admin
// @route   GET /api/admin/resources
// @access  Admin
const getAdminResources = async (req, res, next) => {
  try {
    const { gameId } = req.query;
    const filter = {};
    if (gameId) filter.gameId = gameId;

    const resources = await Resource.find(filter)
      .populate('gameId', 'name category')
      .sort({ gameId: 1, resourceCode: 1 });

    res.json({
      success: true,
      data: resources
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create a resource
// @route   POST /api/admin/resources
// @access  Admin
const createResource = async (req, res, next) => {
  try {
    const { name, gameId, resourceCode, description, capacity, pricingOverride, isActive } = req.body;

    const existingCode = await Resource.findOne({ resourceCode: resourceCode.toUpperCase().trim() });
    if (existingCode) {
      return res.status(409).json({
        success: false,
        message: `Resource code '${resourceCode}' is already in use.`
      });
    }

    const resource = await Resource.create({
      name: name.trim(),
      gameId,
      resourceCode: resourceCode.toUpperCase().trim(),
      description: description || '',
      capacity: Number(capacity) || 2,
      pricingOverride: {
        basePrice: pricingOverride?.basePrice ? Number(pricingOverride.basePrice) : null,
        priceUnit: pricingOverride?.priceUnit || null
      },
      isActive: isActive !== undefined ? isActive : true
    });

    await AuditLog.create({
      userId: req.user._id,
      action: 'CREATE_RESOURCE',
      resourceType: 'Resource',
      resourceId: resource._id.toString(),
      details: { name: resource.name, code: resource.resourceCode }
    });

    res.status(201).json({
      success: true,
      message: 'Resource created successfully.',
      data: resource
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update a resource
// @route   PUT /api/admin/resources/:id
// @access  Admin
const updateResource = async (req, res, next) => {
  try {
    const { id } = req.params;
    let resource = await Resource.findById(id);

    if (!resource) {
      return res.status(404).json({ success: false, message: 'Resource not found' });
    }

    const safeUpdates = pickAllowed(req.body, RESOURCE_UPDATABLE_FIELDS);
    if (safeUpdates.resourceCode) {
      safeUpdates.resourceCode = safeUpdates.resourceCode.toUpperCase().trim();
      const duplicate = await Resource.findOne({
        _id: { $ne: id },
        resourceCode: safeUpdates.resourceCode
      });
      if (duplicate) {
        return res.status(409).json({
          success: false,
          message: `Resource code '${safeUpdates.resourceCode}' is already used by another resource.`
        });
      }
    }

    resource = await Resource.findByIdAndUpdate(id, safeUpdates, {
      new: true,
      runValidators: true
    }).populate('gameId', 'name');

    res.json({
      success: true,
      message: 'Resource updated successfully.',
      data: resource
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete a resource
// @route   DELETE /api/admin/resources/:id
// @access  Admin
const deleteResource = async (req, res, next) => {
  try {
    const { id } = req.params;
    const resource = await Resource.findById(id);

    if (!resource) {
      return res.status(404).json({ success: false, message: 'Resource not found' });
    }

    const bookingsCount = await Booking.countDocuments({ resourceId: id });
    if (bookingsCount > 0) {
      resource.isActive = false;
      await resource.save();
      return res.json({
        success: true,
        message: `Resource has ${bookingsCount} bookings. Deactivated instead of permanently deleted to preserve history.`
      });
    }

    await Resource.findByIdAndDelete(id);

    res.json({
      success: true,
      message: 'Resource deleted successfully.'
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Add maintenance block to resource
// @route   POST /api/admin/resources/:id/maintenance
// @access  Admin
const addMaintenanceBlock = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { startAt, endAt, reason } = req.body;

    const resource = await Resource.findById(id);
    if (!resource) {
      return res.status(404).json({ success: false, message: 'Resource not found' });
    }

    const startDate = new Date(startAt);
    const endDate = new Date(endAt);

    if (startDate >= endDate) {
      return res.status(400).json({
        success: false,
        message: 'End time must be after start time.'
      });
    }

    resource.maintenancePeriods.push({
      startAt: startDate,
      endAt: endDate,
      reason: reason || 'Scheduled table maintenance'
    });

    await resource.save();

    res.json({
      success: true,
      message: 'Maintenance block added successfully.',
      data: resource
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Remove maintenance block from resource
// @route   DELETE /api/admin/resources/:id/maintenance/:maintenanceId
// @access  Admin
const removeMaintenanceBlock = async (req, res, next) => {
  try {
    const { id, maintenanceId } = req.params;
    const resource = await Resource.findById(id);

    if (!resource) {
      return res.status(404).json({ success: false, message: 'Resource not found' });
    }

    resource.maintenancePeriods = resource.maintenancePeriods.filter(
      m => m._id.toString() !== maintenanceId
    );

    await resource.save();

    res.json({
      success: true,
      message: 'Maintenance block removed.',
      data: resource
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getGameResources,
  getAdminResources,
  createResource,
  updateResource,
  deleteResource,
  addMaintenanceBlock,
  removeMaintenanceBlock
};

