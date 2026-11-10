const User = require('../models/User');
const Event = require('../models/Event');
const Registration = require('../models/Registration');
const Feedback = require('../models/Feedback');
const fs = require('fs');
const path = require('path');

const removeManagedProfileImage = (fileUrl) => {
  if (!fileUrl || typeof fileUrl !== 'string') return;
  try {
    const pathname = new URL(fileUrl).pathname;
    if (!pathname.startsWith('/uploads/')) return;
    const uploadRoot = path.resolve(__dirname, '..', 'uploads');
    const filePath = path.resolve(uploadRoot, path.basename(pathname));
    if (filePath.startsWith(`${uploadRoot}${path.sep}`)) fs.unlink(filePath, () => {});
  } catch {
    // Ignore external/default profile image URLs.
  }
};

// @desc    Get user profile
// @route   GET /api/users/profile
// @access  Private
exports.getUserProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user.id)
      .populate('eventsRegistered', 'title date location image category')
      .populate('eventsAttended', 'title date location image category')
      .populate('favoriteEvents', 'title date location image category');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    res.status(200).json({
      success: true,
      user
    });
  } catch (error) {
    console.error('Get user profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching user profile'
    });
  }
};

// @desc    Update user profile
// @route   PUT /api/users/profile
// @access  Private
exports.updateUserProfile = async (req, res) => {
  try {
    const currentUser = await User.findById(req.user.id).select('profilePicture');
    const updateData = {
      firstName: req.body.firstName,
      lastName: req.body.lastName,
      phone: req.body.phone,
      studentId: req.body.studentId,
      department: req.body.department,
      branch: req.body.branch,
      year: req.body.year
    };

    // Handle profile picture upload - FIXED: Return full URL
    if (req.file) {
      const protocol = req.protocol;
      const host = req.get('host');
      updateData.profilePicture = `${protocol}://${host}/uploads/${req.file.filename}`;
    }

    const user = await User.findByIdAndUpdate(
      req.user.id,
      updateData,
      { new: true, runValidators: true }
    );

    res.status(200).json({
      success: true,
      message: 'Profile updated successfully',
      user
    });

    if (req.file && currentUser?.profilePicture) {
      removeManagedProfileImage(currentUser.profilePicture);
    }
  } catch (error) {
    if (req.file?.path) fs.unlink(req.file.path, () => {});
    console.error('Update user profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating profile'
    });
  }
};

// @desc    Delete user account
// @route   DELETE /api/users/profile
// @access  Private
exports.deleteUser = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('role profilePicture');
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });

    if (['admin', 'organizer'].includes(user.role) && await Event.exists({ organizerId: user._id })) {
      return res.status(400).json({ success: false, message: 'Move or delete your managed events before deleting this account' });
    }

    await Event.updateMany({ registeredUsers: user._id, attendees: { $gt: 0 } }, {
      $inc: { attendees: -1 },
      $pull: { registeredUsers: user._id },
    });
    await Registration.deleteMany({ user: user._id });
    await Feedback.deleteMany({ user: user._id });
    await Event.updateMany({}, { $pull: { registeredUsers: user._id } });
    removeManagedProfileImage(user.profilePicture);
    await User.findByIdAndDelete(user._id);

    res.status(200).json({
      success: true,
      message: 'User account deleted successfully'
    });
  } catch (error) {
    console.error('Delete user error:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting user account'
    });
  }
};

// @desc    Add event to favorites
// @route   POST /api/users/favorites/:eventId
// @access  Private
exports.addFavoriteEvent = async (req, res) => {
  try {
    const { eventId } = req.params;

    const event = await Event.findById(eventId);
    if (!event) {
      return res.status(404).json({
        success: false,
        message: 'Event not found'
      });
    }

    const user = await User.findById(req.user.id);

    // Check if already in favorites
    if (user.favoriteEvents.some((favoriteId) => favoriteId.toString() === eventId)) {
      return res.status(400).json({
        success: false,
        message: 'Event already in favorites'
      });
    }

    user.favoriteEvents.push(eventId);
    await user.save();

    res.status(200).json({
      success: true,
      message: 'Event added to favorites',
      favoriteEvents: user.favoriteEvents
    });
  } catch (error) {
    console.error('Add favorite event error:', error);
    res.status(500).json({
      success: false,
      message: 'Error adding event to favorites'
    });
  }
};

// @desc    Remove event from favorites
// @route   DELETE /api/users/favorites/:eventId
// @access  Private
exports.removeFavoriteEvent = async (req, res) => {
  try {
    const { eventId } = req.params;

    const user = await User.findByIdAndUpdate(
      req.user.id,
      { $pull: { favoriteEvents: eventId } },
      { new: true }
    );

    res.status(200).json({
      success: true,
      message: 'Event removed from favorites',
      favoriteEvents: user.favoriteEvents
    });
  } catch (error) {
    console.error('Remove favorite event error:', error);
    res.status(500).json({
      success: false,
      message: 'Error removing event from favorites'
    });
  }
};

// @desc    Get favorite events
// @route   GET /api/users/favorites
// @access  Private
exports.getFavoriteEvents = async (req, res) => {
  try {
    const user = await User.findById(req.user.id)
      .populate('favoriteEvents', 'title date time location image category organizer price');

    res.status(200).json({
      success: true,
      count: user.favoriteEvents.length,
      favoriteEvents: user.favoriteEvents
    });
  } catch (error) {
    console.error('Get favorite events error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching favorite events'
    });
  }
};
