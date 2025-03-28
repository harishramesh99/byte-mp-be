const express = require('express');
const productController = require('../controllers/productController');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

// Public routes
router.get('/', productController.getAllProducts);
router.get('/:id', productController.getProductById);

// Protected routes
router.use(authMiddleware.protect); // All routes below require authentication

// Seller only routes
router.post('/', authMiddleware.isSeller, productController.createProduct);
router.put('/:id', authMiddleware.isSeller, productController.updateProduct);
router.delete('/:id', authMiddleware.isSeller, productController.deleteProduct);
router.get('/seller/my-products', authMiddleware.isSeller, productController.getMyProducts);

module.exports = router;