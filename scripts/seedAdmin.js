// scripts/seedAdmin.js
require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/user');

const seedAdmin = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    mongoose.set('strictQuery', false); // to silence the deprecation warning

    const email = 'admin@example.com';

    // 1. Remove existing admin (if any)
    await User.deleteOne({ email });

    // 2. Create fresh admin (Mongoose pre-save will hash the password)
    const admin = await User.create({
      name: 'Super Admin',
      email,
      password: 'Admin@123', // plain password, will be hashed
      role: 'admin',
      status: 'approved'
    });

    console.log(`✅ Admin created: ${admin.email} / Admin@123`);
    process.exit(0);
  } catch (err) {
    console.error('❌ Error creating admin:', err);
    process.exit(1);
  }
};

seedAdmin();
