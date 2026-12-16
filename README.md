# Byte Marketplace — Backend API

Byte Marketplace is a multi-vendor digital product marketplace backend built with Node.js, Express.js and MongoDB. It provides REST APIs for buyers, sellers and administrators to manage digital product listings, purchases, payments, downloads, reviews and marketplace operations.

## Features

### Buyers
- Account registration, login and profile management
- Browse digital products and view product details
- Add products to a shopping cart and checkout
- Complete payments through Stripe
- View purchase history and request download links
- Submit, update and delete eligible product reviews

### Sellers
- Seller onboarding and administrator approval
- Create, update and manage digital product listings
- Generate signed AWS S3 upload URLs for product files and thumbnails
- View sales history and customer reviews

### Administrators
- Approve or reject pending sellers
- View and manage users and product listings
- Flag products and toggle product status
- Access dashboard metrics, sales reports and product statistics

### Integrations
- Firebase Authentication and JWT-based authentication middleware
- Stripe Checkout and payment webhooks
- AWS S3 storage and signed URL generation
- ClamAV scanning service module
- Nodemailer email utilities
- Helmet, CORS and Morgan middleware

## Technology Stack

| Layer | Technology |
|---|---|
| Runtime | Node.js |
| API framework | Express.js |
| Database | MongoDB, Mongoose |
| Authentication | Firebase Admin SDK, JWT, bcrypt |
| Payments | Stripe |
| File storage | AWS S3 |
| File scanning | ClamAV / clamscan |
| Image processing | Sharp |
| Email | Nodemailer |
| Deployment configuration | AWS Elastic Beanstalk, AWS CodeBuild |
| Development tooling | Nodemon, ESLint, Jest, Supertest (dependencies) |

## Architecture

The application uses a modular, layered Express architecture. Routes define API endpoints and access rules; controllers handle marketplace operations; Mongoose models manage persistence; and service modules communicate with external providers.

```mermaid
flowchart TD
    Client["Buyer, seller and admin clients"] --> API["Express REST API"]
    API --> MW["Authentication and authorization"]
    API --> WH["Stripe webhook handler"]
    MW --> Controllers
    Controllers --> Models["Mongoose models"]
    Models --> DB[("MongoDB")]
    Controllers --> Services
    Services --> S3["AWS S3"]
    Services --> Stripe["Stripe"]
    MW --> Firebase["Firebase Auth"]
    Stripe --> WH
    WH --> Models
```

## Project Structure

```text
byte-mp-be/
├── .ebextensions/     # Elastic Beanstalk configuration
├── config/            # Firebase and AWS configuration
├── controllers/       # Marketplace business logic
├── middleware/        # Authentication and authorization
├── models/            # User, product, cart, order, review and notification models
├── routes/            # REST API route definitions
├── scripts/           # Maintenance scripts
├── services/          # S3, Stripe and virus scanning services
├── utils/             # Shared utilities
├── buildspec.yml      # AWS build configuration
├── package.json       # Dependencies and npm scripts
└── server.js          # Express application entry point
```

## Getting Started

### Prerequisites

- A supported Node.js release compatible with the project's dependencies
- npm
- MongoDB instance or MongoDB Atlas database
- Firebase project and server-side service account configuration
- AWS account and S3 buckets for digital products and thumbnails
- Stripe account and test API credentials

### Installation

```bash
git clone https://github.com/harishramesh99/byte-mp-be.git
cd byte-mp-be
npm ci
```

### Environment Configuration

Create a local `.env` file in the project root. The following example lists configuration names observed in the server and its Firebase, S3 and Stripe modules. Supply values from your own development accounts.

```dotenv
PORT=3000
NODE_ENV=development
MONGODB_URI=mongodb://localhost:27017/[project-name]

# Stripe
STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=

# AWS S3
AWS_REGION=
AWS_ACCESS_KEY_ID=
AWS_SECRET_ACCESS_KEY=
S3_BUCKET_NAME=
S3_BUCKET_TN=

# Firebase service account loading
SERVICE_ACCOUNT_URL=
AWS_S3_BUCKET=
AWS_S3_KEY=
```

Depending on the configured authentication, email and storage flows, additional environment variables may be needed. Review `config/`, `controllers/`, `middleware/`, `services/` and `utils/` before startup. `AWS_ENDPOINT` is also referenced in the S3 configuration for endpoint customization. Use development credentials and keep secrets out of source control.

### Run the Application

```bash
npm run dev
```

Run without Nodemon:

```bash
npm start
```

The default local base URL is `http://localhost:3000`.

Run linting:

```bash
npm run lint
```

## REST API Reference

Selected routes registered in the application:

| Method | Endpoint | Purpose |
|---|---|---|
| POST | /api/auth/register | Register a user |
| POST | /api/auth/login | Log in |
| POST | /api/auth/firebase/login | Authenticate through Firebase |
| GET | /api/auth/me | Get authenticated user profile |
| GET | /api/products | Browse products |
| GET | /api/products/:id | Get product details |
| POST | /api/products | Create a product (approved seller) |
| GET | /api/products/seller/my-products | View seller listings |
| PUT | /api/products/:id | Update a seller's product |
| DELETE | /api/products/:id | Delete a seller's product |
| POST | /api/upload/signed-url | Request signed product upload URL |
| POST | /api/upload/thumbnail-url | Request signed thumbnail upload URL |
| GET | /api/cart | View shopping cart |
| POST | /api/cart | Add a product to cart |
| DELETE | /api/cart/:productId | Remove a product from cart |
| POST | /api/cart/checkout | Create cart checkout session |
| POST | /api/orders/checkout | Create single-product checkout session |
| GET | /api/orders/my-purchases | View purchase history |
| GET | /api/orders/my-sales | View sales history |
| GET | /api/orders/:orderId/download | Request purchased product download link |
| POST | /api/webhook | Process Stripe webhook events |
| GET | /api/reviews/product/:productId | View product reviews |
| POST | /api/reviews | Create a product review |
| GET | /api/admin/pending-sellers | List pending seller applications |
| PUT | /api/admin/approve-seller/:sellerId | Approve a seller |
| PUT | /api/admin/reject-seller/:sellerId | Reject a seller |
| GET | /api/admin/dashboard-metrics | Retrieve dashboard metrics |
| GET | /api/admin/reports/sales | Retrieve sales reports |

For request bodies and additional endpoints, refer to the corresponding route and controller modules. Protected endpoints require authentication and the appropriate marketplace role.

### Example: Browse Products

```bash
curl http://localhost:3000/api/products
```

## Digital Purchase Workflow

1. A seller creates a listing and requests signed URLs for digital files and thumbnails.
2. A buyer browses product listings and initiates individual or cart-based checkout.
3. Stripe processes the payment and sends a webhook to the backend.
4. The backend processes payment events and updates order information in MongoDB.
5. The buyer retrieves purchase history and requests a download URL through the order API.

## Deployment

The repository includes Elastic Beanstalk configuration in `.ebextensions/` and a `buildspec.yml` for AWS build workflows. Configure the target environment with MongoDB, Firebase, AWS S3 and Stripe settings, update CORS origins for the deployed clients, and register the Stripe webhook endpoint with the correct signing secret.

Use test-mode payments and a non-production database when validating the deployment.

## Security Considerations

[For any user who want to fork and use this for project]

- Keep service account credentials, API keys and database credentials out of the repository.
- Use role-based authorization for seller and admin operations.
- Use signed URLs for controlled upload and download access.
- Validate Stripe webhook signatures and use separate test and production secrets.
- Review dependencies, access policies, file scanning behavior and configuration before production deployment.
- If any credentials have previously been committed, revoke or rotate them and remove the sensitive files from repository history.

## License

The package metadata declares the ISC license. Refer to the repository's license terms before redistribution.
