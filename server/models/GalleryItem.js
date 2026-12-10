const mongoose = require('mongoose');

const galleryItemSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true
    },
    imageUrl: {
      type: String,
      required: [true, 'Image URL is required']
    },
    category: {
      type: String,
      enum: ['Lounge Ambiance', 'Snooker & Pool', 'Gaming Station', 'Cafe & Bar', 'Events'],
      default: 'Lounge Ambiance'
    },
    caption: {
      type: String,
      default: ''
    },
    isFeatured: {
      type: Boolean,
      default: false
    },
    displayOrder: {
      type: Number,
      default: 0
    }
  },
  {
    timestamps: true
  }
);

galleryItemSchema.index({ displayOrder: 1, isFeatured: -1 });

module.exports = mongoose.model('GalleryItem', galleryItemSchema);

