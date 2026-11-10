const express = require('express');
const router = express.Router();
const {
  submitContact,
  getAllContacts,
  getContactById,
  deleteContact,
  updateContactStatus
} = require('../controllers/contact.controller');
const { protect, authorize } = require('../middleware/auth.middleware');
const { rateLimit } = require('../middleware/rateLimit.middleware');

const contactLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 5, message: 'Too many contact requests. Please try again later.' });

// Public route
router.post('/', contactLimiter, submitContact);

// Protected routes (Admin only)
router.get('/', protect, authorize('admin'), getAllContacts);
router.get('/:id', protect, authorize('admin'), getContactById);
router.put('/:id', protect, authorize('admin'), updateContactStatus);
router.delete('/:id', protect, authorize('admin'), deleteContact);

module.exports = router;
