const express = require('express');
const router = express.Router();
const {
  submitFeedback,
  getEventFeedback,
  getUserFeedback,
  updateFeedback,
  deleteFeedback,
  approveFeedback
} = require('../controllers/feedback.controller');
const { protect, authorize } = require('../middleware/auth.middleware');
const { rateLimit } = require('../middleware/rateLimit.middleware');

const feedbackLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 20, message: 'Too many feedback requests. Please try again later.' });

// Public routes
router.get('/event/:eventId', getEventFeedback);

// Protected routes
router.post('/', protect, feedbackLimiter, submitFeedback);
router.get('/my-feedback', protect, getUserFeedback);
router.put('/:id', protect, updateFeedback);
router.delete('/:id', protect, deleteFeedback);

// Admin routes
router.put('/:id/approve', protect, authorize('admin', 'organizer'), approveFeedback);

module.exports = router;
