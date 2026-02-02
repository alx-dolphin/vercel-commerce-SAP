# Next.js Commerce for SAP Commerce Cloud

A high-performance, server-rendered Next.js App Router ecommerce application integrated with SAP Commerce Cloud (formerly SAP Hybris).

This template uses React Server Components, Server Actions, `Suspense`, `useOptimistic`, and more, providing a modern alternative to the Angular-based Spartacus storefront.

## Overview

This project adapts Vercel's Next.js Commerce template to work with SAP Commerce Cloud's OCC (Omni Commerce Connect) REST API.

### Key Features

- **Next.js 15** with App Router and React Server Components
- **SAP Commerce OCC API** integration for products, categories, cart, and CMS
- **Optimistic UI updates** for cart operations
- **Server-side rendering (SSR)** and **Static Site Generation (SSG)** support
- **Edge-ready** deployment on Vercel

## Architecture

```
lib/sap-commerce/
├── index.ts     # Main API functions (getProduct, getCart, etc.)
└── types.ts     # TypeScript types for SAP OCC responses
```

The integration provides the following core functions:

- `getProduct(handle)` - Fetch a single product
- `getProducts({query, sortKey, reverse})` - Search/list products
- `getCollections()` - Get all categories
- `getCollectionProducts({collection, sortKey, reverse})` - Get products in a category
- `createCart()` - Create a new cart
- `addToCart(lines)` - Add items to cart
- `updateCart(lines)` - Update cart quantities
- `removeFromCart(lineIds)` - Remove items from cart
- `getMenu(handle)` - Get navigation menu from CMS
- `getPage(handle)` - Get CMS page content

## Configuration

### Environment Variables

Create a `.env.local` file with the following variables:

```bash
# Site Configuration
COMPANY_NAME="Your Company"
SITE_NAME="SAP Commerce Storefront"

# SAP Commerce Cloud Configuration
SAP_COMMERCE_BASE_URL="https://api.your-sap-commerce.com"
SAP_COMMERCE_BASE_SITE_ID="electronics-spa"

# OAuth2 Client Credentials (optional - for authenticated API access)
SAP_COMMERCE_CLIENT_ID=""
SAP_COMMERCE_CLIENT_SECRET=""

# Default language and currency
SAP_COMMERCE_DEFAULT_LANGUAGE="en"
SAP_COMMERCE_DEFAULT_CURRENCY="USD"

# Revalidation secret for cache invalidation webhooks
SAP_COMMERCE_REVALIDATION_SECRET=""
```

### SAP Commerce Cloud Requirements

1. **OCC API enabled** on your SAP Commerce Cloud instance
2. **CORS configured** to allow requests from your Vercel domain
3. **Anonymous checkout** enabled for guest cart functionality
4. **OAuth2 client credentials** (optional, for authenticated operations)

## Running Locally

1. Install dependencies:
   ```bash
   pnpm install
   ```

2. Create `.env.local` with your SAP Commerce configuration

3. Start the development server:
   ```bash
   pnpm dev
   ```

4. Open [http://localhost:3000](http://localhost:3000)

## SAP Commerce Data Mapping

### Products

| SAP Commerce (OCC) | This Template |
|-------------------|---------------|
| `code` | `id`, `handle` |
| `name` | `title` |
| `description` / `summary` | `description`, `descriptionHtml` |
| `price` | `priceRange` |
| `stock.stockLevelStatus` | `availableForSale` |
| `images` | `images`, `featuredImage` |
| `variantOptions` | `variants` |
| `baseOptions` | `options` |

### Categories → Collections

| SAP Commerce (OCC) | This Template |
|-------------------|---------------|
| `categories` | `collections` |
| `category.code` | `collection.handle` |
| `category.name` | `collection.title` |

### Cart

| SAP Commerce (OCC) | This Template |
|-------------------|---------------|
| `cart.guid` / `cart.code` | `cart.id` |
| `cart.entries` | `cart.lines` |
| `cart.totalPrice` | `cart.cost.totalAmount` |
| `entry.entryNumber` | `cartItem.id` |
| `entry.product.code` | `cartItem.merchandise.id` |

## Checkout Integration

SAP Commerce Cloud handles checkout using its own APIs. You'll need to implement the checkout flow using SAP's checkout APIs:

1. **Delivery Address** - `POST /users/{userId}/carts/{cartId}/addresses/delivery`
2. **Delivery Mode** - `PUT /users/{userId}/carts/{cartId}/deliverymode`
3. **Payment Details** - `POST /users/{userId}/carts/{cartId}/paymentdetails`
4. **Place Order** - `POST /users/{userId}/orders`

A placeholder checkout page is provided at `/checkout` that displays the cart summary.

## Caching Strategy

The integration uses Next.js caching with the following strategy:

- **Products/Collections**: Cached for days (`cacheLife("days")`)
- **Cart**: Private cache, seconds (`cacheLife("seconds")`)
- **Cache Tags**: `products`, `collections`, `cart`

### Webhook Revalidation

Set up webhooks in SAP Commerce to call `/api/revalidate?secret=YOUR_SECRET` when products or categories change.

## Deployment

### Deploy to Vercel

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/your-org/vercel-commerce-sap)

1. Connect your repository to Vercel
2. Add environment variables in Vercel project settings
3. Deploy!

### SSR/SSG/ISR

This template supports all Next.js rendering modes:

- **SSR** - Default for dynamic pages (cart, checkout)
- **SSG** - For static pages (products, collections) with revalidation
- **ISR** - Incremental Static Regeneration via cache tags and webhooks

## Customization

### Adding New API Endpoints

Extend `lib/sap-commerce/index.ts` with additional OCC API calls:

```typescript
export async function getProductReviews(productCode: string) {
  const result = await sapFetch<OccReviewList>(
    `/products/${productCode}/reviews?fields=FULL`
  );
  return result.reviews;
}
```

### Custom Product Attributes

SAP Commerce uses Classifications for custom attributes. Access them via `product.classifications`:

```typescript
const color = product.classifications
  ?.find(c => c.code === 'color')
  ?.features?.[0]?.featureValues?.[0]?.value;
```

## Migrating from Spartacus

This template provides a modern alternative to the Angular-based Spartacus storefront:

| Spartacus | This Template |
|-----------|---------------|
| Angular | React/Next.js |
| NgRx | React Server Components + useOptimistic |
| Angular SSR | Next.js SSR/SSG/ISR |
| SCSS | Tailwind CSS |

## Contributing

Contributions are welcome! Please read our contributing guidelines before submitting PRs.

## License

[MIT License](./license.md)

---

Based on [Vercel Commerce](https://github.com/vercel/commerce) by Vercel.
