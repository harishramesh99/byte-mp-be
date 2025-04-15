const jwt = require('jsonwebtoken');
const User = require('../models/user');
const nodemailer = require('nodemailer');


// Configure email transporter - add this at the top of your file
const transporter = nodemailer.createTransport({
  host: process.env.EMAIL_HOST || 'smtp.gmail.com',
  port: process.env.EMAIL_PORT || 587,
  secure: process.env.EMAIL_SECURE === 'true',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASSWORD
  }
});


// Helper function to sign JWT token
const signToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN,
  });
};

// Helper function to create and send token
const createSendToken = (user, statusCode, res) => {
  const token = signToken(user._id);
  
  // Remove password from output
  user.password = undefined;
  
  res.status(statusCode).json({
    success: true,
    token,
    user,
  });
};

// Register a new user
exports.register = async (req, res, next) => {
  try {
    // IMPORTANT: Log all incoming data for debugging
    console.log('Received registration data:', req.body);

    const { name, email, password, role } = req.body;
    
    // Explicit validation checks
    if (!name) {
      return res.status(400).json({
        success: false,
        message: 'Name is required'
      });
    }

    if (!email) {
      return res.status(400).json({
        success: false,
        message: 'Email is required'
      });
    }

    if (!password) {
      return res.status(400).json({
        success: false,
        message: 'Password is required'
      });
    }

    // Check for minimum password length
    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 8 characters'
      });
    }
    
    // Check if user already exists
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: 'Email is already registered'
      });
    }
    
    // Create new user
    const user = await User.create({
      name,
      email,
      password,
      role: role || 'buyer',
      status: role === 'seller' ? 'pending' : undefined
    });
    
    
    // Send token
    createSendToken(user, 201, res);
  } catch (error) {
    // CRITICAL: Log the full error for debugging
    console.error('FULL REGISTRATION ERROR:', error);

    // Send detailed error response
    res.status(500).json({
      success: false,
      message: error.message || 'Registration failed',
      errorDetails: error
    });
  }
};

// Middleware to protect routes - verify JWT
exports.protect = async (req, res, next) => {
  try {
    // 1) Get token from header
    let token;
    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
      token = req.headers.authorization.split(' ')[1];
    }
    
    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required. Please log in.',
      });
    }
    
    // 2) Verify token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    // 3) Check if user still exists
    const user = await User.findById(decoded.id);
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'The user for this token no longer exists.',
      });
    }
    
    // 4) Set user in request
    req.user = user;
    next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({
        success: false,
        message: 'Invalid token. Please log in again.',
      });
    }
    
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        message: 'Your token has expired. Please log in again.',
      });
    }
    
    next(error);
  }
};


// Login user
// In your authController.js login function
exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Please provide email and password' });
    }

    const user = await User.findOne({ email }).select('+password');

    if (!user) {
      console.log('[LOGIN FAIL] No user found with email:', email);
      return res.status(401).json({ success: false, message: 'Incorrect email or password' });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      console.log('[LOGIN FAIL] Password mismatch for email:', email);
      return res.status(401).json({ success: false, message: 'Incorrect email or password' });
    }

    // ✅ Block seller login if not approved
    if (user.role === 'seller') {
      if (user.status === 'pending') {
        return res.status(403).json({
          success: false,
          message: 'Your seller application is still pending approval.',
        });
      }

      if (user.status === 'rejected') {
        // Automatically downgrade to buyer
        user.role = 'buyer';
        user.status = undefined;
        await user.save();
        console.log(`[ROLE CHANGED] ${user.email} converted from rejected seller to buyer`);
      }
    }

    console.log('[LOGIN SUCCESS]', user.email);
    createSendToken(user, 200, res);
  } catch (error) {
    next(error);
  }
};



// Get current user profile
exports.getMe = async (req, res, next) => {
  try {
    res.status(200).json({
      success: true,
      user: req.user,
    });
  } catch (error) {
    next(error);
  }
};

// Update user profile
exports.updateMe = async (req, res, next) => {
  try {
    const { name, email } = req.body;
    
    // Prevent password update here (should use dedicated route)
    if (req.body.password) {
      return res.status(400).json({
        success: false,
        message: 'This route is not for password updates. Please use /updatePassword',
      });
    }
    
    // Find and update user
    const updatedUser = await User.findByIdAndUpdate(
      req.user._id,
      { name, email, updatedAt: Date.now() },
      { new: true, runValidators: true }
    );
    
    res.status(200).json({
      success: true,
      user: updatedUser,
    });
  } catch (error) {
    next(error);
  }
};

// Update user password
exports.updatePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    
    // Check if passwords provided
    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Please provide current and new password',
      });
    }
    
    // Get user with password
    const user = await User.findById(req.user._id).select('+password');
    
    // Check current password
    if (!(await user.comparePassword(currentPassword))) {
      return res.status(401).json({
        success: false,
        message: 'Your current password is incorrect',
      });
    }
    
    // Update password
    user.password = newPassword;
    user.updatedAt = Date.now();
    await user.save();
    
    // Sign and send token
    createSendToken(user, 200, res);
  } catch (error) {
    next(error);
  }
};





exports.createSendToken = createSendToken;