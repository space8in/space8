// Staff permission modules assignable by Admin.
// Payment, Revenue Analytics, Rates/Pricing, Settings, and Staff Management are strictly Admin-only.

const STAFF_PERMISSIONS = [
  {
    key: 'dashboard',
    label: 'Operations Dashboard',
    description: 'View today’s booking counts, live table availability, and booking volume charts (revenue & payments hidden).'
  },
  {
    key: 'bookings',
    label: 'Bookings & Live Timers',
    description: 'View & create walk-in bookings, update booking status, and start/extend/complete table timers (payments hidden).'
  },
  {
    key: 'calendar',
    label: 'Booking Calendar',
    description: 'View daily, weekly, and monthly table reservation schedules.'
  },
  {
    key: 'games',
    label: 'Games Management',
    description: 'Add, edit, activate/deactivate lounge games.'
  },
  {
    key: 'resources',
    label: 'Tables & Stations',
    description: 'Manage individual tables/stations and maintenance periods.'
  },
  {
    key: 'hours',
    label: 'Hours & Availability',
    description: 'Manage opening hours and holiday schedule exceptions.'
  },
  {
    key: 'customers',
    label: 'Customer Directory',
    description: 'View registered customers and booking history.'
  },
  {
    key: 'offers',
    label: 'Offers & Promos',
    description: 'Create and manage promotional coupon codes.'
  },
  {
    key: 'content',
    label: 'Website Content',
    description: 'Update public website hero, about, and contact content.'
  },
  {
    key: 'gallery',
    label: 'Photo Gallery',
    description: 'Upload and manage lounge gallery images.'
  },
  {
    key: 'notifications',
    label: 'Notifications',
    description: 'View email notification triggers and run alert tests.'
  }
];

const VALID_STAFF_PERMISSION_KEYS = STAFF_PERMISSIONS.map((p) => p.key);

const sanitizeStaffPermissions = (permissions) => {
  if (!Array.isArray(permissions)) return [];
  const unique = new Set();
  for (const perm of permissions) {
    if (typeof perm === 'string' && VALID_STAFF_PERMISSION_KEYS.includes(perm)) {
      unique.add(perm);
    }
  }
  return Array.from(unique);
};

module.exports = {
  STAFF_PERMISSIONS,
  VALID_STAFF_PERMISSION_KEYS,
  sanitizeStaffPermissions
};
