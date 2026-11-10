const Contact = require('../models/Contact');
const { getPagination, isValidObjectId } = require('../utils/validation');

// @desc    Submit contact form
// @route   POST /api/contact
// @access  Public
exports.submitContact = async (req, res) => {
  try {
    const { name, email, phone, subject, message } = req.body;

    // Enhanced validation
    const errors = {};

    if (!name || name.trim().length < 2) {
      errors.name = 'Name must be at least 2 characters';
    }

    if (!email || !/^\S+@\S+\.\S+$/.test(email)) {
      errors.email = 'Please provide a valid email address';
    }

    if (phone && !/^[\d\s\-\+\(\)]+$/.test(phone)) {
      errors.phone = 'Please provide a valid phone number';
    }

    if (!message || message.trim().length < 10) {
      errors.message = 'Message must be at least 10 characters';
    }

    if (message && message.length > 1000) {
      errors.message = 'Message cannot exceed 1000 characters';
    }

    if (Object.keys(errors).length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors
      });
    }

    // Create contact submission
    const contact = await Contact.create({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      phone: phone?.trim(),
      subject: subject?.trim(),
      message: message.trim(),
      userId: req.user?.id, // Optional: if user is logged in
      ipAddress: req.ip || req.connection.remoteAddress
    });

    res.status(201).json({
      success: true,
      message: 'Thank you for contacting us! We will get back to you soon.',
      data: {
        id: contact._id,
        submittedAt: contact.createdAt
      }
    });
  } catch (error) {
    console.error('Contact submission error:', error);
    if (error.name === 'ValidationError') {
      return res.status(400).json({ success: false, message: 'Please provide valid contact details' });
    }
    res.status(500).json({
      success: false,
      message: 'Failed to submit contact form. Please try again later.'
    });
  }
};

// @desc    Get all contact submissions (Admin)
// @route   GET /api/contact
// @access  Private/Admin
exports.getAllContacts = async (req, res) => {
  try {
    const { status } = req.query;
    const { page, limit } = getPagination(req.query.page, req.query.limit, 50);

    const query = {};
    if (status) query.status = status;

    const contacts = await Contact.find(query)
      .populate('userId', 'firstName lastName email')
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const count = await Contact.countDocuments(query);

    res.status(200).json({
      success: true,
      count,
      totalPages: Math.ceil(count / limit),
      currentPage: page,
      contacts
    });
  } catch (error) {
    console.error('Get contacts error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching contacts'
    });
  }
};

// @desc    Get single contact
// @route   GET /api/contact/:id
// @access  Private/Admin
exports.getContactById = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid contact id' });
    }
    const contact = await Contact.findById(req.params.id)
      .populate('userId', 'firstName lastName email phone');

    if (!contact) {
      return res.status(404).json({
        success: false,
        message: 'Contact not found'
      });
    }

    res.status(200).json({
      success: true,
      contact
    });
  } catch (error) {
    console.error('Get contact error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching contact'
    });
  }
};

// @desc    Update contact status (Admin)
// @route   PUT /api/contact/:id
// @access  Private/Admin
exports.updateContactStatus = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid contact id' });
    }
    const { status, replyMessage } = req.body;
    const allowedStatuses = ['pending', 'read', 'replied', 'archived'];
    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid contact status' });
    }
    if (replyMessage !== undefined && String(replyMessage).length > 2000) {
      return res.status(400).json({ success: false, message: 'Reply message cannot exceed 2000 characters' });
    }

    const contact = await Contact.findByIdAndUpdate(
      req.params.id,
      {
        status,
        replyMessage,
        repliedAt: status === 'replied' ? Date.now() : undefined
      },
      { new: true, runValidators: true }
    );

    if (!contact) {
      return res.status(404).json({
        success: false,
        message: 'Contact not found'
      });
    }

    res.status(200).json({
      success: true,
      message: 'Contact updated successfully',
      contact
    });
  } catch (error) {
    console.error('Update contact error:', error);
    if (error.name === 'ValidationError') {
      return res.status(400).json({ success: false, message: 'Please provide valid contact details' });
    }
    res.status(500).json({
      success: false,
      message: 'Error updating contact'
    });
  }
};

// @desc    Delete contact
// @route   DELETE /api/contact/:id
// @access  Private/Admin
exports.deleteContact = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid contact id' });
    }
    const contact = await Contact.findById(req.params.id);

    if (!contact) {
      return res.status(404).json({
        success: false,
        message: 'Contact not found'
      });
    }

    await contact.deleteOne();

    res.status(200).json({
      success: true,
      message: 'Contact deleted successfully'
    });
  } catch (error) {
    console.error('Delete contact error:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting contact'
    });
  }
};
