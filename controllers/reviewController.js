const Review = require('../models/review');
const Product = require('../models/product');
const Order = require('../models/order');

// Update product's review statistics
const updateProductReviewStats = async (productId) => {
  try {
    const stats = await Review.aggregate([
      { $match: { product: mongoose.Types.ObjectId(productId) } },
      { $group: {
          _id: null,
          averageRating: { $avg: '$rating' },
          totalReviews: { $sum: 1 }
        }
      }
    ]);

    const reviewStats = stats.length > 0 
      ? { 
          averageRating: parseFloat(stats[0].averageRating.toFixed(1)), 
          totalReviews: stats[0].totalReviews 
        }
      : { averageRating: 0, totalReviews: 0 };

    await Product.findByIdAndUpdate(productId, { reviewStats });
  } catch (error) {
    console.error('Error updating product review stats:', error);
  }
};

// Get reviews for a product
exports.getProductReviews = async (req, res, next) => {
  try {
    const { productId } = req.params;
    
    const reviews = await Review.find({ product: productId })
      .populate('buyer', 'name profilePhoto')
      .sort({ createdAt: -1 });
      
    res.status(200).json({
      success: true,
      count: reviews.length,
      data: reviews
    });
  } catch (error) {
    next(error);
  }
};

// Create a review
exports.createReview = async (req, res, next) => {
  try {
    const { orderId, rating, comment } = req.body;
    const buyerId = req.user._id;
    
    if (!orderId || !rating || !comment) {
      return res.status(400).json({
        success: false,
        message: 'Please provide orderId, rating and comment'
      });
    }
    
    // Verify the order exists and belongs to the buyer
    const order = await Order.findOne({
      _id: orderId,
      buyer: buyerId,
      status: 'paid'
    });
    
    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found or not completed'
      });
    }
    
    // Get product and seller details
    const product = await Product.findById(order.product);
    
    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found'
      });
    }
    
    // Check if review already exists for this order
    const existingReview = await Review.findOne({ order: orderId });
    
    if (existingReview) {
      return res.status(400).json({
        success: false,
        message: 'You have already reviewed this purchase'
      });
    }
    
    // Create the review
    const review = new Review({
      product: order.product,
      buyer: buyerId,
      seller: order.seller,
      order: orderId,
      rating,
      comment
    });
    
    await review.save();
    
    // Update product review stats
    await updateProductReviewStats(order.product);
    
    // Populate the buyer info
    await review.populate('buyer', 'name profilePhoto');
    
    res.status(201).json({
      success: true,
      data: review
    });
  } catch (error) {
    next(error);
  }
};

// Update a review
exports.updateReview = async (req, res, next) => {
  try {
    const { reviewId } = req.params;
    const { rating, comment } = req.body;
    const buyerId = req.user._id;
    
    // Verify ownership
    const review = await Review.findOne({
      _id: reviewId,
      buyer: buyerId
    });
    
    if (!review) {
      return res.status(404).json({
        success: false,
        message: 'Review not found or not authorized'
      });
    }
    
    // Update review
    review.rating = rating || review.rating;
    review.comment = comment || review.comment;
    review.updatedAt = Date.now();
    
    await review.save();
    
    // Update product review stats
    await updateProductReviewStats(review.product);
    
    res.status(200).json({
      success: true,
      data: review
    });
  } catch (error) {
    next(error);
  }
};

// Delete a review
exports.deleteReview = async (req, res, next) => {
  try {
    const { reviewId } = req.params;
    const buyerId = req.user._id;
    
    // Find the review and verify ownership
    const review = await Review.findOne({
      _id: reviewId,
      buyer: buyerId
    });
    
    if (!review) {
      return res.status(404).json({
        success: false,
        message: 'Review not found or not authorized'
      });
    }
    
    const productId = review.product;
    
    // Delete the review
    await review.remove();
    
    // Update product review stats
    await updateProductReviewStats(productId);
    
    res.status(200).json({
      success: true,
      message: 'Review deleted successfully'
    });
  } catch (error) {
    next(error);
  }
};

// Get reviews by buyer (for buyer dashboard)
exports.getMyReviews = async (req, res, next) => {
  try {
    const buyerId = req.user._id;
    
    const reviews = await Review.find({ buyer: buyerId })
      .populate('product', 'title thumbnailUrl')
      .populate('seller', 'name')
      .sort({ createdAt: -1 });
      
    res.status(200).json({
      success: true,
      count: reviews.length,
      data: reviews
    });
  } catch (error) {
    next(error);
  }
};

// Get reviews for seller's products (for seller dashboard)
exports.getReviewsForMySales = async (req, res, next) => {
  try {
    const sellerId = req.user._id;
    
    const reviews = await Review.find({ seller: sellerId })
      .populate('product', 'title thumbnailUrl')
      .populate('buyer', 'name profilePhoto')
      .sort({ createdAt: -1 });
      
    res.status(200).json({
      success: true,
      count: reviews.length,
      data: reviews
    });
  } catch (error) {
    next(error);
  }
};

// Check if an order is eligible for review
exports.checkReviewEligibility = async (req, res, next) => {
  try {
    const { orderId } = req.params;
    const buyerId = req.user._id;
    
    // Check if order exists and is completed
    const order = await Order.findOne({
      _id: orderId,
      buyer: buyerId,
      status: 'paid'
    });
    
    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found or not eligible for review'
      });
    }
    
    // Check if already reviewed
    const existingReview = await Review.findOne({ order: orderId });
    
    res.status(200).json({
      success: true,
      canReview: !existingReview,
      existingReview: existingReview
    });
  } catch (error) {
    next(error);
  }
};