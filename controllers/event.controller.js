const Event = require('../models/Event');
const Registration = require('../models/Registration');
const Feedback = require('../models/Feedback');
const User = require('../models/User');
const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');

const uploadRoot = path.resolve(__dirname, '..', 'uploads');
const cleanupUploadedFiles = (files = {}) => {
  Object.values(files).flat().forEach((file) => {
    if (file?.path) fs.unlink(file.path, () => {});
  });
};

const getManagedUploadPath = (fileUrl) => {
  if (!fileUrl || typeof fileUrl !== 'string') return null;
  try {
    const pathname = new URL(fileUrl).pathname;
    if (!pathname.startsWith('/uploads/')) return null;
    const filePath = path.resolve(uploadRoot, path.basename(pathname));
    return filePath.startsWith(`${uploadRoot}${path.sep}`) ? filePath : null;
  } catch {
    return null;
  }
};

const removeManagedUpload = (fileUrl) => {
  const filePath = getManagedUploadPath(fileUrl);
  if (filePath) fs.unlink(filePath, () => {});
};

const EVENT_FIELDS = [
  'title', 'description', 'category', 'date', 'time', 'location', 'organizer',
  'maxAttendees', 'price', 'contactEmail', 'contactPhone'
];

const parseArray = (value) => {
  if (Array.isArray(value)) return value;
  if (typeof value !== 'string') return undefined;
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : undefined;
  } catch {
    return undefined;
  }
};

const pickEventFields = (body = {}) => {
  const data = {};
  EVENT_FIELDS.forEach((field) => {
    if (body[field] !== undefined) data[field] = body[field];
  });
  ['requirements', 'tags'].forEach((field) => {
    const parsed = parseArray(body[field]);
    if (parsed !== undefined) data[field] = parsed;
  });
  return data;
};

const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const getPagination = (page, limit) => ({
  page: Math.max(1, Number.parseInt(page, 10) || 1),
  limit: Math.min(50, Math.max(1, Number.parseInt(limit, 10) || 50)),
});

// @desc    Create a new event
// @route   POST /api/events
// @access  Private
exports.createEvent = async (req, res) => {
  try {
    const eventData = { ...pickEventFields(req.body), organizerId: req.user.id };

    // Handle BOTH images - eventImage and galleryImage
    if (req.files) {
      const protocol = req.protocol;
      const host = req.get('host');
      
      // Event page image (main display image)
      if (req.files.eventImage && req.files.eventImage[0]) {
        eventData.image = `${protocol}://${host}/uploads/${req.files.eventImage[0].filename}`;
      }
      
      // Gallery image (for gallery page)
      if (req.files.galleryImage && req.files.galleryImage[0]) {
        eventData.galleryImage = `${protocol}://${host}/uploads/${req.files.galleryImage[0].filename}`;
      }
    }

    const event = await Event.create(eventData);

    res.status(201).json({
      success: true,
      message: 'Event created successfully',
      event
    });
  } catch (error) {
    cleanupUploadedFiles(req.files);
    console.error('Create event error:', error);
    if (error.name === 'ValidationError') {
      return res.status(400).json({ success: false, message: 'Please provide valid event details' });
    }
    res.status(500).json({
      success: false,
      message: 'Unable to create event'
    });
  }
};

// @desc    Get all events
// @route   GET /api/events
// @access  Public
exports.getAllEvents = async (req, res) => {
  try {
    const { category, search, status } = req.query;
    const { page, limit } = getPagination(req.query.page, req.query.limit);

    const query = {};

    // Filter by category
    if (category && category !== 'All') {
      query.category = category;
    }

    // Filter by status
    if (status) {
      query.status = status;
    } else {
      query.status = { $ne: 'cancelled' };
    }

    // Search by title or description
    if (search) {
      const safeSearch = escapeRegex(String(search).trim().slice(0, 100));
      query.$or = [
        { title: { $regex: safeSearch, $options: 'i' } },
        { description: { $regex: safeSearch, $options: 'i' } },
        { location: { $regex: safeSearch, $options: 'i' } },
        { category: { $regex: safeSearch, $options: 'i' } },
        { organizer: { $regex: safeSearch, $options: 'i' } },
        { tags: { $regex: safeSearch, $options: 'i' } },
      ];
    }

    const events = await Event.find(query)
      .select('-registeredUsers')
      .populate('organizerId', 'firstName lastName profilePicture')
      .sort({ date: 1, createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const count = await Event.countDocuments(query);

    res.status(200).json({
      success: true,
      count,
      totalPages: Math.ceil(count / limit),
      currentPage: page,
      events
    });
  } catch (error) {
    console.error('Get events error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching events'
    });
  }
};

// @desc    Get events managed by the current admin/organizer
// @route   GET /api/events/manage
// @access  Private/Admin/Organizer
exports.getManagedEvents = async (req, res) => {
  try {
    const { page, limit } = getPagination(req.query.page, req.query.limit);
    const query = req.user.role === 'admin' ? {} : { organizerId: req.user.id };
    if (req.query.status) query.status = req.query.status;

    const events = await Event.find(query)
      .select('-registeredUsers')
      .populate('organizerId', 'firstName lastName email')
      .sort({ date: 1, createdAt: -1 })
      .limit(limit)
      .skip((page - 1) * limit);
    const count = await Event.countDocuments(query);

    res.status(200).json({
      success: true,
      count,
      totalPages: Math.ceil(count / limit),
      currentPage: page,
      events,
    });
  } catch (error) {
    console.error('Get managed events error:', error);
    res.status(500).json({ success: false, message: 'Error fetching managed events' });
  }
};

// @desc    Get single event by ID
// @route   GET /api/events/:id
// @access  Public
exports.getEventById = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid event id' });
    }
    const event = await Event.findById(req.params.id)
      .select('-registeredUsers')
      .populate('organizerId', 'firstName lastName profilePicture');

    if (!event) {
      return res.status(404).json({
        success: false,
        message: 'Event not found'
      });
    }

    res.status(200).json({
      success: true,
      event
    });
  } catch (error) {
    console.error('Get event error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching event'
    });
  }
};

// @desc    Update event
// @route   PUT /api/events/:id
// @access  Private
exports.updateEvent = async (req, res) => {
  try {
    let event = await Event.findById(req.params.id);

    if (!event) {
      cleanupUploadedFiles(req.files);
      return res.status(404).json({
        success: false,
        message: 'Event not found'
      });
    }

    // Only admins can manage any event; organizers can manage their own events.
    if (req.user.role !== 'admin' && (req.user.role !== 'organizer' || event.organizerId.toString() !== req.user.id)) {
      cleanupUploadedFiles(req.files);
      return res.status(403).json({
        success: false,
        message: 'Not authorized to update this event'
      });
    }

    const updateData = pickEventFields(req.body);
    const previousImage = event.image;
    const previousGalleryImage = event.galleryImage;

    // Handle image updates
    if (req.files) {
      const protocol = req.protocol;
      const host = req.get('host');
      
      if (req.files.eventImage && req.files.eventImage[0]) {
        updateData.image = `${protocol}://${host}/uploads/${req.files.eventImage[0].filename}`;
      }
      
      if (req.files.galleryImage && req.files.galleryImage[0]) {
        updateData.galleryImage = `${protocol}://${host}/uploads/${req.files.galleryImage[0].filename}`;
      }
    }

    event = await Event.findByIdAndUpdate(
      req.params.id,
      updateData,
      { new: true, runValidators: true }
    );

    res.status(200).json({
      success: true,
      message: 'Event updated successfully',
      event
    });

    if (updateData.image && updateData.image !== previousImage) removeManagedUpload(previousImage);
    if (updateData.galleryImage && updateData.galleryImage !== previousGalleryImage) removeManagedUpload(previousGalleryImage);
  } catch (error) {
    cleanupUploadedFiles(req.files);
    console.error('Update event error:', error);
    if (error.name === 'ValidationError') {
      return res.status(400).json({ success: false, message: 'Please provide valid event details' });
    }
    res.status(500).json({
      success: false,
      message: 'Unable to update event'
    });
  }
};

// @desc    Delete event
// @route   DELETE /api/events/:id
// @access  Private
exports.deleteEvent = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid event id' });
    }
    const event = await Event.findById(req.params.id);

    if (!event) {
      return res.status(404).json({
        success: false,
        message: 'Event not found'
      });
    }

    // Only admins can manage any event; organizers can manage their own events.
    if (req.user.role !== 'admin' && (req.user.role !== 'organizer' || event.organizerId.toString() !== req.user.id)) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to delete this event'
      });
    }

    // Delete all registrations for this event
    await Registration.deleteMany({ event: req.params.id });
    await Feedback.deleteMany({ event: req.params.id });
    await User.updateMany({}, {
      $pull: {
        eventsRegistered: req.params.id,
        eventsAttended: req.params.id,
        favoriteEvents: req.params.id,
      },
    });

    await event.deleteOne();
    removeManagedUpload(event.image);
    removeManagedUpload(event.galleryImage);

    res.status(200).json({
      success: true,
      message: 'Event deleted successfully'
    });
  } catch (error) {
    console.error('Delete event error:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting event'
    });
  }
};

// @desc    Get featured events
// @route   GET /api/events/featured
// @access  Public
exports.getFeaturedEvents = async (req, res) => {
  try {
    const events = await Event.find({ 
      featured: true, 
      status: { $ne: 'cancelled' } 
    })
      .select('-registeredUsers')
      .populate('organizerId', 'firstName lastName profilePicture')
      .sort({ date: 1 })
      .limit(6);

    res.status(200).json({
      success: true,
      count: events.length,
      events
    });
  } catch (error) {
    console.error('Get featured events error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching featured events'
    });
  }
};

// @desc    Search events
// @route   GET /api/events/search
// @access  Public
exports.searchEvents = async (req, res) => {
  try {
    const q = String(req.query.q || '').trim().slice(0, 100);

    if (!q) {
      return res.status(400).json({
        success: false,
        message: 'Search query is required'
      });
    }

    const safeQuery = escapeRegex(q);
    const { page, limit } = getPagination(req.query.page, req.query.limit);
    const events = await Event.find({
      $or: [
        { title: { $regex: safeQuery, $options: 'i' } },
        { description: { $regex: safeQuery, $options: 'i' } },
        { category: { $regex: safeQuery, $options: 'i' } },
        { location: { $regex: safeQuery, $options: 'i' } },
        { organizer: { $regex: safeQuery, $options: 'i' } },
        { tags: { $regex: safeQuery, $options: 'i' } }
      ],
      status: { $ne: 'cancelled' }
    })
      .select('-registeredUsers')
      .populate('organizerId', 'firstName lastName profilePicture')
      .sort({ date: 1 })
      .limit(limit)
      .skip((page - 1) * limit);
    const count = await Event.countDocuments({
      $or: [
        { title: { $regex: safeQuery, $options: 'i' } },
        { description: { $regex: safeQuery, $options: 'i' } },
        { category: { $regex: safeQuery, $options: 'i' } },
        { location: { $regex: safeQuery, $options: 'i' } },
        { organizer: { $regex: safeQuery, $options: 'i' } },
        { tags: { $regex: safeQuery, $options: 'i' } },
      ],
      status: { $ne: 'cancelled' },
    });

    res.status(200).json({
      success: true,
      count,
      totalPages: Math.ceil(count / limit),
      currentPage: page,
      events
    });
  } catch (error) {
    console.error('Search events error:', error);
    res.status(500).json({
      success: false,
      message: 'Error searching events'
    });
  }
};
