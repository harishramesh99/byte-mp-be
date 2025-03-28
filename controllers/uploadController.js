const s3Service = require('../services/s3');


// Get signed URL for product file upload
exports.getSignedUploadUrl = async (req, res, next) => {
  try {
    const { fileName, fileType, contentType } = req.body;
    
    // Validate input
    if (!fileName || !contentType) {
      return res.status(400).json({
        success: false,
        message: 'fileName and contentType are required',
      });
    }
    
    // Validate file types (optional - add your own restrictions)
    const allowedTypes = [
      'application/pdf', 
      'application/zip',
      'application/x-zip-compressed',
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
    
    // Get signed URL
    const { uploadUrl, fileKey } = await s3Service.getSignedUploadUrl(fileType, fileName, contentType);
    
    res.status(200).json({
      success: true,
      uploadUrl,
      fileKey,
    });
  } catch (error) {
    next(error);
  }
};

// Get signed URL for product thumbnail upload
exports.getSignedThumbnailUploadUrl = async (req, res, next) => {
  try {
    const { fileName } = req.body;
    
    // Validate input
    if (!fileName) {
      return res.status(400).json({
        success: false,
        message: 'fileName is required',
      });
    }
    
    // Only allow image files for thumbnails
    const contentType = req.body.contentType || 'image/jpeg';
    const allowedTypes = ['image/jpeg', 'image/png', 'image/svg+xml', 'image/webp'];
    
    if (!allowedTypes.includes(contentType)) {
      return res.status(400).json({
        success: false,
        message: 'Only image files allowed for thumbnails',
      });
    }
    
    // Get signed URL specifically for thumbnails
    const fileType = 'thumbnail';
    const { uploadUrl, fileKey } = await s3Service.getSignedUploadUrl(fileType, fileName, contentType);
    
    res.status(200).json({
      success: true,
      uploadUrl,
      fileKey: fileKey,
    });
  } catch (error) {
    next(error);
  }
};



// Upload thumbnail to S3 from a base64 encoded string
exports.uploadThumbnailFromBase64 = async (base64Image, fileKey) => {
  // Extract the actual base64 data from the string (remove data:image/jpeg;base64, prefix if present)
  const base64Data = base64Image.replace(/^data:image\/\w+;base64,/, '');
  const buffer = Buffer.from(base64Data, 'base64');

  // Determine content type from the base64 prefix or default to jpeg
  let contentType = 'image/jpeg';
  if (base64Image.startsWith('data:')) {
    contentType = base64Image.split(';')[0].split(':')[1];
  }

  // If no fileKey is provided, generate a unique one
  if (!fileKey) {
    fileKey = `thumbnails/${uuidv4()}.${contentType.split('/')[1]}`;
  }

  const params = {
    Bucket: bucketName,
    Key: fileKey,
    Body: buffer,
    ContentType: contentType,
    ContentEncoding: 'base64',
  };

  try {
    await s3.putObject(params).promise();
    return {
      success: true,
      fileKey,
      location: `https://${bucketName}.s3.${AWS.config.region}.amazonaws.com/${fileKey}`
    };
  } catch (error) {
    throw new Error(`Error uploading thumbnail: ${error.message}`);
  }
};

// Upload thumbnail directly to S3 from a file buffer
exports.uploadThumbnailFromBuffer = async (fileBuffer, fileName, contentType) => {
  // Generate a unique file key for thumbnails
  const fileExtension = fileName.split('.').pop();
  const fileKey = `thumbnails/${uuidv4()}.${fileExtension}`;

  const params = {
    Bucket: bucketName,
    Key: fileKey,
    Body: fileBuffer,
    ContentType: contentType || 'image/jpeg',
  };

  try {
    await s3.putObject(params).promise();
    return {
      success: true,
      fileKey,
      location: `https://${bucketName}.s3.${AWS.config.region}.amazonaws.com/${fileKey}`
    };
  } catch (error) {
    throw new Error(`Error uploading thumbnail: ${error.message}`);
  }
};

// Resize and optimize thumbnail before uploading to S3
// Note: This requires the 'sharp' package to be installed
// npm install sharp
exports.uploadAndResizeThumbnail = async (fileBuffer, fileName, options = {}) => {
  // Import sharp only when needed to prevent unnecessary dependencies
  const sharp = require('sharp');
  
  // Default options for thumbnail processing
  const defaultOptions = {
    width: 300,
    height: 300,
    fit: 'contain',
    background: { r: 255, g: 255, b: 255, alpha: 0 },
    format: 'webp',
    quality: 80
  };
  
  const processingOptions = { ...defaultOptions, ...options };
  
  try {
    // Process the image with sharp
    const processedBuffer = await sharp(fileBuffer)
      .resize(processingOptions.width, processingOptions.height, {
        fit: processingOptions.fit,
        background: processingOptions.background
      })
      .toFormat(processingOptions.format, { quality: processingOptions.quality })
      .toBuffer();
    
    // Generate a unique file key for thumbnails
    const fileKey = `thumbnails/${uuidv4()}.${processingOptions.format}`;
    
    const params = {
      Bucket: bucketName,
      Key: fileKey,
      Body: processedBuffer,
      ContentType: `image/${processingOptions.format}`,
    };
    
    await s3.putObject(params).promise();
    return {
      success: true,
      fileKey,
      location: `https://${bucketName}.s3.${AWS.config.region}.amazonaws.com/${fileKey}`
    };
  } catch (error) {
    throw new Error(`Error processing and uploading thumbnail: ${error.message}`);
  }
};