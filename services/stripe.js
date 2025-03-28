const stripeKey = "sk_test_51R74kHBHbI5AE7wUOTIbmBTeI4xQH8INqew27Z5SdaBkjkjKljkzx8MNqtCqfujxxJDvIyqjMJPUvbnViT2Zxmel00qPFY43CB";
console.log("Stripe key exists:", !!stripeKey);
console.log("Stripe key starts with:", stripeKey ? stripeKey.substring(0, 7) : "undefined");
const stripe = require('stripe')(stripeKey);

// Create a payment session using Stripe Checkout
exports.createCheckoutSession = async (product, buyer, successUrl, cancelUrl) => {
  try {
    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      line_items: [
        {
          price_data: {
            currency: 'usd',
            product_data: {
              name: product.title,
              description: product.description.substring(0, 255), // Limit description length
              images: [product.thumbnailUrl],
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

    return session;
  } catch (error) {
    throw new Error(`Error creating checkout session: ${error.message}`);
  }
};

// Process Stripe webhook events
exports.handleWebhookEvent = async (event) => {
  const { type, data } = event;

  switch (type) {
    case 'checkout.session.completed':
      // Payment was successful
      return {
        type: 'payment_success',
        data: data.object,
      };
    
    case 'charge.refunded':
      // Refund was processed
      return {
        type: 'payment_refunded',
        data: data.object,
      };
    
    default:
      // Unhandled event type
      return {
        type: 'unhandled',
        data: null,
      };
  }
};