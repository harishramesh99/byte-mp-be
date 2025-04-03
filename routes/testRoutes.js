const express = require('express');
const router = express.Router();
const { admin } = require('../config/firebase');

// Test route to verify Firebase configuration
router.get('/firebase-status', async (req, res) => {
  try {
    // Try to list users (limit to 1) to verify connection
    await admin.auth().listUsers(1);
    
    res.status(200).json({
      success: true,
      message: 'Firebase Admin SDK is correctly configured',
      projectId: process.env.FIREBASE_PROJECT_ID
    });
  } catch (error) {
    console.error('Firebase configuration error:', error);
    res.status(500).json({
      success: false,
      message: 'Firebase Admin SDK configuration error',
      error: error.message
    });
  }
});

module.exports = router;