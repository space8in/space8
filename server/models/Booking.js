const mongoose = require('mongoose');

const bookingSchema = new mongoose.Schema(
  {
    bookingReference: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      index: true
    },
    orderId: {
      type: String,
      unique: true,
      sparse: true,
      uppercase: true,
      trim: true,
      index: true
    },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true
    },
    customerName: {
      type: String,
      required: [true, 'Customer name is required'],
      trim: true
    },
    customerEmail: {
      type: String,
      required: [true, 'Customer email is required'],
      lowercase: true,
      trim: true
    },
    customerPhone: {
      type: String,
      default: '',
      trim: true
    },
    gameId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Game',
      required: [true, 'Game is required'],
      index: true
    },
    resourceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Resource',
      required: [true, 'Resource is required'],
      index: true
    },
    startAt: {
      type: Date,
      required: [true, 'Start date and time is required'],
      index: true
    },
    endAt: {
      type: Date,
      required: [true, 'End date and time is required'],
      index: true
    },
    durationMinutes: {
      type: Number,
      required: [true, 'Duration in minutes is required'],
      min: 15
    },
    pricingSnapshot: {
      baseRate: { type: Number, required: true },
      priceUnit: { type: String, default: 'per_hour' },
      hourlyEquivalent: { type: Number, required: true },
      peakRateApplied: { type: Boolean, default: false },
      weekendMultiplierApplied: { type: Number, default: 1.0 },
      appliedOfferCode: { type: String, default: null },
      discountPercentage: { type: Number, default: 0 }
    },
    subtotal: {
      type: Number,
      required: true,
      min: 0
    },
    discountAmount: {
      type: Number,
      default: 0,
      min: 0
    },
    depositAmount: {
      type: Number,
      default: 0,
      min: 0
    },
    totalAmount: {
      type: Number,
      required: true,
      min: 0
    },
    currency: {
      type: String,
      default: 'INR',
      uppercase: true
    },
    bookingStatus: {
      type: String,
      enum: ['pending', 'confirmed', 'cancelled', 'completed', 'no_show'],
      default: 'confirmed',
      index: true
    },
    paymentStatus: {
      type: String,
      enum: ['unpaid', 'pending', 'paid', 'partially_paid', 'refunded', 'failed'],
      default: 'unpaid'
    },
    paymentTiming: {
      type: String,
      enum: ['pay_after_play', 'prepaid'],
      default: 'pay_after_play'
    },
    paymentMode: {
      type: String,
      enum: ['upi', 'cash', 'online', 'card', null],
      default: null
    },
    amountReceived: {
      type: Number,
      default: 0
    },
    paidAt: {
      type: Date,
      default: null
    },
    paymentReference: {
      type: String,
      default: null
    },
    notes: {
      type: String,
      default: ''
    },
    bookingSource: {
      type: String,
      enum: ['website', 'manual'],
      default: 'website',
      index: true
    },
    cancellationReason: {
      type: String,
      default: null
    },
    cancelledAt: {
      type: Date,
      default: null
    },
    cancelledBy: {
      type: String,
      enum: ['customer', 'admin', null],
      default: null
    },
    refundAmount: {
      type: Number,
      default: 0
    },
    refundMode: {
      type: String,
      enum: ['upi', 'cash', 'online', 'card', 'original', null],
      default: null
    },
    refundedAt: {
      type: Date,
      default: null
    },
    refundReference: {
      type: String,
      default: null
    },
    refundReason: {
      type: String,
      default: null
    },
    sessionStatus: {
      type: String,
      enum: ['scheduled', 'in_progress', 'completed'],
      default: 'scheduled'
    },
    actualStartTime: {
      type: Date,
      default: null
    },
    sessionEndTime: {
      type: Date,
      default: null
    },
    extraMinutes: {
      type: Number,
      default: 0
    },
    extraAmount: {
      type: Number,
      default: 0,
      min: 0
    },
    timeEndedNotified: {
      type: Boolean,
      default: false
    },
    timeEndedNotifiedAdmin: {
      type: Boolean,
      default: false
    },
    timeEndedNotifiedCustomer: {
      type: Boolean,
      default: false
    },
    timeEndedNotifiedStaff: {
      type: Boolean,
      default: false
    },
    sessionCompletedNotifiedAdmin: {
      type: Boolean,
      default: false
    },
    sessionCompletedNotifiedCustomer: {
      type: Boolean,
      default: false
    },
    sessionCompletedNotifiedStaff: {
      type: Boolean,
      default: false
    },
    sessionCompletedAt: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true
  }
);

// Compound index for querying resource availability over time
bookingSchema.index({ resourceId: 1, bookingStatus: 1, startAt: 1, endAt: 1 });
bookingSchema.index({ customerId: 1, startAt: -1 });
bookingSchema.index({ customerPhone: 1, startAt: -1 });

module.exports = mongoose.model('Booking', bookingSchema);

