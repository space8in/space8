const SiteSettings = require('../models/SiteSettings');
const { pickAllowed } = require('../middleware/securityMiddleware');

const ADMIN_ALLOWED_SETTINGS_FIELDS = [
  'loungeName',
  'tagline',
  'logo',
  'contactPhone',
  'contactEmail',
  'address',
  'city',
  'state',
  'pincode',
  'mapUrl',
  'mapEmbedUrl',
  'currency',
  'currencySymbol',
  'timeZone',
  'heroContent',
  'aboutContent',
  'socialLinks',
  'cancellationPolicy',
  'bookingSettings',
  'faq'
];

const STAFF_ALLOWED_CONTENT_FIELDS = [
  'loungeName',
  'tagline',
  'logo',
  'heroContent',
  'aboutContent',
  'contactPhone',
  'contactEmail',
  'address',
  'city',
  'state',
  'pincode',
  'mapUrl',
  'mapEmbedUrl',
  'socialLinks',
  'faq'
];

// @desc    Get site settings & content
// @route   GET /api/site-settings
// @access  Public
const getSettings = async (req, res, next) => {
  try {
    let settings = await SiteSettings.findOne();
    if (!settings) {
      settings = await SiteSettings.create({});
    }
    res.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.json({
      success: true,
      data: settings
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update site settings & content (Staff with 'content' permission restricted from payment/currency/rules)
// @route   PUT /api/site-settings/admin
// @access  Admin or Staff('content')
const updateSettings = async (req, res, next) => {
  try {
    const allowedFields =
      req.user.role === 'admin' ? ADMIN_ALLOWED_SETTINGS_FIELDS : STAFF_ALLOWED_CONTENT_FIELDS;
    const payload = pickAllowed(req.body, allowedFields);

    let settings = await SiteSettings.findOne();
    if (!settings) {
      settings = await SiteSettings.create(payload);
    } else {
      settings = await SiteSettings.findByIdAndUpdate(settings._id, payload, {
        new: true,
        runValidators: true
      });
    }

    res.json({
      success: true,
      message: 'Website settings updated successfully.',
      data: settings
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getSettings,
  updateSettings
};
