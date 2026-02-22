const express = require('express');
const router = express.Router();
const {
  submitContact,
  getAllContacts,
  updateContactStatus
} = require('../controllers/contact.controller');
const { protect, authorize } = require('../middleware/auth.middleware');

// Public route
router.post('/', submitContact);

// Protected routes (Admin only)
router.get('/', protect, authorize('admin'), getAllContacts);
router.put('/:id', protect, authorize('admin'), updateContactStatus);

module.exports = router;