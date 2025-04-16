// Update your cartRoutes.js file to include the success route

const express = require('express');
const router = express.Router();
const cartController = require('../controllers/cartController');
const orderController = require('../controllers/orderController'); // Import orderController
const { protect } = require('../middleware/auth');

// All routes are protected - require authentication
router.use(protect);

// Get user's cart
router.get('/', cartController.getCart);

// Add product to cart
router.post('/', cartController.addToCart);

// Remove product from cart
router.delete('/:productId', cartController.removeFromCart);

// Clear cart
router.delete('/', cartController.clearCart);

// Checkout route
router.post('/checkout', cartController.createCartCheckoutSession);

// Add this new route for cart checkout success
// Add this new route for cart checkout success
router.get('/success/:sessionId', orderController.getCartSuccessfulOrder);

module.exports = router;