const AWS = require('aws-sdk');
const { v4: uuidv4 } = require('uuid');

// Configure AWS
AWS.config.update({
  region: process.env.AWS_REGION,
  accessKeyId: process.env.AWS_ACCESS_KEY_ID,
  secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
});

const s3 = new AWS.S3();
const productBucketName = process.env.S3_BUCKET_NAME || "marketplace-storage-byte";
const thumbnailBucketName = process.env.S3_BUCKET_TN || "thumbnails-byte";

// File type constants
const FOLDERS = {
  UPLOADS: 'uploads',
  THUMBNAILS: 'thumbnails',
  PROFILES: 'profiles'
};

// Generate a signed URL for uploading a file to S3
exports.getSignedUploadUrl = async (fileType, fileName, contentType) => {
  // Determine which bucket to use
  const bucketName = fileType === 'thumbnail' ? thumbnailBucketName : productBucketName;
  
  // Determine the appropriate folder based on fileType
  let folder = FOLDERS.UPLOADS;
  if (fileType === 'thumbnail') folder = FOLDERS.THUMBNAILS;
  if (fileType === 'profile') folder = FOLDERS.PROFILES;
  
  // Generate a unique file key
  const fileExtension = fileName.split('.').pop();
  const uniqueKey = `${folder}/${uuidv4()}.${fileExtension}`;
  
  const params = {
    Bucket: bucketName,
    Key: uniqueKey,
    ContentType: contentType,
    Expires: 60 * 15, // URL expires in 15 minutes
  };
  
  try {
    const uploadUrl = await s3.getSignedUrlPromise('putObject', params);
    
    // Also return a public URL for the file
    const location = `https://${bucketName}.s3.${AWS.config.region}.amazonaws.com/${uniqueKey}`;
    
    return {
      uploadUrl,
      fileKey: uniqueKey,
      location,
      bucket: bucketName
    };
  } catch (error) {
    throw new Error(`Error generating upload URL: ${error.message}`);
  }
};

// Generate a signed URL for downloading a file from S3
exports.getSignedDownloadUrl = async (fileKey, originalFileName, fileType = 'product') => {
  // Determine which bucket to use based on fileType
  const bucketName = fileType === 'thumbnail' ? thumbnailBucketName : productBucketName;
  
  // Determine cache control based on file type
  let cacheControl = 'private, max-age=3600'; // Default: 1 hour
  
  if (fileKey.startsWith(FOLDERS.THUMBNAILS) || fileType === 'thumbnail') {
    cacheControl = 'public, max-age=259200'; // 3 days
  } else if (fileKey.startsWith(FOLDERS.PROFILES)) {
    cacheControl = 'public, max-age=604800'; // 7 days
  }
  
  const params = {
    Bucket: bucketName,
    Key: fileKey,
    Expires: 60 * 15, // URL expires in 15 minutes
    ResponseContentDisposition: `attachment; filename="${encodeURIComponent(originalFileName)}"`,
    ResponseCacheControl: cacheControl
  };
  
  try {
    const downloadUrl = await s3.getSignedUrlPromise('getObject', params);
    return downloadUrl;
  } catch (error) {
    throw new Error(`Error generating download URL: ${error.message}`);
  }
};

// Upload file directly to S3
exports.uploadFile = async (fileBuffer, fileName, contentType, fileType = 'product') => {
  // Determine which bucket to use
  const bucketName = fileType === 'thumbnail' ? thumbnailBucketName : productBucketName;
  
  // Determine the appropriate folder based on fileType
  let folder = FOLDERS.UPLOADS;
  if (fileType === 'thumbnail') folder = FOLDERS.THUMBNAILS;
  if (fileType === 'profile') folder = FOLDERS.PROFILES;
  
  // Generate a unique file key
  const fileExtension = fileName.split('.').pop();
  const uniqueKey = `${folder}/${uuidv4()}.${fileExtension}`;
  
  // Set cache control based on file type
  let cacheControl = 'private, max-age=3600'; // Default: 1 hour
  if (fileType === 'thumbnail' || folder === FOLDERS.THUMBNAILS) {
    cacheControl = 'public, max-age=259200'; // 3 days
  } else if (fileType === 'profile' || folder === FOLDERS.PROFILES) {
    cacheControl = 'public, max-age=604800'; // 7 days
  }
  
  const params = {
    Bucket: bucketName,
    Key: uniqueKey,
    Body: fileBuffer,
    ContentType: contentType,
    CacheControl: cacheControl
  };
  
  try {
    await s3.putObject(params).promise();
    
    return {
      success: true,
      fileKey: uniqueKey,
      location: `https://${bucketName}.s3.${AWS.config.region}.amazonaws.com/${uniqueKey}`,
      bucket: bucketName
    };
  } catch (error) {
    throw new Error(`Error uploading file: ${error.message}`);
  }
};

// Upload thumbnail
exports.uploadThumbnail = async (fileBuffer, fileName, contentType) => {
  return await exports.uploadFile(fileBuffer, fileName, contentType, 'thumbnail');
};

// Upload profile picture
exports.uploadProfilePicture = async (fileBuffer, fileName, contentType) => {
  return await exports.uploadFile(fileBuffer, fileName, contentType, 'profile');
};

// Delete a file from S3
exports.deleteFile = async (fileKey, fileType = 'product') => {
  // Determine which bucket to use
  const bucketName = fileType === 'thumbnail' ? thumbnailBucketName : productBucketName;
  
  const params = {
    Bucket: bucketName,
    Key: fileKey,
  };
  
  try {
    await s3.deleteObject(params).promise();
    return true;
  } catch (error) {
    throw new Error(`Error deleting file: ${error.message}`);
  }
};

// Copy a file within S3
exports.copyFile = async (sourceKey, destinationKey, sourceType = 'product', destinationType = 'product') => {
  const sourceBucket = sourceType === 'thumbnail' ? thumbnailBucketName : productBucketName;
  const destBucket = destinationType === 'thumbnail' ? thumbnailBucketName : productBucketName;
  
  const params = {
    Bucket: destBucket,
    CopySource: `${sourceBucket}/${sourceKey}`,
    Key: destinationKey,
  };
  
  try {
    await s3.copyObject(params).promise();
    return true;
  } catch (error) {
    throw new Error(`Error copying file: ${error.message}`);
  }
};

// Get a public URL for a file
exports.getPublicUrl = (fileKey, fileType = 'product') => {
  const bucketName = fileType === 'thumbnail' ? thumbnailBucketName : productBucketName;
  return `https://${bucketName}.s3.${AWS.config.region}.amazonaws.com/${fileKey}`;
};