const mongoose = require('mongoose');

const breakPeriodSchema = new mongoose.Schema(
  {
    start: { type: String, required: true }, // e.g. "14:00"
    end: { type: String, required: true },   // e.g. "15:00"
    label: { type: String, default: 'Staff maintenance / break' }
  },
  { _id: false }
);

const businessHoursSchema = new mongoose.Schema(
  {
    dayOfWeek: {
      type: Number,
      required: true,
      min: 0,
      max: 6,
      unique: true
    },
    dayName: {
      type: String,
      required: true,
      enum: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
    },
    isClosed: {
      type: Boolean,
      default: false
    },
    openingTime: {
      type: String,
      default: '10:00', // 24-hr format HH:mm
      required: true
    },
    closingTime: {
      type: String,
      default: '23:30', // 24-hr format HH:mm
      required: true
    },
    breakPeriods: {
      type: [breakPeriodSchema],
      default: []
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model('BusinessHours', businessHoursSchema);
