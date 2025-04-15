const jwt = require('jsonwebtoken');
const User = require('../models/user');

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
    if (!user || !user.active) {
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

// Middleware to restrict to certain roles
exports.restrictTo = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to perform this action',
      });
    }
    next();
  };
};

// Middleware to check if user is a seller
// In your middleware/auth.js file
exports.isSeller = (req, res, next) => {
  if (req.user.role !== 'seller' || req.user.status !== 'approved') {
    return res.status(403).json({
      success: false,
      message: req.user.role === 'seller' 
        ? `Your seller account is ${req.user.status}. Please wait for admin approval.` 
        : 'This action requires seller privileges',
    });
  }
  next();
};

// Middleware to check if user is a buyer
exports.isBuyer = (req, res, next) => {
  if (req.user.role !== 'buyer' && req.user.role !== 'seller' && req.user.role !== 'admin') {
    return res.status(403).json({
      success: false,
      message: 'This action requires buyer privileges',
    });
  }
  next();
};

// Middleware to check if user is an admin
exports.isAdmin = (req, res, next) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({
      success: false,
      message: 'This action requires admin privileges',
    });
  }
  next();
};



exports.isApprovedSeller = (req, res, next) => {
  if (req.user.role !== 'seller') {
    return res.status(403).json({
      success: false,
      message: 'This action requires seller privileges'
    });
  }
  
  if (req.user.status !== 'approved') {
    return res.status(403).json({
      success: false,
      message: `Your seller account is ${req.user.status}. ${
        req.user.status === 'pending' 
        ? 'Please wait for admin approval before accessing seller features.' 
        : 'Your application was rejected.'
      }`
    });
  }
  
  next();
};