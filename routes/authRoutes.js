// routes/authRoutes.js (add to existing routes)
const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const firebaseAuthController = require('../controllers/firebaseAuthController');

// Your existing routes
router.post('/register', authController.register);
router.post('/login', authController.login);
router.get('/me', authController.protect, authController.getMe);
router.patch('/updateMe', authController.protect, authController.updateMe);
router.patch('/updatePassword', authController.protect, authController.updatePassword);

// Firebase Auth routes
router.post('/firebase/login', firebaseAuthController.authenticateWithFirebase);
router.post('/firebase/verify', firebaseAuthController.getUserFromToken);

module.exports = router;