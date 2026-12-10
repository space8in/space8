const mongoose = require('mongoose');

const availabilityExceptionSchema = new mongoose.Schema(
  {
    date: {
      type: String, // "YYYY-MM-DD"
      required: true
    },
    isClosed: {
      type: Boolean,
      default: true
    },
    specialOpenTime: {
      type: String, // e.g. "12:00" if modified hours
      default: null
    },
    specialCloseTime: {
      type: String, // e.g. "18:00" if modified hours
      default: null
    },
    reason: {
      type: String,
      required: true
    },
    resourceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Resource',
      default: null
    },
    gameId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Game',
      default: null
    }
  },
  {
    timestamps: true
  }
);

availabilityExceptionSchema.index({ date: 1 });

module.exports = mongoose.model('AvailabilityException', availabilityExceptionSchema);

