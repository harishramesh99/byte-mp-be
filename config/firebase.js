const AWS = require('aws-sdk');
const admin = require('firebase-admin');

// Initialize the AWS SDK S3 client
const s3 = new AWS.S3();

const serviceAccountUrl = 'https://secret-firebase.s3.us-east-1.amazonaws.com/serviceAccount.json';

try {
  // Fetch the service account JSON file from S3
  const params = {
    Bucket: 'secret-firebase', // your S3 bucket name
    Key: 'serviceAccount.json' // the file name
  };

  s3.getObject(params, (err, data) => {
    if (err) {
      console.error("Error fetching service account from S3:", err);
      throw err;
    }

    // Parse the JSON data
    const serviceAccount = JSON.parse(data.Body.toString('utf-8'));

    // Initialize Firebase Admin SDK
    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount)
    });

    console.log('✅ Firebase Admin SDK initialized');
  });
} catch (err) {
  console.error('🔥 Firebase initialization error:', err);
  throw err;
}

module.exports = admin;
