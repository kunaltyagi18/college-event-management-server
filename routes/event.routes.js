const express = require('express');
const router = express.Router();
const {
  createEvent,
  getAllEvents,
  getEventById,
  getManagedEvents,
  updateEvent,
  deleteEvent,
  getFeaturedEvents,
  searchEvents
} = require('../controllers/event.controller');
const { protect, authorize } = require('../middleware/auth.middleware');
const upload = require('../middleware/upload.middleware');
const { handleMulterError, validateUploadedFiles } = upload;

// Public routes
router.get('/', getAllEvents);
router.get('/featured', getFeaturedEvents);
router.get('/search', searchEvents);
router.get('/manage', protect, authorize('admin', 'organizer'), getManagedEvents);
router.get('/:id', getEventById);

// Protected routes with DUAL image upload
// eventImage = for event page display
// galleryImage = for gallery page display
router.post('/', protect, authorize('admin', 'organizer'), upload.fields([
  { name: 'eventImage', maxCount: 1 },
  { name: 'galleryImage', maxCount: 1 }
]), handleMulterError, validateUploadedFiles, createEvent);

router.put('/:id', protect, authorize('admin', 'organizer'), upload.fields([
  { name: 'eventImage', maxCount: 1 },
  { name: 'galleryImage', maxCount: 1 }
]), handleMulterError, validateUploadedFiles, updateEvent);

router.delete('/:id', protect, authorize('admin', 'organizer'), deleteEvent);

module.exports = router;
