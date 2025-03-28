const express = require('express');
const orderController = require('../controllers/orderController');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

// Webhook route (needs to be before authentication middleware)
router.post('/webhook', express.raw({ type: 'application/json' }), orderController.handleStripeWebhook);

// All other routes require authentication
router.use(authMiddleware.protect);

// Buyer routes
router.post('/checkout', authMiddleware.isBuyer, orderController.createCheckoutSession);
router.get('/my-purchases', authMiddleware.isBuyer, orderController.getMyPurchases);
router.get('/:orderId/download', authMiddleware.isBuyer, orderController.getDownloadUrl);

// Seller routes
router.get('/my-sales', authMiddleware.isSeller, orderController.getMySales);

module.exports = router;