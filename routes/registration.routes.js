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

// Protected routes
router.post('/', protect, registerForEvent);
router.get('/my-registrations', protect, getUserRegistrations);
router.get('/check/:eventId', protect, checkRegistration);
router.get('/event/:eventId', protect, getEventRegistrations);
router.put('/:id', protect, updateRegistration);
router.delete('/:id', protect, cancelRegistration);

module.exports = router;