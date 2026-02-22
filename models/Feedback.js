const mongoose = require('mongoose');

const feedbackSchema = new mongoose.Schema({
  event: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Event',
    required: true
  },
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  rating: {
    type: Number,
    required: [true, 'Rating is required'],
    min: [1, 'Rating must be at least 1'],
    max: [5, 'Rating cannot exceed 5']
  },
  comment: {
    type: String,
    required: [true, 'Comment is required'],
    trim: true,
    maxlength: [500, 'Comment cannot exceed 500 characters']
  },
  isApproved: {
    type: Boolean,
    default: false
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true
});

// Prevent duplicate feedback from same user for same event
feedbackSchema.index({ event: 1, user: 1 }, { unique: true });

// Add average rating calculation for events
feedbackSchema.statics.calculateAverageRating = async function(eventId) {
  const stats = await this.aggregate([
    { $match: { event: mongoose.Types.ObjectId(eventId), isApproved: true } },
    {
      $group: {
        _id: '$event',
        averageRating: { $avg: '$rating' },
        totalReviews: { $sum: 1 }
      }
    }
  ]);

  if (stats.length > 0) {
    await mongoose.model('Event').findByIdAndUpdate(eventId, {
      averageRating: Math.round(stats[0].averageRating * 10) / 10,
      totalReviews: stats[0].totalReviews
    });
  } else {
    await mongoose.model('Event').findByIdAndUpdate(eventId, {
      averageRating: 0,
      totalReviews: 0
    });
  }
};

// Update event rating after save
feedbackSchema.post('save', function() {
  this.constructor.calculateAverageRating(this.event);
});

// Update event rating after remove
feedbackSchema.post('remove', function() {
  this.constructor.calculateAverageRating(this.event);
});

module.exports = mongoose.model('Feedback', feedbackSchema);