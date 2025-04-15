const express = require('express');
const productController = require('../controllers/productController');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

// Public routes
router.get('/', productController.getAllProducts);
router.get('/:id', productController.getProductById);

// Protected routes - all routes below require authentication
router.use(authMiddleware.protect);

// Routes that require seller approval
router.post('/', authMiddleware.isApprovedSeller, productController.createProduct);
router.get('/seller/my-products', authMiddleware.isApprovedSeller, productController.getMyProducts);
router.put('/:id', authMiddleware.isApprovedSeller, productController.updateProduct);
router.delete('/:id', authMiddleware.isApprovedSeller, productController.deleteProduct);

module.exports = router;