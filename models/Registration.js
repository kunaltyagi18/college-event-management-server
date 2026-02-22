const mongoose = require('mongoose');

const registrationSchema = new mongoose.Schema({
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
  firstName: {
    type: String,
    required: [true, 'First name is required'],
    trim: true
  },
  lastName: {
    type: String,
    required: [true, 'Last name is required'],
    trim: true
  },
  email: {
    type: String,
    required: [true, 'Email is required'],
    lowercase: true,
    trim: true
  },
  phone: {
    type: String,
    required: [true, 'Phone number is required'],
    trim: true
  },
  studentId: {
    type: String,
    required: [true, 'Student ID is required'],
    trim: true
  },
  department: {
    type: String,
    required: [true, 'Department is required'],
    trim: true
  },
  year: {
    type: String,
    required: [true, 'Academic year is required'],
    enum: ['Freshman', 'Sophomore', 'Junior', 'Senior', 'Graduate', 'PhD']
  },
  specialRequirements: {
    type: String,
    trim: true
  },
  registrationStatus: {
    type: String,
    enum: ['pending', 'confirmed', 'cancelled', 'attended'],
    default: 'confirmed'
  },
  // Payment related fields
  paymentRequired: {
    type: Boolean,
    default: false
  },
  paymentStatus: {
    type: String,
    enum: ['pending', 'completed', 'failed', 'refunded', 'not_required'],
    default: 'not_required'
  },
  paymentAmount: {
    type: Number,
    default: 0,
    min: 0
  },
  paymentMethod: {
    type: String,
    enum: ['stripe', 'razorpay', 'paypal', 'cash', 'bank_transfer', 'none'],
    default: 'none'
  },
  // Payment gateway integration (future ready)
  paymentIntentId: {
    type: String // Stripe payment intent ID
  },
  razorpayOrderId: {
    type: String // Razorpay order ID
  },
  transactionId: {
    type: String // Generic transaction ID
  },
  paymentDate: {
    type: Date
  },
  paymentDetails: {
    type: mongoose.Schema.Types.Mixed // Store additional payment metadata
  },
  registeredAt: {
    type: Date,
    default: Date.now
  },
  attendedAt: {
    type: Date
  },
  qrCode: {
    type: String
  },
  checkInTime: {
    type: Date
  }
}, {
  timestamps: true
});

// Compound index to prevent duplicate registrations
registrationSchema.index({ event: 1, user: 1 }, { unique: true });
registrationSchema.index({ paymentStatus: 1 });
registrationSchema.index({ registrationStatus: 1 });

// Pre-save middleware to set payment requirements
registrationSchema.pre('save', async function(next) {
  if (this.isNew) {
    const Event = mongoose.model('Event');
    const event = await Event.findById(this.event);
    
    if (event) {
      this.paymentRequired = event.price > 0;
      this.paymentAmount = event.price;
      
      if (event.price === 0) {
        this.paymentStatus = 'not_required';
        this.paymentMethod = 'none';
      } else {
        this.paymentStatus = 'pending';
      }
    }
  }
  next();
});

module.exports = mongoose.model('Registration', registrationSchema);