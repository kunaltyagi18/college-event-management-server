const Event = require('../models/Event');
const Registration = require('../models/Registration');

// @desc    Create a new event
// @route   POST /api/events
// @access  Private
exports.createEvent = async (req, res) => {
  try {
    const eventData = {
      ...req.body,
      organizerId: req.user.id
    };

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

    // Parse arrays if they come as strings
    if (typeof req.body.requirements === 'string') {
      try {
        eventData.requirements = JSON.parse(req.body.requirements);
      } catch (e) {
        eventData.requirements = [];
      }
    }
    
    if (typeof req.body.tags === 'string') {
      try {
        eventData.tags = JSON.parse(req.body.tags);
      } catch (e) {
        eventData.tags = [];
      }
    }

    const event = await Event.create(eventData);

    res.status(201).json({
      success: true,
      message: 'Event created successfully',
      event
    });
  } catch (error) {
    console.error('Create event error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Error creating event'
    });
  }
};

// @desc    Get all events
// @route   GET /api/events
// @access  Public
exports.getAllEvents = async (req, res) => {
  try {
    const { category, search, page = 1, limit = 10, status } = req.query;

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
      query.$or = [
        { title: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } }
      ];
    }

    const events = await Event.find(query)
      .populate('organizerId', 'firstName lastName email profilePicture')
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

// @desc    Get single event by ID
// @route   GET /api/events/:id
// @access  Public
exports.getEventById = async (req, res) => {
  try {
    const event = await Event.findById(req.params.id)
      .populate('organizerId', 'firstName lastName email profilePicture')
      .populate('registeredUsers', 'firstName lastName email');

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
      return res.status(404).json({
        success: false,
        message: 'Event not found'
      });
    }

    // Check if user is the organizer
    if (event.organizerId.toString() !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to update this event'
      });
    }

    const updateData = { ...req.body };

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

    // Parse arrays if they come as strings
    if (typeof req.body.requirements === 'string') {
      try {
        updateData.requirements = JSON.parse(req.body.requirements);
      } catch (e) {
        updateData.requirements = event.requirements;
      }
    }
    
    if (typeof req.body.tags === 'string') {
      try {
        updateData.tags = JSON.parse(req.body.tags);
      } catch (e) {
        updateData.tags = event.tags;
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
  } catch (error) {
    console.error('Update event error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Error updating event'
    });
  }
};

// @desc    Delete event
// @route   DELETE /api/events/:id
// @access  Private
exports.deleteEvent = async (req, res) => {
  try {
    const event = await Event.findById(req.params.id);

    if (!event) {
      return res.status(404).json({
        success: false,
        message: 'Event not found'
      });
    }

    // Check if user is the organizer or admin
    if (event.organizerId.toString() !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to delete this event'
      });
    }

    // Delete all registrations for this event
    await Registration.deleteMany({ event: req.params.id });

    await event.deleteOne();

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
      .populate('organizerId', 'firstName lastName email')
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
    const { q } = req.query;

    if (!q) {
      return res.status(400).json({
        success: false,
        message: 'Search query is required'
      });
    }

    const events = await Event.find({
      $or: [
        { title: { $regex: q, $options: 'i' } },
        { description: { $regex: q, $options: 'i' } },
        { category: { $regex: q, $options: 'i' } },
        { location: { $regex: q, $options: 'i' } }
      ],
      status: { $ne: 'cancelled' }
    })
      .populate('organizerId', 'firstName lastName email')
      .sort({ date: 1 });

    res.status(200).json({
      success: true,
      count: events.length,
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