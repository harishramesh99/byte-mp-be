const User = require('../models/user');
const Product = require('../models/product');
const Order = require('../models/order');
const nodemailer = require('nodemailer');
require('dotenv').config();

console.log("EMAIL_USER:", process.env.EMAIL_USER);
console.log("EMAIL_PASSWORD:", process.env.EMAIL_PASSWORD ? "✅ Present" : "❌ Missing");

// Configure email transporter
const transporter = nodemailer.createTransport({
  host: process.env.EMAIL_HOST,
  port: parseInt(process.env.EMAIL_PORT),
  secure: process.env.EMAIL_SECURE === 'true',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASSWORD
  }
});

// Get pending sellers
exports.getPendingSellers = async (req, res) => {
  try {
    // Find sellers with pending status
    const sellers = await User.find({
      role: 'seller',
      status: 'pending'
    });
    
    res.json({ success: true, sellers });
  } catch (err) {
    console.error('Error fetching pending sellers:', err);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to fetch pending sellers' 
    });
  }
};


exports.toggleProductStatus = async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id);
    
    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found',
      });
    }
    
    // Check if user is the seller or admin
    if (product.seller.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to modify this product',
      });
    }
    
    // Toggle the active status
    product.active = !product.active;
    product.updatedAt = Date.now();
    await product.save();
    
    res.status(200).json({
      success: true,
      message: `Product ${product.active ? 'activated' : 'deactivated'} successfully`,
      product,
    });
  } catch (error) {
    console.error('Error toggling product status:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update product status. Please try again.'
    });
  }
};

// Add flagProduct backend controller
exports.flagProduct = async (req, res) => {
  try {
    const { productId, title, flaggedBy, reason } = req.body;

    // Just log the flag info instead of sending email
    console.log('Product flagged:', {
      productId,
      title,
      flaggedBy,
      reason
    });

    // TODO: Store flag in database
    // await FlaggedProduct.create({ productId, title, flaggedBy, reason });

    res.json({ success: true, message: 'Product flagged successfully.' });
  } catch (err) {
    console.error('Error flagging product:', err);
    res.status(500).json({ success: false, message: 'Failed to flag product.' });
  }
};

// Approve a seller
exports.approveSeller = async (req, res) => {
  try {
    const { sellerId } = req.params;
    
    // Update seller status to approved
    const seller = await User.findByIdAndUpdate(
      sellerId, 
      { 
        status: 'approved',
        active: true
      },
      { new: true }
    );
    
    if (!seller) {
      return res.status(404).json({
        success: false,
        message: 'Seller not found'
      });
    }
    
    // Send approval email
    await sendSellerApprovalEmail(seller);
    
    console.log(`Seller ${seller.name} (${seller.email}) approved successfully`);
    
    res.json({
      success: true,
      message: 'Seller approved successfully',
      seller
    });
  } catch (err) {
    console.error('Error approving seller:', err);
    res.status(500).json({
      success: false,
      message: 'Failed to approve seller'
    });
  }
};

// Reject a seller
exports.rejectSeller = async (req, res) => {
  try {
    const { sellerId } = req.params;
    const reason = req.body.reason || 'Your application did not meet our requirements';
    
    // Update seller status to rejected
    const seller = await User.findByIdAndUpdate(
      sellerId, 
      { 
        status: 'rejected',
        active: true, // We still want them to be able to use the platform as a buyer
        rejectionReason: reason
      },
      { new: true }
    );
    
    if (!seller) {
      return res.status(404).json({
        success: false,
        message: 'Seller not found'
      });
    }
    
    // Send rejection email
    await sendSellerRejectionEmail(seller, reason);
    
    console.log(`Seller ${seller.name} (${seller.email}) rejected with reason: ${reason}`);
    
    res.json({
      success: true,
      message: 'Seller rejected successfully',
      seller
    });
  } catch (err) {
    console.error('Error rejecting seller:', err);
    res.status(500).json({
      success: false,
      message: 'Failed to reject seller'
    });
  }
};

// Helper function to send approval email
async function sendSellerApprovalEmail(seller) {
  try {
    const mailOptions = {
      from: `"BytesMA Marketplace" <${process.env.EMAIL_USER}>`,
      to: seller.email,
      subject: 'Your Seller Account Has Been Approved',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <h2>Congratulations, ${seller.name}!</h2>
          <p>Your seller account has been approved. You can now start listing products and making sales on BytesMA Marketplace.</p>
          <p>Here are some next steps to get started:</p>
          <ol>
            <li>Log in to your account</li>
            <li>Complete your seller profile</li>
            <li>Add your first product listing</li>
          </ol>
          <p>If you have any questions, please don't hesitate to contact our support team.</p>
          <p>Thank you for joining our marketplace!</p>
        </div>
      `
    };

    await transporter.sendMail(mailOptions);
    console.log(`Approval email sent to ${seller.email}`);
    return true;
  } catch (error) {
    console.error('Error sending approval email:', error);
    return false;
  }
}

// Helper function to send rejection email
async function sendSellerRejectionEmail(seller, reason) {
  try {
    const mailOptions = {
      from: `"BytesMA Marketplace" <${process.env.EMAIL_USER}>`,
      to: seller.email,
      subject: 'Regarding Your Seller Application',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <h2>Hello, ${seller.name}</h2>
          <p>Thank you for your interest in becoming a seller on BytesMA Marketplace.</p>
          <p>After reviewing your application, we regret to inform you that we are unable to approve your seller account at this time.</p>
          <p><strong>Reason:</strong> ${reason}</p>
          <p>You can still continue to use BytesMA Marketplace as a buyer.</p>
          <p>If you believe this decision was made in error or would like to provide additional information, please contact our support team.</p>
          <p>We appreciate your understanding.</p>
        </div>
      `
    };

    await transporter.sendMail(mailOptions);
    console.log(`Rejection email sent to ${seller.email}`);
    return true;
  } catch (error) {
    console.error('Error sending rejection email:', error);
    return false;
  }
}

// NEW FUNCTIONS BELOW

// Get dashboard metrics
exports.getDashboardMetrics = async (req, res) => {
  try {
    // Get total sellers count
    const totalSellers = await User.countDocuments({ role: 'seller' });
    
    // Get pending sellers count
    const pendingSellers = await User.countDocuments({ 
      role: 'seller', 
      status: 'pending' 
    });
    
    // Get total products count
    const totalProducts = await Product.countDocuments();
    
    // Get active products count
    const activeProducts = await Product.countDocuments({ active: true });
    
    // Get total sales amount
    const salesData = await Order.aggregate([
      { $match: { status: 'paid' } },
      { $group: { _id: null, total: { $sum: '$amount' } } }
    ]);
    
    const totalSales = salesData.length > 0 ? salesData[0].total : 0;
    
    // Get total orders count
    const totalOrders = await Order.countDocuments({ status: 'paid' });
    
    // Get monthly sales data for chart
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
    
    const monthlySales = await Order.aggregate([
      { $match: { 
        status: 'paid',
        createdAt: { $gte: sixMonthsAgo }
      }},
      { $group: {
        _id: { 
          year: { $year: '$createdAt' },
          month: { $month: '$createdAt' }
        },
        count: { $sum: 1 },
        amount: { $sum: '$amount' }
      }},
      { $sort: { '_id.year': 1, '_id.month': 1 } }
    ]);
    
    res.json({
      success: true,
      metrics: {
        totalSellers,
        pendingSellers,
        totalProducts,
        activeProducts,
        totalSales,
        totalOrders,
        monthlySales
      }
    });
  } catch (err) {
    console.error('Error fetching dashboard metrics:', err);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch dashboard metrics'
    });
  }
};

// Get all users with pagination and filtering
exports.getAllUsers = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;
    const role = req.query.role;
    const status = req.query.status;
    const search = req.query.search;
    
    // Build query
    const query = {};
    
    // Add role filter if provided
    if (role && role !== 'all') {
      query.role = role;
    }
    
    // Add status filter if provided (for sellers)
    if (status && status !== 'all') {
      if (role === 'seller' || !role) {
        query.status = status;
      }
    }
    
    // Add search filter if provided
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } }
      ];
    }
    
    // Execute query with pagination
    const users = await User.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);
    
    // Get total count for pagination
    const total = await User.countDocuments(query);
    
    res.json({
      success: true,
      users,
      pagination: {
        total,
        page,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (err) {
    console.error('Error fetching users:', err);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to fetch users' 
    });
  }
};

// Get product statistics for reports
exports.getProductStatistics = async (req, res) => {
  try {
    // Products by category
    const productsByCategory = await Product.aggregate([
      { $group: { 
        _id: '$category', 
        count: { $sum: 1 },
        active: {
          $sum: { $cond: [{ $eq: ['$active', true] }, 1, 0] }
        },
        inactive: {
          $sum: { $cond: [{ $eq: ['$active', false] }, 1, 0] }
        }
      }},
      { $sort: { count: -1 } }
    ]);
    
    // Product uploads over time (by month)
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
    
    const productsByMonth = await Product.aggregate([
      { $match: { createdAt: { $gte: sixMonthsAgo } } },
      { $group: {
        _id: { 
          year: { $year: '$createdAt' },
          month: { $month: '$createdAt' }
        },
        count: { $sum: 1 }
      }},
      { $sort: { '_id.year': 1, '_id.month': 1 } }
    ]);
    
    // Get top sellers by product count
    const topSellers = await Product.aggregate([
      { $group: { 
        _id: '$seller', 
        productCount: { $sum: 1 } 
      }},
      { $sort: { productCount: -1 } },
      { $limit: 5 },
      { $lookup: { 
        from: 'users', 
        localField: '_id', 
        foreignField: '_id', 
        as: 'sellerData' 
      }},
      { $unwind: '$sellerData' },
      { $project: { 
        _id: 1, 
        productCount: 1, 
        sellerName: '$sellerData.name',
        sellerEmail: '$sellerData.email'
      }}
    ]);
    
    res.json({
      success: true,
      statistics: {
        productsByCategory,
        productsByMonth,
        topSellers
      }
    });
  } catch (err) {
    console.error('Error fetching product statistics:', err);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch product statistics'
    });
  }
};

// Get sales report data
exports.getSalesReport = async (req, res) => {
  try {
    const timeframe = req.query.timeframe || 'month'; // week, month, year
    const startDate = getStartDateForTimeframe(timeframe);
    
    // Sales by date in the timeframe
    const salesByDate = await Order.aggregate([
      { $match: { 
        status: 'paid',
        createdAt: { $gte: startDate }
      }},
      { $group: {
        _id: {
          year: { $year: '$createdAt' },
          month: { $month: '$createdAt' },
          day: { $dayOfMonth: '$createdAt' }
        },
        orders: { $sum: 1 },
        revenue: { $sum: '$amount' }
      }},
      { $sort: { 
        '_id.year': 1, 
        '_id.month': 1, 
        '_id.day': 1 
      }}
    ]);
    
    // Sales by category
    const salesByCategory = await Order.aggregate([
      { $match: { 
        status: 'paid',
        createdAt: { $gte: startDate }
      }},
      { $lookup: { 
        from: 'products', 
        localField: 'product', 
        foreignField: '_id', 
        as: 'productData' 
      }},
      { $unwind: '$productData' },
      { $group: {
        _id: '$productData.category',
        orders: { $sum: 1 },
        revenue: { $sum: '$amount' }
      }},
      { $sort: { revenue: -1 } }
    ]);
    
    // Top selling products
    const topProducts = await Order.aggregate([
      { $match: { 
        status: 'paid',
        createdAt: { $gte: startDate }
      }},
      { $group: {
        _id: '$product',
        orders: { $sum: 1 },
        revenue: { $sum: '$amount' }
      }},
      { $sort: { orders: -1 } },
      { $limit: 10 },
      { $lookup: { 
        from: 'products', 
        localField: '_id', 
        foreignField: '_id', 
        as: 'productData' 
      }},
      { $unwind: '$productData' },
      { $project: {
        _id: 1,
        orders: 1,
        revenue: 1,
        title: '$productData.title',
        price: '$productData.price',
        category: '$productData.category'
      }}
    ]);
    
    res.json({
      success: true,
      timeframe,
      report: {
        salesByDate,
        salesByCategory,
        topProducts
      }
    });
  } catch (err) {
    console.error('Error generating sales report:', err);
    res.status(500).json({
      success: false,
      message: 'Failed to generate sales report'
    });
  }
};

// Helper function to get start date based on timeframe
function getStartDateForTimeframe(timeframe) {
  const startDate = new Date();
  
  switch(timeframe) {
    case 'week':
      startDate.setDate(startDate.getDate() - 7);
      break;
    case 'month':
      startDate.setMonth(startDate.getMonth() - 1);
      break;
    case 'year':
      startDate.setFullYear(startDate.getFullYear() - 1);
      break;
    default:
      startDate.setMonth(startDate.getMonth() - 1); // Default to month
  }
  
  return startDate;
}