const express = require('express');
const orderController = require('../controllers/orderController');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

// Webhook route (before authentication middleware)
router.post('/webhook', 
  express.raw({ type: 'application/json' }), 
  orderController.handleStripeWebhook
);

// All other routes require authentication
router.use(authMiddleware.protect);

// Purchase success route WITH AUTHENTICATION
router.get('/success/:sessionId', 
  authMiddleware.protect,  // Ensure authentication middleware is applied
  orderController.getSuccessfulOrder
);

// Other existing routes...
router.post('/checkout', authMiddleware.isBuyer, orderController.createCheckoutSession);
router.get('/my-purchases', authMiddleware.isBuyer, orderController.getMyPurchases);
router.get('/:orderId/download', authMiddleware.isBuyer, orderController.getDownloadUrl);
router.get('/my-sales', authMiddleware.isSeller, orderController.getMySales);

module.exports = router;    