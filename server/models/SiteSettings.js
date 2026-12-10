const mongoose = require('mongoose');

const siteSettingsSchema = new mongoose.Schema(
  {
    loungeName: {
      type: String,
      default: 'Space8'
    },
    tagline: {
      type: String,
      default: 'Luxury American Billiards & Gaming Lounge'
    },
    logo: {
      type: String,
      default: ''
    },
    contactPhone: {
      type: String,
      default: '+91 98765 43210'
    },
    contactEmail: {
      type: String,
      default: 'contact@billiardslounge.site'
    },
    address: {
      type: String,
      default: 'Main Road, Areekode, Malappuram, Kerala 673639'
    },
    city: {
      type: String,
      default: 'Areekode'
    },
    state: {
      type: String,
      default: 'Kerala'
    },
    pincode: {
      type: String,
      default: '673639'
    },
    mapUrl: {
      type: String,
      default: 'https://maps.google.com/?q=11.232889,76.038278'
    },
    mapEmbedUrl: {
      type: String,
      default: 'https://maps.google.com/maps?q=11.232889,76.038278&hl=en&z=17&output=embed'
    },
    currency: {
      type: String,
      default: 'INR'
    },
    currencySymbol: {
      type: String,
      default: '₹'
    },
    timeZone: {
      type: String,
      default: 'Asia/Kolkata'
    },
    heroContent: {
      badge: { type: String, default: '' },
      heading: { type: String, default: 'One Space Endless Experience' },
      subheading: {
        type: String,
        default: 'Experience world-class American tournament pool, championship snooker tables, next-gen PS5 gaming pods. Book online in seconds.'
      },
      bgImage: {
        type: String,
        default: 'https://images.unsplash.com/photo-1544919982-b61976f0ba43?auto=format&fit=crop&w=2000&q=85'
      },
      primaryCtaText: { type: String, default: 'Book Your Session' },
      primaryCtaLink: { type: String, default: '/book' },
      secondaryCtaText: { type: String, default: 'Explore Our Games' },
      secondaryCtaLink: { type: String, default: '/games' }
    },
    aboutContent: {
      title: { type: String, default: 'Crafted for Connoisseurs of the Game' },
      story: {
        type: String,
        default: 'Founded with a passion for precision American cue sports and refined leisure, Space8 brings an elevated club atmosphere where players of all skill levels can hone their craft. From tournament-grade Simonis cloths and Aramith balls to atmospheric lounge lighting and high-fidelity sound, every detail is engineered for perfection.'
      },
      features: [
        {
          title: { type: String, default: 'Tournament Specification Tables' },
          description: { type: String, default: 'Full-sized championship English snooker and Brunswick pool tables maintained daily.' },
          icon: { type: String, default: 'Target' }
        },
        {
          title: { type: String, default: 'Effortless Online Reservations' },
          description: { type: String, default: 'Live slot availability, zero wait times, and instant digital confirmations.' },
          icon: { type: String, default: 'CalendarCheck' }
        },
        {
          title: { type: String, default: 'Lounge Comfort & Refreshments' },
          description: { type: String, default: 'Artisanal mocktails, gourmet cafe menu, and ergonomic massage seating.' },
          icon: { type: String, default: 'Coffee' }
        },
        {
          title: { type: String, default: 'Next-Gen PS5 Gaming Lounges' },
          description: { type: String, default: '4K OLED displays with the latest multiplayer hits and ultra-low latency setups.' },
          icon: { type: String, default: 'Gamepad2' }
        }
      ],
      stats: [
        { label: { type: String, default: 'Championship Tables' }, value: { type: String, default: '8+' } },
        { label: { type: String, default: 'Active Club Members' }, value: { type: String, default: '2,500+' } },
        { label: { type: String, default: 'Tournaments Hosted' }, value: { type: String, default: '45+' } },
        { label: { type: String, default: 'Customer Rating' }, value: { type: String, default: '4.9 ★' } }
      ]
    },
    socialLinks: {
      instagram: { type: String, default: 'https://instagram.com' },
      facebook: { type: String, default: 'https://facebook.com' },
      whatsapp: { type: String, default: '+919876543210' },
      youtube: { type: String, default: 'https://youtube.com' }
    },
    cancellationPolicy: {
      allowedHoursBefore: { type: Number, default: 1 },
      refundPercentage: { type: Number, default: 100 },
      terms: {
        type: String,
        default: 'Cancellations and slot changes made at least 1 hour prior to the reserved slot start time are fully permitted. Changes or cancellations within 1 hour are locked.'
      }
    },
    bookingSettings: {
      requireLogin: { type: Boolean, default: true },
      requireDeposit: { type: Boolean, default: false },
      depositType: { type: String, enum: ['percentage', 'fixed'], default: 'fixed' },
      depositValue: { type: Number, default: 100 },
      bufferTimeMinutes: { type: Number, default: 0 },
      maxAdvanceDays: { type: Number, default: 14 },
      paymentGatewayEnabled: { type: Boolean, default: false }
    },
    faqs: [
      {
        question: { type: String, default: 'Do I need to book in advance?' },
        answer: { type: String, default: 'Walk-ins are welcome subject to table availability, but we strongly recommend booking online via our site to guarantee your preferred table or station without waiting.' }
      },
      {
        question: { type: String, default: 'Can I bring my own cue stick?' },
        answer: { type: String, default: 'Absolutely! Players are welcome to bring their own personal cues. We also provide balanced house cues, chalks, and accessories free with every session.' }
      },
      {
        question: { type: String, default: 'What is your cancellation policy?' },
        answer: { type: String, default: 'You can cancel or reschedule any booking up to 1 hour before the start time directly from your "My Bookings" page.' }
      },
      {
        question: { type: String, default: 'Is there food and beverage service available?' },
        answer: { type: String, default: 'Yes, our lounge offers specialty gourmet appetizers, artisan coffee, chilled mocktails, and fresh snacks served directly to your table.' }
      }
    ],
    testimonials: [
      {
        name: { type: String, default: 'Rohit Sharma' },
        rating: { type: Number, default: 5 },
        comment: { type: String, default: 'Best snooker tables in the city! The Strachan cloth is pristine, lighting is tournament standard, and booking through the website took literally 30 seconds.' },
        role: { type: String, default: 'Snooker Enthusiast' },
        date: { type: String, default: 'October 2026' }
      },
      {
        name: { type: String, default: 'Priya Narang' },
        rating: { type: Number, default: 5 },
        comment: { type: String, default: 'The ambiance is unmatched. We loved the PS5 station and the massage chairs while waiting for our pool tournament. Truly a luxury experience.' },
        role: { type: String, default: 'Weekend Regular' },
        date: { type: String, default: 'November 2026' }
      },
      {
        name: { type: String, default: 'Karan Mehra' },
        rating: { type: Number, default: 5 },
        comment: { type: String, default: 'Clean, classy, and prompt staff. The transparent hourly rates and seamless online booking make this my go-to lounge every Friday night.' },
        role: { type: String, default: 'Club Member' },
        date: { type: String, default: 'November 2026' }
      }
    ]
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model('SiteSettings', siteSettingsSchema);

