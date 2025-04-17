const express = require('express');
const productController = require('../controllers/productController');
const { 
  getPendingSellers,
  approveSeller,
  rejectSeller,
  flagProduct,
  getDashboardMetrics,
  getAllUsers,
  getProductStatistics,
  getSalesReport,
  toggleProductStatus
} = require('../controllers/adminController');
const { protect, isAdmin } = require('../middleware/auth');

const router = express.Router();

// All routes are protected and only accessible to admins
router.use(protect, isAdmin);

// Seller Approval Routes
router.get('/pending-sellers', getPendingSellers);
router.put('/approve-seller/:sellerId', approveSeller);
router.put('/reject-seller/:sellerId', rejectSeller);

// Product Management Routes
// Get all products (including inactive ones for admin)
router.get('/products', async (req, res, next) => {
  // Override the active filter for admins to see all products
  req.query.includeInactive = true;
  return productController.getAllProducts(req, res, next);
});

// Get product by ID
router.get('/products/:id', productController.getProductById);

// Update product (admin can update any product)
router.put('/products/:id', productController.updateProduct);

// Delete product (admin can delete any product)
router.delete('/products/:id', productController.deleteProduct);

// Flag a product and notify admin
router.post('/flag-product', flagProduct);

// Toggle product status (active/inactive)
// Toggle product status (active/inactive)
router.patch('/products/:id/toggle-status', toggleProductStatus);

// Fix missing seller status
router.post('/fix-missing-seller-status', async (req, res) => {
  try {
    const User = require('../models/user');
    const result = await User.updateMany(
      { role: 'seller', status: { $exists: false } },
      { $set: { status: 'pending' } }
    );

    res.json({
      success: true,
      message: `${result.modifiedCount} seller accounts fixed.`,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to update sellers', error: err.message });
  }
});

// NEW ROUTES BELOW

// Dashboard metrics
router.get('/dashboard-metrics', getDashboardMetrics);

// User management
router.get('/users', getAllUsers);

// Reports routes
router.get('/reports/product-statistics', getProductStatistics);
router.get('/reports/sales', getSalesReport);

module.exports = router;