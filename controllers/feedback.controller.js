const Feedback = require('../models/Feedback');
const Event = require('../models/Event');
const Registration = require('../models/Registration');
const { getPagination, isValidObjectId } = require('../utils/validation');

// @desc    Submit feedback for an event
// @route   POST /api/feedback
// @access  Private
exports.submitFeedback = async (req, res) => {
  try {
    const { eventId, rating, comment } = req.body;

    // Check if event exists
    const event = await Event.findById(eventId);
    if (!event) {
      return res.status(404).json({
        success: false,
        message: 'Event not found'
      });
    }

    // Check if user attended the event
    const registration = await Registration.findOne({
      event: eventId,
      user: req.user.id,
      registrationStatus: 'attended'
    });

    if (!registration) {
      return res.status(403).json({
        success: false,
        message: 'You can only submit feedback for events you have attended'
      });
    }

    // Check if user already submitted feedback
    const existingFeedback = await Feedback.findOne({
      event: eventId,
      user: req.user.id
    });

    if (existingFeedback) {
      return res.status(400).json({
        success: false,
        message: 'You have already submitted feedback for this event'
      });
    }

    // Create feedback
    const feedback = await Feedback.create({
      event: eventId,
      user: req.user.id,
      rating,
      comment
    });

    await feedback.populate('user', 'firstName lastName profilePicture');

    res.status(201).json({
      success: true,
      message: 'Feedback submitted successfully',
      feedback
    });
  } catch (error) {
    console.error('Submit feedback error:', error);
    if (error.name === 'ValidationError' || error.code === 11000) {
      return res.status(400).json({ success: false, message: 'Please provide valid feedback details' });
    }
    res.status(500).json({
      success: false,
      message: 'Unable to submit feedback'
    });
  }
};

// @desc    Get all feedback for an event
// @route   GET /api/feedback/event/:eventId
// @access  Public
exports.getEventFeedback = async (req, res) => {
  try {
    const { eventId } = req.params;
    if (!isValidObjectId(eventId)) {
      return res.status(400).json({ success: false, message: 'Invalid event id' });
    }
    const { page, limit } = getPagination(req.query.page, req.query.limit, 50);

    const feedback = await Feedback.find({ 
      event: eventId,
      isApproved: true 
    })
      .populate('user', 'firstName lastName profilePicture')
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const count = await Feedback.countDocuments({ 
      event: eventId,
      isApproved: true 
    });

    res.status(200).json({
      success: true,
      count,
      totalPages: Math.ceil(count / limit),
      currentPage: page,
      feedback
    });
  } catch (error) {
    console.error('Get event feedback error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching feedback'
    });
  }
};

// @desc    Get user's feedback
// @route   GET /api/feedback/my-feedback
// @access  Private
exports.getUserFeedback = async (req, res) => {
  try {
    const feedback = await Feedback.find({ user: req.user.id })
      .populate('event', 'title date location image')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: feedback.length,
      feedback
    });
  } catch (error) {
    console.error('Get user feedback error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching feedback'
    });
  }
};

// @desc    Update feedback
// @route   PUT /api/feedback/:id
// @access  Private
exports.updateFeedback = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid feedback id' });
    }
    let feedback = await Feedback.findById(req.params.id);

    if (!feedback) {
      return res.status(404).json({
        success: false,
        message: 'Feedback not found'
      });
    }

    // Check if user owns the feedback
    if (feedback.user.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to update this feedback'
      });
    }

    const { rating, comment } = req.body;

    feedback = await Feedback.findByIdAndUpdate(
      req.params.id,
      { rating, comment, isApproved: false }, // Reset approval on edit
      { new: true, runValidators: true }
    ).populate('user', 'firstName lastName profilePicture');
    await Feedback.calculateAverageRating(feedback.event);

    res.status(200).json({
      success: true,
      message: 'Feedback updated successfully',
      feedback
    });
  } catch (error) {
    console.error('Update feedback error:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating feedback'
    });
  }
};

// @desc    Delete feedback
// @route   DELETE /api/feedback/:id
// @access  Private
exports.deleteFeedback = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid feedback id' });
    }
    const feedback = await Feedback.findById(req.params.id);

    if (!feedback) {
      return res.status(404).json({
        success: false,
        message: 'Feedback not found'
      });
    }

    // Check if user owns the feedback or is admin
    if (feedback.user.toString() !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to delete this feedback'
      });
    }

    await feedback.deleteOne();
    await Feedback.calculateAverageRating(feedback.event);

    res.status(200).json({
      success: true,
      message: 'Feedback deleted successfully'
    });
  } catch (error) {
    console.error('Delete feedback error:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting feedback'
    });
  }
};

// @desc    Approve feedback (Admin only)
// @route   PUT /api/feedback/:id/approve
// @access  Private/Admin
exports.approveFeedback = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid feedback id' });
    }

    const existingFeedback = await Feedback.findById(req.params.id).select('event');
    if (!existingFeedback) {
      return res.status(404).json({ success: false, message: 'Feedback not found' });
    }

    if (req.user.role !== 'admin') {
      const event = await Event.findById(existingFeedback.event).select('organizerId');
      if (!event || event.organizerId.toString() !== req.user.id) {
        return res.status(403).json({ success: false, message: 'Not authorized to approve this feedback' });
      }
    }

    const feedback = await Feedback.findByIdAndUpdate(
      req.params.id,
      { isApproved: true },
      { new: true }
    ).populate('user', 'firstName lastName profilePicture');

    if (!feedback) {
      return res.status(404).json({
        success: false,
        message: 'Feedback not found'
      });
    }

    await Feedback.calculateAverageRating(feedback.event);

    res.status(200).json({
      success: true,
      message: 'Feedback approved successfully',
      feedback
    });
  } catch (error) {
    console.error('Approve feedback error:', error);
    res.status(500).json({
      success: false,
      message: 'Error approving feedback'
    });
  }
};
