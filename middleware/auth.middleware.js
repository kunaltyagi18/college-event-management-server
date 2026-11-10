const jwt = require('jsonwebtoken');
const User = require('../models/User');

const attachUser = async (req) => {
  const token = req.cookies?.campus_session;
  if (!token || !process.env.JWT_SECRET) return null;
  const decoded = jwt.verify(token, process.env.JWT_SECRET);
  const user = await User.findById(decoded.id).select('-password');
  if (!user || (decoded.sessionVersion !== undefined && decoded.sessionVersion !== user.sessionVersion)) return null;
  return user;
};

exports.protect = async (req, res, next) => {
  try {
    const user = await attachUser(req);
    if (!user) return res.status(401).json({ success: false, message: 'Not authorized to access this route' });
    req.user = user;
    next();
  } catch (error) {
    if (error.name !== 'TokenExpiredError' && error.name !== 'JsonWebTokenError') console.error('Auth middleware error:', error);
    res.status(401).json({ success: false, message: 'Not authorized to access this route' });
  }
};

exports.optionalProtect = async (req, res, next) => {
  try {
    req.user = await attachUser(req);
  } catch {
    req.user = null;
  }
  next();
};

exports.authorize = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) return res.status(403).json({ success: false, message: 'You do not have permission to access this route' });
  next();
};
