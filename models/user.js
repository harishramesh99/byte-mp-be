// models/user.js (add to existing model)
const mongoose = require('mongoose');
const bcrypt = require('bcrypt');

const userSchema = new mongoose.Schema({
  // Your existing fields
  name: {
    type: String,
    required: [true, 'Please provide your name']
  },
  email: {
    type: String,
    required: [true, 'Please provide your email'],
    unique: true,
    lowercase: true
  },
  password: {
    type: String,
    select: false
  },
  role: {
    type: String,
    enum: ['buyer', 'seller', 'admin'],
    default: 'buyer'
  },
  // Add Firebase UID field
  firebaseUid: {
    type: String,
    unique: true,
    sparse: true // Allows null values while maintaining uniqueness
  },
  profilePhoto: String,
  active: {
    type: Boolean,
    default: true
  },
  status: {
    type: String,
    enum: ['pending', 'approved', 'rejected'],
    default: 'pending' // New sellers are pending by default
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: Date
});

// Your existing password hashing middleware
userSchema.pre('save', async function(next) {
  // Only run this if password was modified
  if (!this.isModified('password') || !this.password) return next();

  // Hash the password
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

// Your existing password comparison method
userSchema.methods.comparePassword = async function(candidatePassword) {
  if (!this.password) return false;
  return await bcrypt.compare(candidatePassword, this.password);
};



module.exports = mongoose.model('User', userSchema);