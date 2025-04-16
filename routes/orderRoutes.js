const express = require('express');
const router = express.Router();
const orderController = require('../controllers/orderController');
const { protect } = require('../middleware/auth');

// Protected routes
router.use(protect);

// Get user's purchases
router.get('/my-purchases', orderController.getMyPurchases);

// Get user's sales
router.get('/my-sales', orderController.getMySales);

// Create checkout session for single product
router.post('/checkout', orderController.createCheckoutSession);

// Get download URL
router.get('/:orderId/download', orderController.getDownloadUrl);

// Success route for single product checkout
router.get('/success/:sessionId', orderController.getSuccessfulOrder);

module.exports = router;