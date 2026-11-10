const express = require('express');
const router = express.Router();
const {
  registerForEvent,
  getUserRegistrations,
  getEventRegistrations,
  updateRegistration,
  cancelRegistration,
  checkRegistration
} = require('../controllers/registration.controller');
const { protect, authorize } = require('../middleware/auth.middleware');
const { rateLimit } = require('../middleware/rateLimit.middleware');

const registrationLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 30, message: 'Too many registration attempts. Please try again later.' });

// Protected routes
router.post('/', protect, registrationLimiter, registerForEvent);
router.get('/my-registrations', protect, getUserRegistrations);
router.get('/check/:eventId', protect, checkRegistration);
router.get('/event/:eventId', protect, getEventRegistrations);
router.put('/:id', protect, updateRegistration);
router.delete('/:id', protect, cancelRegistration);

module.exports = router;
