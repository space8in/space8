const mongoose = require('mongoose');

const gameSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Game name is required'],
      trim: true,
      unique: true
    },
    slug: {
      type: String,
      required: [true, 'Slug is required'],
      unique: true,
      lowercase: true,
      trim: true
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      trim: true
    },
    shortDescription: {
      type: String,
      required: [true, 'Short description is required'],
      maxlength: 300
    },
    description: {
      type: String,
      required: [true, 'Full description is required']
    },
    coverImage: {
      type: String,
      default: '/images/games/8-ball-pool.jpg'
    },
    galleryImages: {
      type: [String],
      default: []
    },
    pricingConfiguration: {
      basePrice: {
        type: Number,
        required: [true, 'Base price is required'],
        min: [0, 'Base price cannot be negative']
      },
      priceUnit: {
        type: String,
        enum: ['per_hour', 'per_30_min'],
        default: 'per_hour'
      },
      peakPrice: {
        type: Number,
        default: null
      },
      peakHoursStart: {
        type: String, // e.g. "18:00"
        default: null
      },
      peakHoursEnd: {
        type: String, // e.g. "23:00"
        default: null
      },
      weekendMultiplier: {
        type: Number,
        default: 1.0,
        min: 0.5
      },
      extra15MinPrice: {
        type: Number,
        default: null,
        min: 0
      },
      extra30MinPrice: {
        type: Number,
        default: null,
        min: 0
      }
    },
    allowedDurations: {
      type: [Number], // Durations in minutes: e.g. [30, 60, 90, 120]
      default: [60, 90, 120]
    },
    minimumDuration: {
      type: Number,
      default: 60,
      min: 15
    },
    maximumDuration: {
      type: Number,
      default: 240,
      max: 720
    },
    bookingIncrement: {
      type: Number,
      default: 30, // 30-min slot intervals
      enum: [15, 30, 60]
    },
    advanceBookingDays: {
      type: Number,
      default: 14,
      min: 1
    },
    minimumNoticeHours: {
      type: Number,
      default: 0,
      min: 0
    },
    isActive: {
      type: Boolean,
      default: true
    },
    isFeatured: {
      type: Boolean,
      default: false
    },
    onlineBookingEnabled: {
      type: Boolean,
      default: true
    },
    bookingRules: {
      type: [String],
      default: []
    }
  },
  {
    timestamps: true
  }
);

gameSchema.index({ slug: 1, isActive: 1 });
gameSchema.index({ category: 1, isActive: 1 });

module.exports = mongoose.model('Game', gameSchema);

