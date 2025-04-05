const s3Service = require('../services/s3');

// Get signed URL for file upload (media or thumbnail)
exports.getSignedUploadUrl = async (req, res, next) => {
  try {
    const { fileName, fileType, contentType } = req.body;

    // Validate the file input
    if (!fileName || !contentType) {
      return res.status(400).json({
        success: false,
        message: 'fileName and contentType are required',
      });
    }

    // Validate allowed file types
    const allowedTypes = [
      'application/pdf', 
      'application/zip',
      'application/octet-stream',
      'image/jpeg', 
      'image/png',
      'image/svg+xml',
      'text/plain',
      'text/csv',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    ];

    if (!allowedTypes.includes(contentType)) {
      return res.status(400).json({
        success: false,
        message: 'File type not allowed',
      });
    }

    // Generate the signed URL for uploading
    const { uploadUrl, fileKey, location } = await s3Service.getSignedUploadUrl(fileType, fileName, contentType);

    res.status(200).json({
      success: true,
      uploadUrl,
      fileKey,
      location
    });
  } catch (error) {
    next(error);
  }
};

// Get signed URL for thumbnail upload (specifically for thumbnails)


// Get signed URL for thumbnail upload
exports.getSignedThumbnailUploadUrl = async (req, res, next) => {
  try {
    const { fileName, contentType } = req.body;

    // Validate input
    if (!fileName || !contentType) {
      return res.status(400).json({
        success: false,
        message: 'fileName and contentType are required',
      });
    }

    // Validate allowed content types for thumbnails
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowedTypes.includes(contentType)) {
      return res.status(400).json({
        success: false,
        message: 'Only image files allowed for thumbnails',
      });
    }

    // Generate the signed URL from the service
    const { uploadUrl, fileKey, location } = await s3Service.getSignedUploadUrl('thumbnail', fileName, contentType);

    res.status(200).json({
      success: true,
      uploadUrl,
      fileKey,
      location
    });
  } catch (error) {
    next(error);
  }
};


// Direct upload method (for files)
exports.uploadFile = async (req, res, next) => {
  try {
    if (!req.files || !req.files.file) {
      return res.status(400).json({
        success: false,
        message: 'No file uploaded',
      });
    }

    const { file } = req.files;
    const { folderType } = req.body;  // Define folderType for media or thumbnails
    
    const allowedTypes = [
      'application/pdf', 'application/zip', 'image/jpeg', 'image/png', 'text/plain'
    ];

    if (!allowedTypes.includes(file.mimetype)) {
      return res.status(400).json({
        success: false,
        message: 'File type not allowed',
      });
    }

    const result = await s3Service.uploadFile(file.data, file.name, file.mimetype, folderType || 'uploads');

    res.status(200).json({
      success: true,
      fileKey: result.fileKey,
      location: result.location
    });
  } catch (error) {
    next(error);
  }
};
