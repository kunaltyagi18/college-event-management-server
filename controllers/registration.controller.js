const Registration = require('../models/Registration');
const Event = require('../models/Event');
const User = require('../models/User');

// @desc    Register for an event
// @route   POST /api/registrations
// @access  Private
exports.registerForEvent = async (req, res) => {
  try {
    const { eventId, firstName, lastName, email, phone, studentId, department, year, specialRequirements } = req.body;

    // Check if event exists
    const event = await Event.findById(eventId);
    if (!event) {
      return res.status(404).json({
        success: false,
        message: 'Event not found'
      });
    }

    // Check if event is full
    if (event.attendees >= event.maxAttendees) {
      return res.status(400).json({
        success: false,
        message: 'Event is full'
      });
    }

    // Check if user is already registered
    const existingRegistration = await Registration.findOne({
      event: eventId,
      user: req.user.id
    });

    if (existingRegistration) {
      return res.status(400).json({
        success: false,
        message: 'You are already registered for this event'
      });
    }

    // Create registration
    const registration = await Registration.create({
      event: eventId,
      user: req.user.id,
      firstName,
      lastName,
      email,
      phone,
      studentId,
      department,
      year,
      specialRequirements,
      paymentAmount: event.price,
      paymentStatus: event.price > 0 ? 'pending' : 'not_required'
    });

    // Update event attendees count and registered users
    event.attendees += 1;
    event.registeredUsers.push(req.user.id);
    await event.save();

    // Update user's registered events
    await User.findByIdAndUpdate(req.user.id, {
      $push: { eventsRegistered: eventId }
    });

    // Populate registration data
    await registration.populate('event', 'title date time location organizer price');

    res.status(201).json({
      success: true,
      message: 'Successfully registered for event',
      registration
    });
  } catch (error) {
    console.error('Register for event error:', error);
    
    // Handle duplicate registration error
    if (error.code === 11000) {
      return res.status(400).json({
        success: false,
        message: 'You are already registered for this event'
      });
    }

    res.status(500).json({
      success: false,
      message: 'Error registering for event'
    });
  }
};

// @desc    Get user's registrations
// @route   GET /api/registrations/my-registrations
// @access  Private
exports.getUserRegistrations = async (req, res) => {
  try {
    const { status } = req.query;

    const query = { user: req.user.id };
    if (status) {
      query.registrationStatus = status;
    }

    const registrations = await Registration.find(query)
      .populate('event', 'title date time location image category organizer price status')
      .sort({ registeredAt: -1 });

    res.status(200).json({
      success: true,
      count: registrations.length,
      registrations
    });
  } catch (error) {
    console.error('Get user registrations error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching registrations'
    });
  }
};

// @desc    Check if user is registered for an event
// @route   GET /api/registrations/check/:eventId
// @access  Private
exports.checkRegistration = async (req, res) => {
  try {
    const registration = await Registration.findOne({
      event: req.params.eventId,
      user: req.user.id
    });

    res.status(200).json({
      success: true,
      isRegistered: !!registration,
      registration
    });
  } catch (error) {
    console.error('Check registration error:', error);
    res.status(500).json({
      success: false,
      message: 'Error checking registration'
    });
  }
};

// @desc    Get event registrations (for organizers)
// @route   GET /api/registrations/event/:eventId
// @access  Private
exports.getEventRegistrations = async (req, res) => {
  try {
    const event = await Event.findById(req.params.eventId);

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
        message: 'Not authorized to view registrations'
      });
    }

    const registrations = await Registration.find({ event: req.params.eventId })
      .populate('user', 'firstName lastName email phone')
      .sort({ registeredAt: -1 });

    res.status(200).json({
      success: true,
      count: registrations.length,
      registrations
    });
  } catch (error) {
    console.error('Get event registrations error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching event registrations'
    });
  }
};

// @desc    Update registration
// @route   PUT /api/registrations/:id
// @access  Private
exports.updateRegistration = async (req, res) => {
  try {
    let registration = await Registration.findById(req.params.id);

    if (!registration) {
      return res.status(404).json({
        success: false,
        message: 'Registration not found'
      });
    }

    // Check if user owns the registration
    if (registration.user.toString() !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to update this registration'
      });
    }

    registration = await Registration.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    ).populate('event', 'title date time location');

    res.status(200).json({
      success: true,
      message: 'Registration updated successfully',
      registration
    });
  } catch (error) {
    console.error('Update registration error:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating registration'
    });
  }
};

// @desc    Cancel registration
// @route   DELETE /api/registrations/:id
// @access  Private
exports.cancelRegistration = async (req, res) => {
  try {
    const registration = await Registration.findById(req.params.id);

    if (!registration) {
      return res.status(404).json({
        success: false,
        message: 'Registration not found'
      });
    }

    // Check if user owns the registration
    if (registration.user.toString() !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to cancel this registration'
      });
    }

    // Update event attendees count
    await Event.findByIdAndUpdate(registration.event, {
      $inc: { attendees: -1 },
      $pull: { registeredUsers: req.user.id }
    });

    // Update user's registered events
    await User.findByIdAndUpdate(req.user.id, {
      $pull: { eventsRegistered: registration.event }
    });

    // Delete registration
    await registration.deleteOne();

    res.status(200).json({
      success: true,
      message: 'Registration cancelled successfully'
    });
  } catch (error) {
    console.error('Cancel registration error:', error);
    res.status(500).json({
      success: false,
      message: 'Error cancelling registration'
    });
  }
};