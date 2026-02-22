const express = require('express');
const router = express.Router();
const {
  createEvent,
  getAllEvents,
  getEventById,
  updateEvent,
  deleteEvent,
  getFeaturedEvents,
  searchEvents
} = require('../controllers/event.controller');
const { protect, authorize } = require('../middleware/auth.middleware');
const upload = require('../middleware/upload.middleware');

// Public routes
router.get('/', getAllEvents);
router.get('/featured', getFeaturedEvents);
router.get('/search', searchEvents);
router.get('/:id', getEventById);

// Protected routes with DUAL image upload
// eventImage = for event page display
// galleryImage = for gallery page display
router.post('/', protect, upload.fields([
  { name: 'eventImage', maxCount: 1 },
  { name: 'galleryImage', maxCount: 1 }
]), createEvent);

router.put('/:id', protect, upload.fields([
  { name: 'eventImage', maxCount: 1 },
  { name: 'galleryImage', maxCount: 1 }
]), updateEvent);

router.delete('/:id', protect, deleteEvent);

module.exports = router;