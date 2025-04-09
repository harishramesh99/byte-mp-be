const express = require('express');
const router = express.Router();
const reviewController = require('../controllers/reviewController');
const { protect } = require('../controllers/authController');

// Public route - get reviews for a product
router.get('/product/:productId', reviewController.getProductReviews);

// Protected routes - require authentication
router.use(protect);

// Get reviews by the logged-in buyer
router.get('/my-reviews', reviewController.getMyReviews);

// Get reviews for seller's products
router.get('/my-sales-reviews', reviewController.getReviewsForMySales);

// Check if order is eligible for review
router.get('/check-eligibility/:orderId', reviewController.checkReviewEligibility);

// Create a review
router.post('/', reviewController.createReview);

// Update a review
router.put('/:reviewId', reviewController.updateReview);

// Delete a review
router.delete('/:reviewId', reviewController.deleteReview);

module.exports = router;