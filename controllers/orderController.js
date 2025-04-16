const Order = require('../models/order');
const Product = require('../models/product');
const stripeService = require('../services/stripe');
const s3Service = require('../services/s3');

// Create a checkout session for product purchase
exports.createCheckoutSession = async (req, res, next) => {
  try {
    const { productId } = req.body;
    
    // Detailed logging
    console.log('Checkout Session Request:', {
      productId,
      userId: req.user._id
    });

    // Get the product with detailed error handling
    const product = await Product.findById(productId);
    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found',
      });
    }

    if (!product.active) {
      return res.status(400).json({
        success: false,
        message: 'Product is not available',
      });
    }
    
    // Prevent buying own product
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
    
    // Create URLs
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
    const order = await Order.create({
      buyer: req.user._id,
      product: productId,
      seller: product.seller,
      amount: product.price,
      status: 'pending',
      // Change this line
      paymentIntentId: session.id, // Use session.id instead of payment_intent
      paymentDetails: {
        sessionId: session.id,
        method: 'stripe'
      }
    });

    console.log('Pending Order Created:', {
      orderId: order._id,
      sessionId: session.id
    });
    
    res.status(200).json({
      success: true,
      sessionId: session.id,
      url: session.url,
    });
  } catch (error) {
    console.error('Checkout Session Creation Error:', {
      message: error.message,
      stack: error.stack
    });
    next(error);
  }
};

// Handle webhook events from Stripe
// In orderController.js

exports.handleStripeWebhook = async (req, res) => {
  try {
    const signature = req.headers['stripe-signature'];
    const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);

    const event = stripe.webhooks.constructEvent(
      req.body,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET
    );

    if (event.type === 'checkout.session.completed') {
      const session = event.data.object;
      const isCartCheckout = session.metadata?.cartCheckout === 'true';

      if (isCartCheckout) {
        const userId = session.metadata.userId;
        const productIds = session.metadata.productIds?.split(',') || [];


        const updates = productIds.map(productId => (
          Order.findOneAndUpdate(
            {
              buyer: new mongoose.Types.ObjectId(userId),
              product: new mongoose.Types.ObjectId(productId),
              status: 'pending'
            },
            {
              status: 'paid',
              paymentIntentId: session.payment_intent || session.id,
              paymentDetails: {
                sessionId: session.id,
                method: 'stripe'
              },
              updatedAt: new Date()
            },
            { new: true }
          )
        ));

        await Promise.all(updates);
        console.log('✅ Cart orders updated for session:', session.id);
      } else {
        await Order.findOneAndUpdate(
          {
            buyer: new mongoose.Types.ObjectId(session.metadata.buyerId),
            product: new mongoose.Types.ObjectId(session.metadata.productId),
            status: 'pending'
          },
          {
            status: 'paid',
            paymentIntentId: session.payment_intent || session.id,
            paymentDetails: {
              sessionId: session.id,
              method: 'stripe'
            },
            updatedAt: new Date()
          },
          { new: true }
        );

        console.log('✅ Single product order updated for session:', session.id);
      }
    }

    res.status(200).json({ received: true });
  } catch (error) {
    console.error('Webhook processing error:', error);
    res.status(500).send('Webhook processing failed');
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


// Add this to your orderController.js
exports.getReviewableOrders = async (req, res, next) => {
  try {
    const buyerId = req.user._id;
    
    // Get all paid orders
    const orders = await Order.find({
      buyer: buyerId,
      status: 'paid'
    }).populate('product', 'title thumbnailUrl');
    
    // Get all order IDs that have already been reviewed
    const reviewedOrderIds = await Review.find({ buyer: buyerId })
      .distinct('order');
    
    // Filter out orders that have already been reviewed
    const reviewableOrders = orders.filter(
      order => !reviewedOrderIds.includes(order._id.toString())
    );
    
    res.status(200).json({
      success: true,
      count: reviewableOrders.length,
      data: reviewableOrders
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

// Add this function to your orderController.js file

// Handler for cart checkout success
// Handler for cart checkout success
// In orderController.js - Add or update the getCartSuccessfulOrder function

exports.getCartSuccessfulOrder = async (req, res) => {
  try {
    const { sessionId } = req.params;
    
    if (!sessionId) {
      return res.status(400).json({
        success: false,
        message: 'Session ID is required'
      });
    }
    
    console.log(`Fetching cart orders for session ID: ${sessionId}`);
    
    // Look for all orders with matching session ID - with more flexible matching
    const orders = await Order.find({
      $or: [
        { paymentIntentId: sessionId },
        { 'paymentDetails.sessionId': sessionId }
      ],
      buyer: req.user._id,
      status: 'paid'
    })
    .populate('product')
    .populate('seller', 'name')
    .populate('buyer', 'name email');
    
    if (!orders || orders.length === 0) {
      console.warn(`No paid orders found for session ${sessionId}`);
      
      // As a fallback, check for any recent orders
      // This helps in cases where the webhook processed the order but didn't
      // properly save the session ID
      const recentOrders = await Order.find({
        buyer: req.user._id,
        status: 'paid'
      })
      .sort({ createdAt: -1 })
      .limit(10)
      .populate('product')
      .populate('seller', 'name')
      .populate('buyer', 'name email');
      
      // Only return recent orders if they were created very recently
      const lastFiveMinutes = new Date(Date.now() - 5 * 60 * 1000);
      const recentEnoughOrders = recentOrders.filter(order => 
        new Date(order.createdAt) > lastFiveMinutes
      );
      
      if (recentEnoughOrders.length > 0) {
        console.log(`Found ${recentEnoughOrders.length} recent orders as fallback`);
        return res.status(200).json({
          success: true,
          orders: recentEnoughOrders,
          order: recentEnoughOrders[0],
          note: "Using recent orders as fallback"
        });
      }
      
      return res.status(404).json({
        success: false,
        message: 'No orders found for this session'
      });
    }
    
    res.status(200).json({
      success: true,
      orders,
      order: orders[0] // For backward compatibility
    });
  } catch (error) {
    console.error('Error getting cart orders:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve order details'
    });
  }
};

exports.getSuccessfulOrder = async (req, res) => {
  try {
    const { sessionId } = req.params;

    // First try with the session ID
    const orders = await Order.find({
      $or: [
        { paymentIntentId: sessionId },
        { 'paymentDetails.sessionId': sessionId }
      ],
      buyer: req.user._id,
      status: 'paid'
    })
    .populate('product')
    .populate('seller', 'name')
    .populate('buyer', 'name email');

    if (!orders || orders.length === 0) {
      console.warn(`No paid orders found for session ${sessionId}`);
      
      // As a fallback, check for any recent orders
      const recentOrders = await Order.find({
        buyer: req.user._id,
        status: 'paid'
      })
      .sort({ createdAt: -1 })
      .limit(5)
      .populate('product')
      .populate('seller', 'name')
      .populate('buyer', 'name email');
      
      // Only return recent orders if they were created very recently
      const lastFiveMinutes = new Date(Date.now() - 5 * 60 * 1000);
      const recentEnoughOrders = recentOrders.filter(order => 
        new Date(order.createdAt) > lastFiveMinutes
      );
      
      if (recentEnoughOrders.length > 0) {
        console.log(`Found ${recentEnoughOrders.length} recent orders as fallback`);
        return res.status(200).json({
          success: true,
          orders: recentEnoughOrders,
          order: recentEnoughOrders[0],
          note: "Using recent orders as fallback"
        });
      }
      
      return res.status(404).json({
        success: false,
        message: 'No completed orders found for this session'
      });
    }

    res.status(200).json({
      success: true,
      orders,
      order: orders[0] // fallback for single view
    });
  } catch (error) {
    console.error('Error getting successful order:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve order details'
    });
  }
};





// Add this to your orderController.js

// Create a checkout session for cart
exports.createCartCheckoutSession = async (req, res, next) => {
  try {
    const userId = req.user._id;
    
    // Get user's cart
    const cart = await Cart.findOne({ user: userId })
      .populate('items.product');
    
    if (!cart || cart.items.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Your cart is empty'
      });
    }
    
    // Create URLs
    const origin = req.get('origin') || 'http://localhost:3000';
    const successUrl = `${origin}/purchase/success?session_id={CHECKOUT_SESSION_ID}`;
    const cancelUrl = `${origin}/cart`;
    
    // Initialize line items for Stripe
    const lineItems = [];
    const metadata = {
      userId: userId.toString(),
      cartCheckout: 'true',
      productIds: validItems.map(item => item.product._id.toString()).join(','), // ✅ Ensure this is passed
    };
    

    
    // Add cart items to line items
    for (let i = 0; i < cart.items.length; i++) {
      const item = cart.items[i];
      const product = item.product;
      
      if (!product || !product.active) {
        continue; // Skip inactive products
      }
      
      // Prevent buying own product
      if (product.seller.toString() === userId.toString()) {
        continue;
      }
      
      // Check if already purchased
      const existingOrder = await Order.findOne({
        buyer: userId,
        product: product._id,
        status: 'paid'
      });
      
      if (existingOrder) {
        continue; // Skip already purchased products
      }
      
      lineItems.push({
        price_data: {
          currency: 'usd',
          product_data: {
            name: product.title,
            description: product.description.substring(0, 250),
            images: product.thumbnailUrl ? [product.thumbnailUrl] : []
          },
          unit_amount: Math.round(product.price * 100) // Convert to cents
        },
        quantity: 1
      });
      
      // Add product ID to metadata
      metadata[`product_${i}`] = product._id.toString();
    }
    
    if (lineItems.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No valid products in cart to checkout'
      });
    }
    
    // Create Stripe checkout session
    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      line_items: lineItems,
      mode: 'payment',
      success_url: successUrl,
      cancel_url: cancelUrl,
      metadata
    });
    
    // Create pending orders for each product
    for (let i = 0; i < cart.items.length; i++) {
      const item = cart.items[i];
      const product = item.product;
      
      // Skip invalid products
      if (!product || !product.active || product.seller.toString() === userId.toString()) {
        continue;
      }
      
      // Skip already purchased products
      const existingOrder = await Order.findOne({
        buyer: userId,
        product: product._id,
        status: 'paid'
      });
      
      if (existingOrder) {
        continue;
      }
      
      await Order.create({
        buyer: userId,
        product: product._id,
        seller: product.seller,
        amount: product.price,
        status: 'pending',
        paymentIntentId: session.id,
        paymentDetails: {
          sessionId: session.id,
          method: 'stripe'
        }
      });
    }
    
    res.status(200).json({
      success: true,
      sessionId: session.id,
      url: session.url
    });
  } catch (error) {
    console.error('Cart Checkout Error:', error);
    next(error);
  }
};