const Order = require('../models/order');
const Product = require('../models/product');
const stripeService = require('../services/stripe');
const s3Service = require('../services/s3');

// Create a checkout session for product purchase
exports.createCheckoutSession = async (req, res, next) => {
  try {
    const { productId } = req.body;
    
    // Get the product
    const product = await Product.findById(productId);
    if (!product || !product.active) {
      return res.status(404).json({
        success: false,
        message: 'Product not found or unavailable',
      });
    }
    
    // Prevent buying your own product
    if (product.seller.toString() === req.user._id.toString()) {
      return res.status(400).json({
        success: false,
        message: 'You cannot purchase your own product',
      });
    }
    
    // Check if already purchased
    const existingOrder = await Order.findOne({
      buyer: req.user._id,
      product: productId,
      status: 'paid',
    });
    
    if (existingOrder) {
      return res.status(400).json({
        success: false,
        message: 'You have already purchased this product',
        orderId: existingOrder._id,
      });
    }
    
    // Create the success and cancel URLs
// Create the success and cancel URLs
const origin = req.get('origin') || 'http://localhost:3000';
const successUrl = `${origin}/purchase/success?session_id={CHECKOUT_SESSION_ID}`;
const cancelUrl = `${origin}/products/${productId}`;
    
    // Create Stripe checkout session
    const session = await stripeService.createCheckoutSession(
      product, 
      req.user,
      successUrl,
      cancelUrl
    );
    
    // Create a pending order
    await Order.create({
      buyer: req.user._id,
      product: productId,
      seller: product.seller,
      amount: product.price,
      status: 'pending',
      paymentIntentId: session.payment_intent,
    });
    
    res.status(200).json({
      success: true,
      sessionId: session.id,
      url: session.url,
    });
  } catch (error) {
    next(error);
  }
};

// Handle webhook events from Stripe
// In orderController.js
exports.handleStripeWebhook = async (req, res, next) => {
  try {
    const signature = req.headers['stripe-signature'];
    let event;
    
    try {
      const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
      
      // Use body as the raw body for webhook verification
      event = stripe.webhooks.constructEvent(
        req.body, // Express.raw middleware keeps this as a Buffer
        signature,
        process.env.STRIPE_WEBHOOK_SECRET
      );
      console.log('Webhook event constructed:', event.type);
    } catch (err) {
      console.error('Webhook signature verification failed:', err.message);
      return res.status(400).send(`Webhook Error: ${err.message}`);
    }
    
    // Process the event based on its type
    if (event.type === 'checkout.session.completed') {
      const session = event.data.object;
      
      // Log session details for debugging
      console.log('Session metadata:', session.metadata);
      
      // Find and update the order using metadata
      if (session.metadata && session.metadata.productId && session.metadata.buyerId) {
        const updated = await Order.findOneAndUpdate(
          { 
            product: session.metadata.productId, 
            buyer: session.metadata.buyerId,
            status: 'pending'
          },
          { 
            status: 'paid',
            paymentMethod: session.payment_method_types[0],
            paymentIntentId: session.payment_intent || 'direct-payment',
            updatedAt: Date.now(),
          },
          { new: true }
        );
        console.log('Updated order by metadata:', updated ? updated._id : 'none found');
      }
    }
    
    res.status(200).json({ received: true });
  } catch (error) {
    console.error('Webhook processing error:', error);
    next(error);
  }
};

// Get buyer's purchased products
exports.getMyPurchases = async (req, res, next) => {
  try {
    const orders = await Order.find({ 
      buyer: req.user._id,
      status: 'paid',
    })
      .populate('product')
      .populate('seller', 'name')
      .sort({ createdAt: -1 });
    
    res.status(200).json({
      success: true,
      count: orders.length,
      orders,
    });
  } catch (error) {
    next(error);
  }
};

// Get seller's sold products
exports.getMySales = async (req, res, next) => {
  try {
    const orders = await Order.find({ 
      seller: req.user._id,
      status: 'paid',
    })
      .populate('product')
      .populate('buyer', 'name email')
      .sort({ createdAt: -1 });
    
    res.status(200).json({
      success: true,
      count: orders.length,
      orders,
    });
  } catch (error) {
    next(error);
  }
};

// Get signed URL for downloading purchased product
exports.getDownloadUrl = async (req, res, next) => {
  try {
    const { orderId } = req.params;
    
    // Find the order
    const order = await Order.findById(orderId)
      .populate('product');
    
    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found',
      });
    }
    
    // Check if the user is the buyer
    if (order.buyer.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to download this file',
      });
    }
    
    // Check if order is paid
    if (order.status !== 'paid') {
      return res.status(400).json({
        success: false,
        message: 'Order is not paid',
      });
    }
    
    // Generate signed download URL
    const downloadUrl = await s3Service.getSignedDownloadUrl(
      order.product.fileKey,
      `${order.product.title.replace(/[^a-zA-Z0-9]/g, '_')}.${order.product.fileType.split('/').pop()}`
    );
    
    // Update download count
    order.downloadCount += 1;
    order.lastDownloadAt = Date.now();
    await order.save();
    
    res.status(200).json({
      success: true,
      downloadUrl,
    });
  } catch (error) {
    next(error);
  }
};