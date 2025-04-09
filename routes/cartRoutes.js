const express = require('express');
const router = express.Router();
const cartController = require('../controllers/cartController');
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

module.exports = router;