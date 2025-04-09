const Cart = require('../models/cart');
const Product = require('../models/product');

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