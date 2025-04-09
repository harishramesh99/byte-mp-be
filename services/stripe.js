// services/stripe.js
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);

class StripeService {
  constructor() {
    if (!process.env.STRIPE_SECRET_KEY) {
      throw new Error('Stripe secret key is not defined in environment variables');
    }
  }

  async createCheckoutSession(product, buyer, successUrl, cancelUrl) {
    try {
      // Validate inputs
      if (!product || !buyer) {
        throw new Error('Product or buyer information is missing');
      }

      // Validate required product properties
      const requiredProps = ['title', 'description', 'price', 'thumbnailUrl', '_id'];
      requiredProps.forEach(prop => {
        if (!product[prop]) {
          throw new Error(`Missing required product property: ${prop}`);
        }
      });

      const session = await stripe.checkout.sessions.create({
        payment_method_types: ['card'],
        line_items: [
          {
            price_data: {
              currency: 'usd',
              product_data: {
                name: product.title,
                description: product.description.substring(0, 255),
                images: product.thumbnailUrl ? [product.thumbnailUrl] : [],
              },
              unit_amount: Math.round(product.price * 100), // Convert to cents
            },
            quantity: 1,
          },
        ],
        mode: 'payment',
        success_url: successUrl,
        cancel_url: cancelUrl,
        client_reference_id: product._id.toString(),
        customer_email: buyer.email,
        metadata: {
          productId: product._id.toString(),
          buyerId: buyer._id.toString(),
          sellerId: product.seller.toString(),
        },
      });

      // Log session creation (be careful not to log sensitive information)
      console.log('Stripe Checkout Session Created:', {
        sessionId: session.id,
        productId: product._id,
        buyerId: buyer._id
      });

      return session;
    } catch (error) {
      console.error('Stripe Checkout Session Error:', {
        message: error.message,
        productId: product?._id,
        buyerId: buyer?._id
      });
      throw error;
    }
  }

  async handleWebhookEvent(event) {
    try {
      const { type, data } = event;

      switch (type) {
        case 'checkout.session.completed':
          return {
            type: 'payment_success',
            data: data.object,
          };
        
        case 'charge.refunded':
          return {
            type: 'payment_refunded',
            data: data.object,
          };
        
        default:
          console.warn(`Unhandled webhook event type: ${type}`);
          return {
            type: 'unhandled',
            data: null,
          };
      }
    } catch (error) {
      console.error('Webhook Event Handling Error:', error);
      throw error;
    }
  }
}

module.exports = new StripeService();