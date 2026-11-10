const User = require('../models/User');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const validator = require('validator');

const AUTH_COOKIE = 'campus_session';
const SHORT_TOKEN_TTL = '1d';
const REMEMBERED_TOKEN_TTL = '30d';

const getJwtSecret = () => {
  if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is not configured');
  return process.env.JWT_SECRET;
};

const cookieOptions = (rememberMe = false) => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: process.env.COOKIE_SAME_SITE || 'lax',
  maxAge: (rememberMe ? 30 : 1) * 24 * 60 * 60 * 1000,
  path: '/',
});

const generateToken = (user, rememberMe = false) => jwt.sign(
  { id: String(user._id), sessionVersion: user.sessionVersion || 0 },
  getJwtSecret(),
  { expiresIn: rememberMe ? REMEMBERED_TOKEN_TTL : SHORT_TOKEN_TTL },
);
const publicUser = (user) => ({ id: user._id, firstName: user.firstName, lastName: user.lastName, email: user.email, role: user.role, department: user.department, branch: user.branch, year: user.year });
const setSession = (res, user, rememberMe = false) => res.cookie(AUTH_COOKIE, generateToken(user, rememberMe), cookieOptions(rememberMe));

exports.register = async (req, res) => {
  try {
    const { firstName, lastName, email, password, branch, year, phone } = req.body;
    if (!firstName || !lastName || !email || !password || !validator.isEmail(String(email))) return res.status(400).json({ success: false, message: 'Please provide valid registration details' });
    if (String(password).length < 8) return res.status(400).json({ success: false, message: 'Password must be at least 8 characters' });
    const normalizedEmail = String(email).trim().toLowerCase();
    if (await User.exists({ email: normalizedEmail })) return res.status(400).json({ success: false, message: 'Unable to create an account with these details' });
    const user = await User.create({ firstName, lastName, email: normalizedEmail, password, branch, year, phone });
    setSession(res, user, Boolean(req.body.rememberMe));
    res.status(201).json({ success: true, message: 'User registered successfully', user: publicUser(user) });
  } catch (error) {
    console.error('Register error:', error);
    res.status(500).json({ success: false, message: 'Unable to create account' });
  }
};

const loginUser = async (req, res, adminOnly = false) => {
  try {
    const { email, password } = req.body;
    if (!email || !password || !validator.isEmail(String(email))) return res.status(400).json({ success: false, message: 'Invalid credentials' });
    const user = await User.findOne({ email: String(email).trim().toLowerCase() }).select('+password');
    if (!user || !(await user.comparePassword(password)) || (adminOnly && user.role !== 'admin')) {
      return res.status(401).json({ success: false, message: adminOnly ? 'Invalid admin credentials' : 'Invalid credentials' });
    }
    setSession(res, user, Boolean(req.body.rememberMe));
    res.status(200).json({ success: true, message: 'Login successful', user: publicUser(user) });
  } catch (error) {
    console.error(`${adminOnly ? 'Admin l' : 'L'}ogin error:`, error);
    res.status(500).json({ success: false, message: adminOnly ? 'Unable to log in as admin' : 'Unable to log in' });
  }
};

exports.login = (req, res) => loginUser(req, res);
exports.adminLogin = (req, res) => loginUser(req, res, true);

exports.getMe = async (req, res) => {
  try {
    if (!req.user) return res.status(200).json({ success: true, user: null });
    const user = await User.findById(req.user.id).populate('eventsRegistered', 'title date location').populate('favoriteEvents', 'title date location image');
    if (!user) return res.status(401).json({ success: false, message: 'Not authorized' });
    res.status(200).json({ success: true, user });
  } catch (error) {
    console.error('Get me error:', error);
    res.status(500).json({ success: false, message: 'Unable to fetch account' });
  }
};

exports.logout = async (req, res) => {
  res.clearCookie(AUTH_COOKIE, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: process.env.COOKIE_SAME_SITE || 'lax', path: '/' });
  res.status(200).json({ success: true, message: 'Logged out successfully' });
};

exports.forgotPassword = async (req, res) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    if (validator.isEmail(email)) {
      const user = await User.findOne({ email });
      if (user) {
        const resetToken = crypto.randomBytes(32).toString('hex');
        user.resetPasswordToken = crypto.createHash('sha256').update(resetToken).digest('hex');
        user.resetPasswordExpire = Date.now() + 10 * 60 * 1000;
        await user.save();
        // Send resetToken through a trusted email provider here. Never include it in this response.
      }
    }
    // Identical response prevents account enumeration.
    res.status(200).json({ success: true, message: 'If an account matches that email, reset instructions will be sent shortly.' });
  } catch (error) {
    console.error('Forgot password error:', error);
    res.status(200).json({ success: true, message: 'If an account matches that email, reset instructions will be sent shortly.' });
  }
};

exports.resetPassword = async (req, res) => {
  try {
    const password = String(req.body.password || '');
    if (password.length < 8) return res.status(400).json({ success: false, message: 'Password must be at least 8 characters' });
    const resetPasswordToken = crypto.createHash('sha256').update(String(req.params.token)).digest('hex');
    const user = await User.findOne({ resetPasswordToken, resetPasswordExpire: { $gt: Date.now() } });
    if (!user) return res.status(400).json({ success: false, message: 'Invalid or expired reset link' });
    user.password = password;
    user.sessionVersion = (user.sessionVersion || 0) + 1;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpire = undefined;
    await user.save();
    setSession(res, user, true);
    res.status(200).json({ success: true, message: 'Password reset successful', user: publicUser(user) });
  } catch (error) {
    console.error('Reset password error:', error);
    res.status(500).json({ success: false, message: 'Unable to reset password' });
  }
};
