const AWS = require('aws-sdk');
const { v4: uuidv4 } = require('uuid');

// Configure AWS
AWS.config.update({
  region: process.env.AWS_REGION,
  accessKeyId: process.env.AWS_ACCESS_KEY_ID,
  secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
});

const s3 = new AWS.S3();
const bucketName =  process.env.S3_BUCKET_NAME;

// Generate a signed URL for uploading a file to S3
exports.getSignedUploadUrl = async (fileType, fileName, contentType) => {
  // Generate a unique file key
  const fileExtension = fileName.split('.').pop();
  const uniqueKey = `uploads/${uuidv4()}.${fileExtension}`;
  
  const params = {
    Bucket: bucketName,
    Key: uniqueKey,
    ContentType: contentType,
    Expires: 60 * 15, // URL expires in 15 minutes
  };
  
  try {
    const uploadUrl = await s3.getSignedUrlPromise('putObject', params);
    return {
      uploadUrl,
      fileKey: uniqueKey,
    };
  } catch (error) {
    throw new Error(`Error generating upload URL: ${error.message}`);
  }
};

// Generate a signed URL for downloading a file from S3
exports.getSignedDownloadUrl = async (fileKey, originalFileName) => {
  const params = {
    Bucket: bucketName,
    Key: fileKey,
    Expires: 60 * 15, // URL expires in 15 minutes
    ResponseContentDisposition: `attachment; filename="${encodeURIComponent(originalFileName)}"`,
  };
  
  try {
    const downloadUrl = await s3.getSignedUrlPromise('getObject', params);
    return downloadUrl;
  } catch (error) {
    throw new Error(`Error generating download URL: ${error.message}`);
  }
};

// Delete a file from S3
exports.deleteFile = async (fileKey) => {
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

// Copy a file within S3 (useful for virus scanning workflow)
exports.copyFile = async (sourceKey, destinationKey) => {
  const params = {
    Bucket: bucketName,
    CopySource: `${bucketName}/${sourceKey}`,
    Key: destinationKey,
  };
  
  try {
    await s3.copyObject(params).promise();
    return true;
  } catch (error) {
    throw new Error(`Error copying file: ${error.message}`);
  }
};