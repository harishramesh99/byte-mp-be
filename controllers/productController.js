const Product = require('../models/product');

// Get all active products
exports.getAllProducts = async (req, res, next) => {
  try {
    // Build query
    const queryObj = { active: true };
    
    // Filter by category if provided
    if (req.query.category) {
      queryObj.category = req.query.category;
    }
    
    // Search by title if provided
    if (req.query.search) {
      queryObj.title = { $regex: req.query.search, $options: 'i' };
    }
    
    // Sorting
    let sortBy = { createdAt: -1 }; // Default sort by newest
    if (req.query.sort) {
      if (req.query.sort === 'price-low') sortBy = { price: 1 };
      if (req.query.sort === 'price-high') sortBy = { price: -1 };
      if (req.query.sort === 'oldest') sortBy = { createdAt: 1 };
    }
    
    // Pagination
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 12;
    const skip = (page - 1) * limit;
    
    // Execute query
    const products = await Product.find(queryObj)
      .populate('seller', 'name')
      .sort(sortBy)
      .skip(skip)
      .limit(limit);
    
    // Get total count for pagination
    const total = await Product.countDocuments(queryObj);
    
    res.status(200).json({
      success: true,
      count: products.length,
      total,
      totalPages: Math.ceil(total / limit),
      currentPage: page,
      products,
    });
  } catch (error) {
    next(error);
  }
};


// Add this to your existing getProductById function in productController.js
exports.getProductById = async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id)
      .populate('seller', 'name')
      .populate({
        path: 'reviews',
        options: { sort: { createdAt: -1 }, limit: 10 },
        populate: { path: 'buyer', select: 'name profilePhoto' }
      });
    
    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found',
      });
    }
    
    res.status(200).json({
      success: true,
      product,
    });
  } catch (error) {
    next(error);
  }
};

// Create a new product
exports.createProduct = async (req, res, next) => {
  try {
    const {
      title,
      description,
      price,
      category,
      thumbnailUrl,
      fileKey,
      fileSize,
      fileType,
    } = req.body;
    
    // Create product
    const product = await Product.create({
      title,
      description,
      price,
      category,
      thumbnailUrl,
      fileKey,
      fileSize,
      fileType,
      seller: req.user._id,
      active: true,
      scanStatus: 'pending', // Default to pending until scanned
    });
    
    // Optionally trigger virus scan here (will implement in services)
    
    res.status(201).json({
      success: true,
      product,
    });
  } catch (error) {
    next(error);
  }
};

// Update product
exports.updateProduct = async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id);
    
    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found',
      });
    }
    
    // Check if user is the seller
    if (product.seller.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to update this product',
      });
    }
    
    // Update fields
    const updateData = {
      title: req.body.title || product.title,
      description: req.body.description || product.description,
      price: req.body.price || product.price,
      category: req.body.category || product.category,
      thumbnailUrl: req.body.thumbnailUrl || product.thumbnailUrl,
      active: req.body.active !== undefined ? req.body.active : product.active,
      updatedAt: Date.now(),
    };
    
    // Update product
    const updatedProduct = await Product.findByIdAndUpdate(
      req.params.id,
      updateData,
      { new: true, runValidators: true }
    );
    
    res.status(200).json({
      success: true,
      product: updatedProduct,
    });
  } catch (error) {
    next(error);
  }
};

// Delete product (soft delete by setting active to false)
exports.deleteProduct = async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id);
    
    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found',
      });
    }
    
    // Check if user is the seller
    if (product.seller.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to delete this product',
      });
    }
    
    // Soft delete by setting active to false
    product.active = false;
    product.updatedAt = Date.now();
    await product.save();
    
    res.status(200).json({
      success: true,
      message: 'Product successfully deleted',
    });
  } catch (error) {
    next(error);
  }
};

// Get products by seller (for seller dashboard)
exports.getMyProducts = async (req, res, next) => {
  try {
    const products = await Product.find({ seller: req.user._id })
      .sort({ createdAt: -1 });
    
    res.status(200).json({
      success: true,
      count: products.length,
      products,
    });
  } catch (error) {
    next(error);
  }
};


// Modify your existing getAllProducts function in productController.js
// to support admin access to inactive products

// Update the exports.getAllProducts function
exports.getAllProducts = async (req, res, next) => {
  try {
    // Build query
    const queryObj = {};
    
    // For non-admin users, only show active products
    // For admin users with includeInactive flag, show all products
    if (!req.query.includeInactive) {
      queryObj.active = true;
    }
    
    // Filter by category if provided
    if (req.query.category) {
      queryObj.category = req.query.category;
    }
    
    // Search by title if provided
    if (req.query.search) {
      queryObj.title = { $regex: req.query.search, $options: 'i' };
    }
    
    // Filter by seller if provided
    if (req.query.seller) {
      queryObj.seller = req.query.seller;
    }
    
    // Status filter (for admins)
    if (req.query.status) {
      if (req.query.status === 'active') {
        queryObj.active = true;
      } else if (req.query.status === 'inactive') {
        queryObj.active = false;
      }
    }
    
    // Sorting
    let sortBy = { createdAt: -1 }; // Default sort by newest
    if (req.query.sort) {
      if (req.query.sort === 'price-low') sortBy = { price: 1 };
      if (req.query.sort === 'price-high') sortBy = { price: -1 };
      if (req.query.sort === 'oldest') sortBy = { createdAt: 1 };
    }
    
    // Pagination
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 12;
    const skip = (page - 1) * limit;
    
    // Execute query
    const products = await Product.find(queryObj)
      .populate('seller', 'name')
      .sort(sortBy)
      .skip(skip)
      .limit(limit);
    
    // Get total count for pagination
    const total = await Product.countDocuments(queryObj);
    
    res.status(200).json({
      success: true,
      count: products.length,
      total,
      totalPages: Math.ceil(total / limit),
      currentPage: page,
      products,
    });
  } catch (error) {
    next(error);
  }
};

// Update your existing updateProduct function to remove the seller check for admins

// Modify the existing updateProduct function to bypass seller check for admins
exports.updateProduct = async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id);
    
    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found',
      });
    }
    
    // Check if user is the seller or an admin
    // For admin users, skip this check
    if (req.user.role !== 'admin' && product.seller.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to update this product',
      });
    }
    
    // Update fields
    const updateData = {
      title: req.body.title || product.title,
      description: req.body.description || product.description,
      price: req.body.price || product.price,
      category: req.body.category || product.category,
      thumbnailUrl: req.body.thumbnailUrl || product.thumbnailUrl,
      active: req.body.active !== undefined ? req.body.active : product.active,
      updatedAt: Date.now(),
    };
    
    // Update product
    const updatedProduct = await Product.findByIdAndUpdate(
      req.params.id,
      updateData,
      { new: true, runValidators: true }
    );
    
    res.status(200).json({
      success: true,
      product: updatedProduct,
    });
  } catch (error) {
    next(error);
  }
};

// Similarly, update your deleteProduct function to bypass the seller check for admin users

// Modify the existing deleteProduct function to bypass seller check for admins
exports.deleteProduct = async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id);
    
    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found',
      });
    }
    
    // Check if user is the seller or an admin
    // For admin users, skip this check
    if (req.user.role !== 'admin' && product.seller.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to delete this product',
      });
    }
    
    // Soft delete by setting active to false
    product.active = false;
    product.updatedAt = Date.now();
    await product.save();
    
    res.status(200).json({
      success: true,
      message: 'Product successfully deleted',
    });
  } catch (error) {
    next(error);
  }
};