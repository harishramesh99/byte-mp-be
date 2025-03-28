const express = require('express');
const uploadController = require('../controllers/uploadController');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

// All routes require authentication
router.use(authMiddleware.protect);

// Seller only routes
router.post('/signed-url', authMiddleware.isSeller, uploadController.getSignedUploadUrl);
router.post('/thumbnail-url', authMiddleware.isSeller, uploadController.getSignedThumbnailUploadUrl);

module.exports = router;