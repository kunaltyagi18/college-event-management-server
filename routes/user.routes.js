const express = require('express');
const router = express.Router();
const {
  getUserProfile,
  updateUserProfile,
  deleteUser,
  addFavoriteEvent,
  removeFavoriteEvent,
  getFavoriteEvents
} = require('../controllers/user.controller');
const { protect } = require('../middleware/auth.middleware');
const upload = require('../middleware/upload.middleware');
const { handleMulterError, validateUploadedFiles } = upload;

// All routes are protected
router.get('/profile', protect, getUserProfile);
router.put('/profile', protect, upload.single('profilePicture'), handleMulterError, validateUploadedFiles, updateUserProfile);
router.delete('/profile', protect, deleteUser);

// Favorite events
router.get('/favorites', protect, getFavoriteEvents);
router.post('/favorites/:eventId', protect, addFavoriteEvent);
router.delete('/favorites/:eventId', protect, removeFavoriteEvent);

module.exports = router;
