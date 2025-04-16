// cart-controller.js - Fixed implementation
const Cart = require('../models/cart');
const Product = require('../models/product');
const Order = require('../models/order'); 
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);

// Create Stripe Checkout session for cart
exports.createCartCheckoutSession = async (req, res, next) => {
  try {
    const userId = req.user._id;

    const cart = await Cart.findOne({ user: userId }).populate({
      path: 'items.product',
      select: 'title price thumbnailUrl description seller active',
      populate: { path: 'seller', select: 'name' }
    });

    if (!cart || cart.items.length === 0) {
      return res.status(400).json({ success: false, message: 'Your cart is empty.' });
    }

    const validItems = cart.items.filter(item =>
      item.product &&
      item.product.active &&
      item.product.seller.toString() !== userId.toString()
    );

    if (validItems.length === 0) {
      return res.status(400).json({ success: false, message: 'No valid products found in cart.' });
    }

    const lineItems = validItems.map(item => ({
      price_data: {
        currency: 'usd',
        product_data: {
          name: item.product.title,
          description: item.product.description?.slice(0, 250),
          images: [item.product.thumbnailUrl || ''],
        },
        unit_amount: Math.round(item.product.price * 100),
      },
      quantity: 1
    }));

    const origin = req.get('origin') || 'http://localhost:3000';
    const metadata = {
      userId: userId.toString(),
      cartCheckout: 'true',
      productIds: validItems.map(item => item.product._id.toString()).join(','),
    };
    
    console.log('Creating checkout session with metadata:', metadata);

    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      mode: 'payment',
      line_items: lineItems,
      success_url: `${origin}/purchase/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/cart`,
      metadata
    });

    // Create pending orders
    const createdOrders = [];
    for (const item of validItems) {
      const product = item.product;

      const alreadyPurchased = await Order.findOne({
        buyer: userId,
        product: product._id,
        status: 'paid',
      });

      if (alreadyPurchased) continue;

      const order = await Order.create({
        buyer: userId,
        product: product._id,
        seller: product.seller,
        amount: product.price,
        status: 'pending',
        paymentIntentId: session.id, // Use session.id consistently
        paymentDetails: {
          sessionId: session.id,
          method: 'stripe',
        },
      });
      
      createdOrders.push(order);
    }

    console.log(`Created ${createdOrders.length} pending orders for session ${session.id}`);
    
    res.status(200).json({ success: true, url: session.url });
  } catch (error) {
    console.error('Stripe cart checkout error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create cart checkout session',
    });
  }
};




// Get user's cart
exports.getCart = async (req, res, next) => {
  try {
    const userId = req.user._id;
    
    // Find user's cart or create if not exists
    let cart = await Cart.findOne({ user: userId })
      .populate({
        path: 'items.product',
        select: 'title price thumbnailUrl category fileType fileSize seller',
        populate: {
          path: 'seller',
          select: 'name'
        }
      });
    
    if (!cart) {
      cart = new Cart({ user: userId, items: [] });
      await cart.save();
    }
    
    res.status(200).json({
      success: true,
      items: cart.items
    });
  } catch (error) {
    next(error);
  }
};

// Add product to cart
exports.addToCart = async (req, res, next) => {
  try {
    const { productId } = req.body;
    const userId = req.user._id;
    
    // Validate product
    const product = await Product.findById(productId);
    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found'
      });
    }
    
    if (!product.active) {
      return res.status(400).json({
        success: false,
        message: 'Product is not available'
      });
    }
    
    // Prevent adding own product
    if (product.seller.toString() === userId.toString()) {
      return res.status(400).json({
        success: false,
        message: 'You cannot add your own product to cart'
      });
    }
    
    // Find user's cart or create if not exists
    let cart = await Cart.findOne({ user: userId });
    if (!cart) {
      cart = new Cart({ user: userId, items: [] });
    }
    
    // Check if product already in cart
    const itemIndex = cart.items.findIndex(
      item => item.product.toString() === productId
    );
    
    if (itemIndex > -1) {
      return res.status(400).json({
        success: false,
        message: 'Product already in cart'
      });
    }
    
    // Add to cart
    cart.items.push({ product: productId });
    await cart.save();
    
    res.status(200).json({
      success: true,
      message: 'Product added to cart'
    });
  } catch (error) {
    next(error);
  }
};

// Remove product from cart
exports.removeFromCart = async (req, res, next) => {
  try {
    const productId = req.params.productId;
    const userId = req.user._id;
    
    // Find cart
    const cart = await Cart.findOne({ user: userId });
    if (!cart) {
      return res.status(404).json({
        success: false,
        message: 'Cart not found'
      });
    }
    
    // Remove product from items
    cart.items = cart.items.filter(
      item => item.product.toString() !== productId
    );
    
    await cart.save();
    
    res.status(200).json({
      success: true,
      message: 'Product removed from cart'
    });
  } catch (error) {
    next(error);
  }
};

// Clear cart
exports.clearCart = async (req, res, next) => {
  try {
    const userId = req.user._id;
    
    // Find cart
    const cart = await Cart.findOne({ user: userId });
    if (cart) {
      cart.items = [];
      await cart.save();
    }
    
    res.status(200).json({
      success: true,
      message: 'Cart cleared'
    });
  } catch (error) {
    next(error);
  }
};