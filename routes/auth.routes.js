const express = require('express');
const router = express.Router();
const { register, login, adminLogin, logout, getMe, forgotPassword, resetPassword } = require('../controllers/auth.controller');
const { protect, optionalProtect } = require('../middleware/auth.middleware');
const { rateLimit } = require('../middleware/rateLimit.middleware');

const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 12 });

// Public routes
router.post('/register', authLimiter, register);
router.post('/login', authLimiter, login);
router.post('/admin-login', authLimiter, adminLogin);
router.post('/forgot-password', authLimiter, forgotPassword);
router.put('/reset-password/:token', authLimiter, resetPassword);

// Protected routes
router.get('/me', optionalProtect, getMe);
router.post('/logout', logout);

module.exports = router;
