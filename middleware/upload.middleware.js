// Backend/middleware/upload.middleware.js (Updated)
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Create uploads directory if it doesn't exist
const uploadDir = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Configure storage
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const ext = path.extname(file.originalname);
    const fieldname = file.fieldname;
    cb(null, `${fieldname}-${uniqueSuffix}${ext}`);
  }
});

// File filter
const fileFilter = (req, file, cb) => {
  // Accept images only
  const allowedExtensions = new Set(['.jpeg', '.jpg', '.png', '.gif', '.webp']);
  const allowedMimeTypes = new Set(['image/jpeg', 'image/png', 'image/gif', 'image/webp']);
  const extname = allowedExtensions.has(path.extname(file.originalname).toLowerCase());
  const mimetype = allowedMimeTypes.has(file.mimetype);

  if (mimetype && extname) {
    return cb(null, true);
  } else {
    cb(new Error('Only image files are allowed (jpeg, jpg, png, gif, webp)!'));
  }
};

// Upload configuration
const upload = multer({
  storage: storage,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB max file size
    files: 11 // Max 11 files (1 main + 10 gallery)
  },
  fileFilter: fileFilter
});

const getUploadedFiles = (req) => {
  if (req.file) return [req.file];
  return Object.values(req.files || {}).flat();
};

const removeUploadedFiles = (req) => {
  getUploadedFiles(req).forEach((file) => {
    if (file?.path) fs.unlink(file.path, () => {});
  });
};

const hasValidImageSignature = (fileBuffer, extension) => {
  if (extension === '.jpg' || extension === '.jpeg') return fileBuffer[0] === 0xff && fileBuffer[1] === 0xd8 && fileBuffer[2] === 0xff;
  if (extension === '.png') return fileBuffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  if (extension === '.gif') return fileBuffer.subarray(0, 3).toString() === 'GIF';
  if (extension === '.webp') return fileBuffer.subarray(0, 4).toString() === 'RIFF' && fileBuffer.subarray(8, 12).toString() === 'WEBP';
  return false;
};

const validateUploadedFiles = async (req, res, next) => {
  try {
    const files = getUploadedFiles(req);
    for (const file of files) {
      const extension = path.extname(file.originalname).toLowerCase();
      const header = await fs.promises.readFile(file.path, { encoding: null, flag: 'r' });
      if (!hasValidImageSignature(header, extension)) {
        removeUploadedFiles(req);
        return res.status(400).json({ success: false, message: 'Uploaded file content does not match its image type' });
      }
    }
    next();
  } catch (error) {
    removeUploadedFiles(req);
    next(error);
  }
};

// Error handling middleware
const handleMulterError = (err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    removeUploadedFiles(req);
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        success: false,
        message: 'File too large. Maximum size is 5MB.'
      });
    }
    if (err.code === 'LIMIT_FILE_COUNT') {
      return res.status(400).json({
        success: false,
        message: 'Too many files. Maximum is 11 files (1 main image + 10 gallery images).'
      });
    }
    return res.status(400).json({
      success: false,
      message: err.message
    });
  }
  if (err?.message === 'Only image files are allowed (jpeg, jpg, png, gif, webp)!') {
    removeUploadedFiles(req);
    return res.status(400).json({ success: false, message: err.message });
  }
  next(err);
};

module.exports = upload;
module.exports.handleMulterError = handleMulterError;
module.exports.validateUploadedFiles = validateUploadedFiles;
