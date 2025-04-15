
const dotenv = require('dotenv');
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');

require('dotenv').config();
// Import routes (we'll create these later)


// Load environment variables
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



  app.post('/api/orders/webhook', 
    express.raw({ type: 'application/json' }), 
    (req, res, next) => {
      console.log("Webhook received");
      const signature = req.headers['stripe-signature'];
      const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
      
      try {
        const event = stripe.webhooks.constructEvent(
          req.body,
          signature,
          process.env.STRIPE_WEBHOOK_SECRET
        );
        
        console.log("Event type:", event.type);
        
        // Handle the checkout.session.completed event
        if (event.type === 'checkout.session.completed') {
          const session = event.data.object;
          const Order = require('./models/order');
          
          // Update order using metadata
          if (session.metadata && session.metadata.productId && session.metadata.buyerId) {
            Order.findOneAndUpdate(
              { 
                product: session.metadata.productId, 
                buyer: session.metadata.buyerId,
                status: 'pending'
              },
              { 
                status: 'paid',
                updatedAt: Date.now()
              },
              { new: true }
            ).then(updated => {
              console.log('Updated order:', updated ? updated._id : 'none found');
            }).catch(err => {
              console.error('Error updating order:', err);
            });
          }
        }
        
        res.status(200).json({ received: true });
      } catch (err) {
        console.error('Webhook error:', err.message);
        res.status(400).send(`Webhook Error: ${err.message}`);
      }
    }
  );

// Middleware
// CORS configuration
app.use(cors({
  origin: [
    'http://localhost:5173', 
    'http://localhost:3000',
    'https://byte-mp-fe.vercel.app',  // Remove trailing slash
    'https://op3u1044ch.execute-api.us-east-1.amazonaws.com/prod',
    'https://onk.bytesma.com',  // Add https://
    'https://api.bytesma.com',
       // Add https://
  ],
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true  // Add this if you're using cookies/authentication
}));
app.options('*', cors());

app.use(helmet());
app.use(morgan('dev'));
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