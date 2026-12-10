const mongoose = require('mongoose');

const maintenancePeriodSchema = new mongoose.Schema(
  {
    startAt: {
      type: Date,
      required: true
    },
    endAt: {
      type: Date,
      required: true
    },
    reason: {
      type: String,
      default: 'Scheduled maintenance or table cloth re-felting'
    }
  },
  { _id: true }
);

const resourceSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Resource name is required'],
      trim: true
    },
    gameId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Game',
      required: [true, 'Associated game is required']
    },
    resourceCode: {
      type: String,
      required: [true, 'Resource code is required'],
      unique: true,
      uppercase: true,
      trim: true
    },
    description: {
      type: String,
      default: ''
    },
    capacity: {
      type: Number,
      default: 2,
      min: 1
    },
    pricingOverride: {
      basePrice: {
        type: Number,
        default: null
      },
      priceUnit: {
        type: String,
        enum: ['per_hour', 'per_30_min', null],
        default: null
      }
    },
    isActive: {
      type: Boolean,
      default: true
    },
    maintenancePeriods: {
      type: [maintenancePeriodSchema],
      default: []
    }
  },
  {
    timestamps: true
  }
);

resourceSchema.index({ gameId: 1, isActive: 1 });

module.exports = mongoose.model('Resource', resourceSchema);
