const User = require('../models/user');
const nodemailer = require('nodemailer');
require('dotenv').config();

// Configure email transporter
const transporter = nodemailer.createTransport({
  host: process.env.EMAIL_HOST || 'smtp.gmail.com',
  port: process.env.EMAIL_PORT || 587,
  secure: process.env.EMAIL_SECURE === 'true',
  auth: {
    user: process.env.EMAIL_USER || 'admin@bytesma.com',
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