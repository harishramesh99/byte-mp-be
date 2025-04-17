const dotenv = require('dotenv');
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
const Order = require('./models/order');
require('dotenv').config();

// Import routes
const authRoutes = require('./routes/authRoutes');
const productRoutes = require('./routes/productRoutes');
const uploadRoutes = require('./routes/uploadRoutes');
const orderRoutes = require('./routes/orderRoutes');
const testRoutes = require('./routes/testRoutes');
const reviewRoutes = require('./routes/reviewRoutes');
const adminRoutes = require('./routes/adminRoutes');
const cartRoutes = require('./routes/cartRoutes');

// Initialize Express app
const app = express();

// Connect to MongoDB
mongoose.connect(process.env.MONGODB_URI, {
  useNewUrlParser: true,
  useUnifiedTopology: true,
})
  .then(() => console.log('Connected to MongoDB'))
  .catch((err) => console.error('MongoDB connection error:', err));

// CORS configuration
app.use(cors({
  origin: [
    'http://localhost:5173', 
    'http://localhost:3000',
    'https://byte-mp-fe.vercel.app',
    'https://op3u1044ch.execute-api.us-east-1.amazonaws.com/prod',
    'https://onk.bytesma.com',
    'https://api.bytesma.com',
    'https://byte-admin.vercel.app',
    'https://admin.bytesma.com',

  ],
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true
}));
app.options('*', cors());

// Apply helmet and morgan middleware
app.use(helmet());
app.use(morgan('dev'));

// CRITICAL: Webhook handlers MUST be placed BEFORE express.json middleware
// CRITICAL: Webhook handlers MUST be placed BEFORE express.json middleware
// CRITICAL: Webhook handlers MUST be placed BEFORE express.json middleware
const webhookHandler = async (req, res) => {
  const signature = req.headers['stripe-signature'];
  const Product = require('./models/product'); // Add this import
  
  try {
    const event = stripe.webhooks.constructEvent(
      req.body,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET
    );
    
    console.log(`✅ Webhook received: ${event.type}`);
    
    if (event.type === 'checkout.session.completed') {
      const session = event.data.object;
      
      // Check if this is a cart checkout or single product checkout
      const isCartCheckout = session.metadata?.cartCheckout === 'true';
      
      if (isCartCheckout) {
        // Handle cart checkout
        const userId = session.metadata.userId;
        const productIds = session.metadata.productIds?.split(',') || [];
        
        console.log(`Processing cart checkout for user ${userId} with products:`, productIds);
        
        if (productIds.length === 0) {
          console.error('No product IDs found in metadata');
          return res.status(200).json({ received: true, warning: 'No product IDs found' });
        }
        
        // Update existing pending orders to paid
        const updates = await Promise.all(productIds.map(async (productId) => {
          try {
            const updated = await Order.findOneAndUpdate(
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
            );
            
            return { productId, updated, success: !!updated };
          } catch (err) {
            console.error(`Error updating order for product ${productId}:`, err);
            return { productId, success: false, error: err.message };
          }
        }));
        
        const successCount = updates.filter(u => u.success).length;
        console.log(`✅ Successfully updated ${successCount}/${productIds.length} orders for session ${session.id}`);
        
      } else {
        // Handle single product checkout
        const buyerId = session.metadata?.buyerId;
        const productId = session.metadata?.productId;
        
        console.log(`Processing single product checkout`, {
          session: session.id,
          buyerId,
          productId,
          metadata: session.metadata
        });
        
        try {
          // Update any existing pending order to paid status
          const updatedOrder = await Order.findOneAndUpdate(
            {
              buyer: new mongoose.Types.ObjectId(buyerId),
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
          );
          
          if (updatedOrder) {
            console.log(`✅ Updated existing order to paid:`, updatedOrder._id);
          } else {
            console.log(`No pending order found, will create a new one`);
            
            try {
              // Find the product to get seller and price info
              const product = await Product.findById(productId);
              
              if (!product) {
                console.error(`Product not found: ${productId}`);
                return res.status(200).json({ received: true });
              }
              
              // Create a new paid order
              const newOrder = await Order.create({
                buyer: new mongoose.Types.ObjectId(buyerId),
                product: new mongoose.Types.ObjectId(productId),
                seller: product.seller,
                amount: product.price,
                status: 'paid',
                paymentIntentId: session.payment_intent || session.id,
                paymentDetails: {
                  sessionId: session.id,
                  method: 'stripe'
                }
              });
              
              console.log(`✅ Created new paid order:`, newOrder._id);
            } catch (err) {
              console.error(`Error creating new order:`, err);
            }
          }
        } catch (err) {
          console.error('Error processing single product order:', err);
        }
      }
    }
    
    // Return a 200 response to acknowledge receipt of the event
    res.status(200).json({ received: true });
  } catch (err) {
    console.error('⚠️ Webhook error:', err.message);
    // Still return 200 to prevent Stripe from retrying with the same signature
    res.status(200).json({ received: true, error: err.message });
  }
};

// Add both webhook endpoints with the same handler
app.post('/api/webhook', express.raw({ type: 'application/json' }), webhookHandler);
app.post('/api/orders/webhook', express.raw({ type: 'application/json' }), webhookHandler);

// IMPORTANT: JSON body parser comes AFTER the webhook routes
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Routes
app.use('/api/admin', adminRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/test', testRoutes);
app.use('/api/products', productRoutes);
app.use('/api/upload', uploadRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/cart', cartRoutes);
app.use('/api/reviews', reviewRoutes);

// In app.js, after your API routes
app.get('/purchase/success', (req, res) => {
  res.send(`
    <html>
      <head><title>Payment Successful</title></head>
      <body>
        <h1>Payment Successful!</h1>
        <p>Thank you for your purchase.</p>
        <p>You can now <a href="/api/orders/my-purchases">view your purchases</a>.</p>
      </body>
    </html>
  `);
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({
    success: false,
    message: 'Internal Server Error',
    error: process.env.NODE_ENV === 'development' ? err.message : null,
  });
});

// 404 Route not found
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: 'API endpoint not found',
  });
});

// Load environment variables
dotenv.config();

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

module.exports = app;