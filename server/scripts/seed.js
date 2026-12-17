require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/User');
const Game = require('../models/Game');
const Resource = require('../models/Resource');
const BusinessHours = require('../models/BusinessHours');
const SiteSettings = require('../models/SiteSettings');
const Offer = require('../models/Offer');
const GalleryItem = require('../models/GalleryItem');
const { connectDB } = require('../config/db');

const initialGamesData = [
  {
    name: 'Snooker Championship',
    slug: 'snooker-championship',
    category: 'Snooker & Pool',
    shortDescription: 'Tournament-grade 12ft English snooker tables fitted with West of England Strachan 6811 tournament cloth and tournament Aramith balls.',
    description: 'Immerse yourself in the classic elegance of championship snooker. Our tables are precision-leveled on 5-piece Italian slate, equipped with professional overhead warm luminaire lights, steel block cushions, and precision cues for an authentic masterclass experience. Perfect for single frames, practice routines, or competitive matches.',
    coverImage: '/images/games/snooker.jpg',
    galleryImages: [
      '/images/games/snooker.jpg',
      '/images/games/8-ball-pool.jpg'
    ],
    pricingConfiguration: {
      basePrice: 250,
      priceUnit: 'per_hour',
      peakPrice: 300,
      peakHoursStart: '18:00',
      peakHoursEnd: '23:30',
      weekendMultiplier: 1.15
    },
    allowedDurations: [60, 90, 120, 180],
    minimumDuration: 60,
    maximumDuration: 300,
    bookingIncrement: 30,
    isActive: true,
    isFeatured: true,
    onlineBookingEnabled: true,
    bookingRules: [
      'Standard cue sports attire recommended.',
      'Chalk provided; please do not tap chalk over the cloth.',
      'No drinks or food directly on the table rails.'
    ],
    resources: [
      { name: 'Snooker Table 1 (Championship Star)', code: 'SNK-01', capacity: 4 },
      { name: 'Snooker Table 2 (Riley Aristocrat)', code: 'SNK-02', capacity: 4 },
      { name: 'Snooker Table 3 (Silver Cup)', code: 'SNK-03', capacity: 4 }
    ]
  },
  {
    name: '8-Ball Tournament Pool',
    slug: '8-ball-tournament-pool',
    category: 'Snooker & Pool',
    shortDescription: '9ft American Brunswick tournament pool tables with fast Simonis 860 cloth and responsive Artemis drop pockets.',
    description: 'Fast-paced, vibrant, and thrilling. Our 9-foot slate pool tables offer lightning action for 8-ball, 9-ball, and straight pool matches. Enjoy ergonomic cue racks, magnetic ball return, and ambient lounge sound as you challenge friends or hone your bank shots.',
    coverImage: '/images/games/8-ball-pool.jpg',
    galleryImages: [
      '/images/games/8-ball-pool.jpg',
      '/images/games/snooker.jpg'
    ],
    pricingConfiguration: {
      basePrice: 150,
      priceUnit: 'per_hour',
      peakPrice: 180,
      peakHoursStart: '18:00',
      peakHoursEnd: '23:30',
      weekendMultiplier: 1.1
    },
    allowedDurations: [30, 60, 90, 120, 180],
    minimumDuration: 30,
    maximumDuration: 240,
    bookingIncrement: 30,
    isActive: true,
    isFeatured: true,
    onlineBookingEnabled: true,
    bookingRules: [
      'Jump shots only permitted with specialized jump cues.',
      'Break balls only with designated break sticks.'
    ],
    resources: [
      { name: 'Pool Table 1 (Brunswick Gold Crown)', code: 'POOL-01', capacity: 4 },
      { name: 'Pool Table 2 (Diamond Pro-Am)', code: 'POOL-02', capacity: 4 },
      { name: 'Pool Table 3 (Rasson Victory)', code: 'POOL-03', capacity: 4 },
      { name: 'Pool Table 4 (Centennial Slate)', code: 'POOL-04', capacity: 4 }
    ]
  },
  {
    name: 'PS5 Next-Gen Gaming Pod',
    slug: 'ps5-gaming-pod',
    category: 'Console Gaming',
    shortDescription: 'Dedicated private gaming stations with PlayStation 5 consoles, 4K 120Hz OLED monitors, and premium DualSense controllers.',
    description: 'Level up your gaming experience. Access our extensive digital game library featuring EA FC 26, NBA 2K26, Mortal Kombat 1, Tekken 8, Gran Turismo 7, and Call of Duty on ultra-responsive displays with comfortable executive gaming armchairs.',
    coverImage: '/images/games/ps5-pod.webp',
    galleryImages: [
      '/images/games/ps5-pod.webp'
    ],
    pricingConfiguration: {
      basePrice: 100,
      priceUnit: 'per_hour',
      peakPrice: 120,
      peakHoursStart: '17:00',
      peakHoursEnd: '23:30',
      weekendMultiplier: 1.0
    },
    allowedDurations: [60, 90, 120, 180],
    minimumDuration: 60,
    maximumDuration: 240,
    bookingIncrement: 30,
    isActive: true,
    isFeatured: true,
    onlineBookingEnabled: true,
    bookingRules: [
      'Up to 4 wireless controllers available upon request.',
      'Save data stored in cloud profile or guest slots.'
    ],
    resources: [
      { name: 'PS5 Station 1 (OLED Ultra Pod)', code: 'PS5-01', capacity: 4 },
      { name: 'PS5 Station 2 (OLED Duo Pod)', code: 'PS5-02', capacity: 4 }
    ]
  },
  {
    name: 'Zero-Gravity Massage Recliner',
    slug: 'zero-gravity-massage-recliner',
    category: 'Wellness & Relaxation',
    shortDescription: 'Full-body 4D AI therapeutic acupressure massage recliners with soothing heat therapy and zero-gravity weightlessness.',
    description: 'Unwind completely before or after your cue games. Our 4D robotic massage recliners feature 24 automated programs, deep tissue lumbar rollers, calf compression air-bags, and bluetooth soundscapes to dissolve stress and fatigue.',
    coverImage: 'https://images.unsplash.com/photo-1540555700478-4be289fbecef?auto=format&fit=crop&w=1200&q=80',
    galleryImages: [
      'https://images.unsplash.com/photo-1540555700478-4be289fbecef?auto=format&fit=crop&w=1200&q=80'
    ],
    pricingConfiguration: {
      basePrice: 50,
      priceUnit: 'per_30_min',
      peakPrice: null,
      weekendMultiplier: 1.0
    },
    allowedDurations: [30, 60],
    minimumDuration: 30,
    maximumDuration: 60,
    bookingIncrement: 30,
    isActive: true,
    isFeatured: false,
    onlineBookingEnabled: true,
    bookingRules: [
      'Please remove shoes before stepping into the recliner footwells.',
      'Single user per recliner session.'
    ],
    resources: [
      { name: 'Zero-Gravity Recliner 1', code: 'MAS-01', capacity: 1 },
      { name: 'Zero-Gravity Recliner 2', code: 'MAS-02', capacity: 1 }
    ]
  }
];

const syncAdminAccount = async () => {
  const envEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const adminEmail =
    envEmail && envEmail !== 'super8.in@gmail.com' ? envEmail : 'space8.in@gmail.com';
  const envPass = process.env.ADMIN_PASSWORD || '';
  const adminPassword = envPass && envPass !== 'Eight@8' ? envPass : 'eight';

  if (process.env.NODE_ENV === 'production' && (!adminEmail || adminPassword.length < 4)) {
    throw new Error('FATAL: ADMIN_EMAIL and ADMIN_PASSWORD are required in production.');
  }

  // Migrate/remove legacy super8.in@gmail.com or admin@billiardslounge.com admin accounts
  const legacyAdmins = await User.find({
    email: { $in: ['super8.in@gmail.com', 'admin@billiardslounge.com'] },
    role: 'admin'
  });

  let adminUser = await User.findOne({ email: adminEmail });
  if (!adminUser && legacyAdmins.length > 0) {
    adminUser = legacyAdmins[0];
    adminUser.email = adminEmail;
  } else if (legacyAdmins.length > 0) {
    await User.deleteMany({
      email: { $in: ['super8.in@gmail.com', 'admin@billiardslounge.com'] },
      _id: { $ne: adminUser._id }
    });
  }

  const adminName = process.env.ADMIN_NAME || 'Space8 Admin';
  if (!adminUser) {
    const passwordHash = await User.hashPassword(adminPassword);
    await User.create({
      name: adminName,
      email: adminEmail,
      phone: '+91 98765 00000',
      passwordHash,
      role: 'admin',
      isActive: true,
      isEmailVerified: true
    });
    console.log(`[Seed] Created Administrator account: ${adminEmail}`);
  } else {
    adminUser.name = adminName;
    adminUser.role = 'admin';
    adminUser.isActive = true;
    adminUser.isEmailVerified = true;
    adminUser.passwordHash = await User.hashPassword(adminPassword);
    await adminUser.save();
    console.log(`[Seed] Synchronized Administrator credentials: ${adminEmail}`);
  }
};

const seedDatabase = async () => {
  console.log('[Seed] Starting database initialization...');

  // 1. Seed or Verify Configured Administrator Account
  await syncAdminAccount();

  // Ensure all user accounts are marked verified (OTP verification is disabled)
  const legacyRes = await User.updateMany(
    { isEmailVerified: false },
    { $set: { isEmailVerified: true, emailOtpHash: null, emailOtpExpire: null } }
  );
  if (legacyRes.modifiedCount > 0) {
    console.log(`[Seed] Marked ${legacyRes.modifiedCount} existing user account(s) as email verified.`);
  }

  // 2. Seed Games and Resources
  const existingGamesCount = await Game.countDocuments();
  if (existingGamesCount === 0) {
    console.log('[Seed] Seeding initial game categories and bookable resources...');
    for (const gData of initialGamesData) {
      const { resources, ...gameProps } = gData;
      const createdGame = await Game.create(gameProps);

      if (resources && resources.length > 0) {
        const resourcesToInsert = resources.map(r => ({
          name: r.name,
          gameId: createdGame._id,
          resourceCode: r.code,
          capacity: r.capacity || 2,
          isActive: true
        }));
        await Resource.insertMany(resourcesToInsert);
      }
    }
    console.log(`[Seed] Successfully seeded ${initialGamesData.length} games and their resources.`);
  }

  // Remove deprecated Chess / Artisan Chess & Strategy Lounge if present in database
  await removeDeprecatedChessGames();

  // 3. Seed Business Hours (7 Days)
  const existingHoursCount = await BusinessHours.countDocuments();
  if (existingHoursCount === 0) {
    console.log('[Seed] Seeding standard 7-day business operating hours...');
    const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const hoursToInsert = [];

    for (let day = 0; day < 7; day++) {
      hoursToInsert.push({
        dayOfWeek: day,
        dayName: dayNames[day],
        isClosed: false,
        openingTime: '10:00',
        closingTime: (day === 5 || day === 6) ? '23:59' : '23:30', // Extended on Fri & Sat
        breakPeriods: []
      });
    }
    await BusinessHours.insertMany(hoursToInsert);
    console.log('[Seed] Seeded standard operating hours (10:00 AM - 11:30 PM daily).');
  }

  // 4. Seed Site Settings & Branding
  const brandingDetails = {
    loungeName: 'Space8',
    tagline: 'Luxury American Pool, Snooker & Gaming Lounge',
    contactEmail: 'space8.in@gmail.com',
    address: 'Main Road, Areekode, Malappuram, Kerala 673639',
    city: 'Areekode',
    state: 'Kerala',
    pincode: '673639',
    mapUrl: 'https://maps.google.com/?q=11.232889,76.038278',
    mapEmbedUrl: 'https://maps.google.com/maps?q=11.232889,76.038278&hl=en&z=17&output=embed',
    heroContent: {
      badge: 'Space8 Lounge',
      heading: 'One Space Endless Experience',
      subheading: 'Experience world-class American tournament pool, championship snooker tables, next-gen PS5 gaming pods. Book online in seconds.',
      bgImage: 'https://images.unsplash.com/photo-1544919982-b61976f0ba43?auto=format&fit=crop&w=2000&q=85',
      primaryCtaText: 'Book Your Session',
      primaryCtaLink: '/book',
      secondaryCtaText: 'Explore Our Games',
      secondaryCtaLink: '/games'
    }
  };

  const existingSettings = await SiteSettings.findOne();
  if (!existingSettings) {
    console.log('[Seed] Seeding initial lounge site settings & branding content...');
    await SiteSettings.create(brandingDetails);
    console.log('[Seed] Seeded Space8 site settings.');
  } else {
    Object.assign(existingSettings, brandingDetails);
    await existingSettings.save();
    console.log('[Seed] Updated site settings to Space8 with American Billiards theme.');
  }

  // 5. Seed Promotional Offers
  const existingOffersCount = await Offer.countDocuments();
  if (existingOffersCount === 0) {
    console.log('[Seed] Seeding initial promotional coupon codes...');
    const now = new Date();
    const oneYearLater = new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000);

    await Offer.insertMany([
      {
        code: 'LOUNGE20',
        title: '20% Welcome Lounge Discount',
        description: 'Get 20% off your session on any table or station.',
        discountType: 'percentage',
        discountValue: 20,
        maxDiscount: 100,
        minimumBookingAmount: 150,
        startAt: now,
        endAt: oneYearLater,
        usageLimit: 1000,
        isActive: true
      },
      {
        code: 'CUE50',
        title: '₹50 Flat Weekend Play Credit',
        description: 'Enjoy ₹50 instant deduction on bookings above ₹200.',
        discountType: 'fixed',
        discountValue: 50,
        minimumBookingAmount: 200,
        startAt: now,
        endAt: oneYearLater,
        usageLimit: 500,
        isActive: true
      }
    ]);
    console.log('[Seed] Seeded promo codes LOUNGE20 and CUE50.');
  }

  // 6. Seed Gallery Items
  const existingGalleryCount = await GalleryItem.countDocuments();
  if (existingGalleryCount === 0) {
    console.log('[Seed] Seeding gallery images...');
    await GalleryItem.insertMany([
      {
        title: 'Championship English Snooker Table',
        imageUrl: 'https://images.unsplash.com/photo-1575361204480-aadea25e6e68?auto=format&fit=crop&w=1200&q=80',
        category: 'Snooker & Pool',
        caption: '12ft Strachan 6811 cloth under warm tournament luminaires',
        isFeatured: true,
        displayOrder: 1
      },
      {
        title: 'Tournament 9ft Slate Pool Arena',
        imageUrl: 'https://images.unsplash.com/photo-1544919982-b61976f0ba43?auto=format&fit=crop&w=1200&q=80',
        category: 'Snooker & Pool',
        caption: 'Brunswick Gold Crown tables with Simonis cloth',
        isFeatured: true,
        displayOrder: 2
      },
      {
        title: 'Next-Gen PS5 Gaming Lounge',
        imageUrl: 'https://images.unsplash.com/photo-1606813907291-d86efa9b94db?auto=format&fit=crop&w=1200&q=80',
        category: 'Gaming Station',
        caption: '4K OLED gaming bays with high refresh rate panels',
        isFeatured: true,
        displayOrder: 3
      },
      {
        title: 'Artisan Cafe & Mocktail Bar',
        imageUrl: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1200&q=80',
        category: 'Cafe & Bar',
        caption: 'Specialty pour-overs, iced drinks, and gourmet snacks',
        isFeatured: true,
        displayOrder: 4
      }
    ]);
    console.log('[Seed] Seeded gallery images.');
  }

  console.log('[Seed] Database initialization complete!');
};

const removeDeprecatedChessGames = async () => {
  const removedChessGames = await Game.find({
    $or: [
      { slug: 'artisan-chess-lounge' },
      { name: /artisan chess/i },
      { name: /\bchess\b/i }
    ]
  }).select('_id');
  if (removedChessGames.length > 0) {
    const chessGameIds = removedChessGames.map((g) => g._id);
    await Resource.deleteMany({ gameId: { $in: chessGameIds } });
    await Game.deleteMany({ _id: { $in: chessGameIds } });
    console.log(`[Seed] Removed ${removedChessGames.length} deprecated chess game(s) and resources.`);
  }
};

/**
 * Ensure built-in game images point to lightweight local static assets and strip any slow base64 blobs
 * that may have been persisted in MongoDB previously.
 */
const syncBuiltInGameAssets = async () => {
  await syncAdminAccount();
  await removeDeprecatedChessGames();

  // Keep SiteSettings clean with Space8 branding
  await SiteSettings.updateMany(
    {
      $or: [
        { tagline: /billiards lounge/i },
        { contactEmail: /billiardslounge/i },
        { 'heroContent.badge': /billiards/i },
        { 'aboutContent.story': /billiards lounge/i },
        { 'aboutContent.title': /Connoisseurs of the Game/i }
      ]
    },
    {
      $set: {
        loungeName: 'Space8',
        tagline: 'Luxury American Pool, Snooker & Gaming Lounge',
        contactEmail: 'space8.in@gmail.com',
        'heroContent.badge': 'Space8 Lounge',
        'aboutContent.title': 'One Space. Built for Every Game.',
        'aboutContent.story':
          'Space8 was created as Areekode\'s dedicated indoor social arena — bringing tournament-level 8-Ball Pool, championship snooker, and private 4K 120Hz PS5 gaming pods together under one refined roof.'
      }
    }
  );

  const staticMap = {
    'snooker-championship': {
      coverImage: '/images/games/snooker.jpg',
      galleryImages: ['/images/games/snooker.jpg', '/images/games/8-ball-pool.jpg']
    },
    '8-ball-tournament-pool': {
      coverImage: '/images/games/8-ball-pool.jpg',
      galleryImages: ['/images/games/8-ball-pool.jpg', '/images/games/snooker.jpg']
    },
    'ps5-gaming-pod': {
      coverImage: '/images/games/ps5-pod.webp',
      galleryImages: ['/images/games/ps5-pod.webp']
    }
  };

  for (const [slug, assets] of Object.entries(staticMap)) {
    await Game.updateOne({ slug }, { $set: assets });
  }

  // Strip any slow inline base64 data URIs on other custom games
  await Game.updateMany(
    { coverImage: { $regex: /^data:image\//i } },
    { $set: { coverImage: '/images/games/8-ball-pool.jpg' } }
  );
};

const autoSeedIfEmpty = async () => {
  const gamesCount = await Game.countDocuments();
  if (gamesCount === 0) {
    console.log('[AutoSeed] Empty database detected. Running automatic initial setup...');
    await seedDatabase();
  } else {
    await syncBuiltInGameAssets();
  }
};

// If run directly from CLI (e.g. `npm run seed`)
if (require.main === module) {
  (async () => {
    try {
      await connectDB();
      await seedDatabase();
      console.log('\n[Seed Success] Initial administrator account synchronized.');
      console.log(`Email: ${process.env.ADMIN_EMAIL || 'configured admin email'}`);
      console.log('Password: [HIDDEN - read from ADMIN_PASSWORD in server/.env]\n');
      process.exit(0);
    } catch (err) {
      console.error('[Seed Error]', err);
      process.exit(1);
    }
  })();
}

module.exports = { seedDatabase, autoSeedIfEmpty, syncBuiltInGameAssets };

