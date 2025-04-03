const admin = require('../config/firebase');
const User = require('../models/user');
const { createSendToken } = require('./authController');
const jwt = require('jsonwebtoken'); // Add this import

/**
 * Verify Firebase ID token and authenticate user
 */
exports.authenticateWithFirebase = async (req, res) => {
  try {
    const { idToken } = req.body;
    
    if (!idToken) {
      return res.status(400).json({
        success: false,
        message: 'Firebase ID token is required'
      });
    }
    
    // Verify Firebase token
    const decodedToken = await admin.auth().verifyIdToken(idToken);
    
    // Find or create user
    let user = await User.findOne({ 
      $or: [
        { email: decodedToken.email },
        { firebaseUid: decodedToken.uid }
      ]
    });
    
    if (!user) {
      user = new User({
        name: decodedToken.name || decodedToken.email.split('@')[0],
        email: decodedToken.email,
        firebaseUid: decodedToken.uid,
        role: 'buyer', // Default role
        profilePhoto: decodedToken.picture
      });
      await user.save();
    }
    
    // Update user if needed
    if (!user.firebaseUid) {
      user.firebaseUid = decodedToken.uid;
      user.profilePhoto = decodedToken.picture || user.profilePhoto;
      await user.save();
    }
    
    // Generate JWT
    const token = jwt.sign(
      { 
        id: user._id, 
        email: user.email,
        role: user.role
      }, 
      process.env.JWT_SECRET,
      { expiresIn: '1d' }
    );
    
    res.json({
      token,
      user: {
        id: user._id,
        email: user.email,
        name: user.name,
        role: user.role,
        profilePhoto: user.profilePhoto
      }
    });
  } catch (error) {
    console.error('Firebase auth error:', error);
    
    // More detailed error handling
    if (error.code === 'auth/invalid-credential') {
      return res.status(401).json({ 
        success: false,
        message: 'Invalid Firebase credentials' 
      });
    }
    
    if (error.code === 'auth/id-token-expired') {
      return res.status(401).json({ 
        success: false,
        message: 'Firebase token has expired' 
      });
    }
    
    res.status(401).json({ 
      success: false,
      message: 'Authentication failed' 
    });
  }
};

/**
 * Get the current user from a Firebase ID token
 * This is a utility endpoint that can be used by the frontend
 */
exports.getUserFromToken = async (req, res) => {
  try {
    const { idToken } = req.body;
    
    if (!idToken) {
      return res.status(400).json({
        success: false,
        message: 'Firebase ID token is required'
      });
    }
    
    // Verify the Firebase token
    const decodedToken = await admin.auth().verifyIdToken(idToken);
    
    res.status(200).json({
      success: true,
      user: {
        uid: decodedToken.uid,
        email: decodedToken.email,
        name: decodedToken.name,
        picture: decodedToken.picture
      }
    });
  } catch (error) {
    console.error('Error getting user from token:', error);
    
    // More detailed error handling
    if (error.code === 'auth/id-token-expired') {
      return res.status(401).json({
        success: false,
        message: 'Token has expired'
      });
    }
    
    if (error.code === 'auth/invalid-credential') {
      return res.status(401).json({
        success: false,
        message: 'Invalid token credentials'
      });
    }
    
    res.status(401).json({
      success: false,
      message: 'Invalid or expired token'
    });
  }
};