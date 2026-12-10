const mongoose = require('mongoose');

const offerSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: [true, 'Coupon code is required'],
      unique: true,
      uppercase: true,
      trim: true
    },
    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true
    },
    description: {
      type: String,
      default: ''
    },
    discountType: {
      type: String,
      enum: ['percentage', 'fixed'],
      default: 'percentage',
      required: true
    },
    discountValue: {
      type: Number,
      required: [true, 'Discount value is required'],
      min: [0, 'Discount value cannot be negative']
    },
    maxDiscount: {
      type: Number,
      default: null // Cap for percentage discount in currency units
    },
    applicableGameIds: {
      type: [mongoose.Schema.Types.ObjectId],
      ref: 'Game',
      default: [] // Empty array implies all games
    },
    startAt: {
      type: Date,
      required: [true, 'Start date is required']
    },
    endAt: {
      type: Date,
      required: [true, 'Expiration date is required']
    },
    usageLimit: {
      type: Number,
      default: 500
    },
    usageCount: {
      type: Number,
      default: 0
    },
    minimumBookingAmount: {
      type: Number,
      default: 0
    },
    isActive: {
      type: Boolean,
      default: true
    }
  },
  {
    timestamps: true
  }
);

offerSchema.index({ code: 1, isActive: 1 });

module.exports = mongoose.model('Offer', offerSchema);

