/**
 * SAP Commerce Cloud OCC API Integration
 *
 * This module provides functions to interact with the SAP Commerce Cloud
 * OCC (Omni Commerce Connect) REST API.
 */

import { HIDDEN_PRODUCT_TAG, TAGS } from "lib/constants";
import { ensureStartsWith } from "lib/utils";
import { cacheLife, cacheTag, revalidateTag } from "next/cache";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import {
  Cart,
  CartItem,
  Collection,
  Image,
  Menu,
  Money,
  OccCart,
  OccCartEntry,
  OccCartModification,
  OccCategoryHierarchy,
  OccCMSPage,
  OccError,
  OccImage,
  OccNavigationNode,
  OccPrice,
  OccProduct,
  OccProductSearchResult,
  OccTokenResponse,
  Page,
  Product,
  ProductOption,
  ProductVariant
} from "./types";

// =============================================================================
// Configuration
// =============================================================================

const baseUrl = process.env.SAP_COMMERCE_BASE_URL
  ? ensureStartsWith(process.env.SAP_COMMERCE_BASE_URL, "https://")
  : "";
const occPrefix = process.env.SAP_COMMERCE_OCC_PREFIX || "/occ/v2/";
const baseSiteId = process.env.SAP_COMMERCE_BASE_SITE_ID || "electronics-spa";
const productCatalog = process.env.SAP_COMMERCE_PRODUCT_CATALOG || "apparelProductCatalog";
const clientId = process.env.SAP_COMMERCE_CLIENT_ID || "";
const clientSecret = process.env.SAP_COMMERCE_CLIENT_SECRET || "";
const defaultCurrency = process.env.SAP_COMMERCE_DEFAULT_CURRENCY || "USD";
const defaultLanguage = process.env.SAP_COMMERCE_DEFAULT_LANGUAGE || "en";

// Cloudflare Access headers (for CF-protected instances)
const cfAccessClientId = process.env.CF_ACCESS_CLIENT_ID || "";
const cfAccessClientSecret = process.env.CF_ACCESS_CLIENT_SECRET || "";

// Default image dimensions (SAP Commerce doesn't always provide these)
const DEFAULT_IMAGE_WIDTH = 800;
const DEFAULT_IMAGE_HEIGHT = 800;

// Anonymous user prefix for guest carts
const ANONYMOUS_USER_ID = "anonymous";

// =============================================================================
// Token Management
// =============================================================================

let cachedToken: { token: string; expiresAt: number } | null = null;

/**
 * Get an OAuth2 access token for API requests.
 * Uses client credentials flow for server-to-server communication.
 */
async function getAccessToken(): Promise<string> {
  // Return cached token if still valid (with 60s buffer)
  if (cachedToken && cachedToken.expiresAt > Date.now() + 60000) {
    return cachedToken.token;
  }

  const tokenUrl = `${baseUrl}/authorizationserver/oauth/token`;

  const tokenHeaders: HeadersInit = {
    "Content-Type": "application/x-www-form-urlencoded",
  };

  // Add Cloudflare Access headers if configured
  if (cfAccessClientId && cfAccessClientSecret) {
    (tokenHeaders as Record<string, string>)["CF-Access-Client-Id"] =
      cfAccessClientId;
    (tokenHeaders as Record<string, string>)["CF-Access-Client-Secret"] =
      cfAccessClientSecret;
  }

  const response = await fetch(tokenUrl, {
    method: "POST",
    headers: tokenHeaders,
    body: new URLSearchParams({
      grant_type: "client_credentials",
      client_id: clientId,
      client_secret: clientSecret,
    }),
  });

  if (!response.ok) {
    throw new Error(`Failed to obtain access token: ${response.statusText}`);
  }

  const data: OccTokenResponse = await response.json();

  cachedToken = {
    token: data.access_token,
    expiresAt: Date.now() + data.expires_in * 1000,
  };

  return cachedToken.token;
}

// =============================================================================
// API Fetch Utility
// =============================================================================

interface SapFetchOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: Record<string, unknown>;
  headers?: HeadersInit;
  requiresAuth?: boolean;
}

/**
 * Make an authenticated request to the SAP Commerce OCC API.
 */
async function sapFetch<T>(
  endpoint: string,
  options: SapFetchOptions = {}
): Promise<T> {
  const { method = "GET", body, headers = {}, requiresAuth = true } = options;

  if (!baseUrl) {
    throw new Error("SAP_COMMERCE_BASE_URL environment variable is not set");
  }

  const url = `${baseUrl}${occPrefix}${baseSiteId}${endpoint}`;

  const requestHeaders: HeadersInit = {
    "Content-Type": "application/json",
    Accept: "application/json",
    ...headers,
  };

  // Add Cloudflare Access headers if configured
  if (cfAccessClientId && cfAccessClientSecret) {
    (requestHeaders as Record<string, string>)["CF-Access-Client-Id"] =
      cfAccessClientId;
    (requestHeaders as Record<string, string>)["CF-Access-Client-Secret"] =
      cfAccessClientSecret;
  }

  // Add authorization header if required
  if (requiresAuth && clientId && clientSecret) {
    const token = await getAccessToken();
    (requestHeaders as Record<string, string>)[
      "Authorization"
    ] = `Bearer ${token}`;
  }

  const response = await fetch(url, {
    method,
    headers: requestHeaders,
    ...(body && { body: JSON.stringify(body) }),
  });

  const contentType = response.headers.get('content-type') || '';

  // Handle errors
  if (!response.ok) {
    let errorMessage = `SAP Commerce API error: ${response.status} ${response.statusText}`;

    try {
      const errorData: OccError = await response.json();
      if (errorData.errors && errorData.errors.length > 0) {
        errorMessage = errorData.errors.map((e) => e.message).join(", ");
      }
    } catch {
      // Ignore JSON parse errors for error responses
    }

    throw new Error(errorMessage);
  }

  // Handle empty responses
  if (response.status === 204) {
    return {} as T;
  }

  // Check if response is actually JSON before parsing (e.g., Cloudflare Access blocking)
  if (!contentType.includes('application/json')) {
    throw new Error(
      `Expected JSON response but received ${contentType}. ` +
      `This may indicate Cloudflare Access is blocking the request. ` +
      `Verify CF_ACCESS_CLIENT_ID and CF_ACCESS_CLIENT_SECRET are valid.`
    );
  }

  return response.json();
}

// =============================================================================
// Data Transformation Utilities
// =============================================================================

/**
 * Strip HTML tags from a string (used for search result highlighting)
 */
function stripHtmlTags(str: string): string {
  return str.replace(/<[^>]*>/g, "");
}

/**
 * Convert SAP Commerce price to our Money type
 */
function reshapePrice(price: OccPrice | undefined): Money {
  return {
    amount: price?.value?.toString() || "0",
    currencyCode: price?.currencyIso || defaultCurrency,
  };
}

/**
 * Convert SAP Commerce image to our Image type
 * Uses the /api/media proxy to handle Cloudflare Access authentication
 */
function reshapeImage(image: OccImage, productName: string = ""): Image {
  // SAP Commerce returns relative URLs like /medias/...
  // We proxy these through our API to handle Cloudflare Access headers
  let imageUrl: string;
  
  if (image.url.startsWith("http")) {
    // If it's a full URL, extract the path and proxy it
    try {
      const url = new URL(image.url);
      imageUrl = `/api/media${url.pathname}${url.search}`;
    } catch {
      imageUrl = image.url;
    }
  } else {
    // Relative URL - proxy through our API
    imageUrl = `/api/media${image.url}`;
  }

  return {
    url: imageUrl,
    altText: image.altText || productName || "Product image",
    width: DEFAULT_IMAGE_WIDTH,
    height: DEFAULT_IMAGE_HEIGHT,
  };
}

/**
 * Convert SAP Commerce images array to our Image array
 */
function reshapeImages(images: OccImage[] = [], productName: string): Image[] {
  return images.map((img) => reshapeImage(img, productName));
}

/**
 * Get primary image from SAP Commerce images
 */
function getPrimaryImage(
  images: OccImage[] = [],
  productName: string
): Image | null {
  // Find PRIMARY image first, then fall back to first image
  const primaryImage = images.find(
    (img) => img.imageType === "PRIMARY" && img.format === "product"
  );
  const firstImage = primaryImage || images.find((img) => img.format === "product") || images[0];

  return firstImage ? reshapeImage(firstImage, productName) : null;
}

/**
 * Extract product options from SAP Commerce base options
 */
function extractOptions(product: OccProduct): ProductOption[] {
  const options: ProductOption[] = [];

  if (product.baseOptions && product.baseOptions.length > 0) {
    for (const baseOption of product.baseOptions) {
      const values = new Set<string>();

      // Get values from all variant options
      for (const option of baseOption.options) {
        if (option.variantOptionQualifiers) {
          for (const qualifier of option.variantOptionQualifiers) {
            values.add(qualifier.value);
          }
        }
      }

      if (values.size > 0) {
        options.push({
          id: baseOption.variantType,
          name: baseOption.variantType,
          values: Array.from(values),
        });
      }
    }
  }

  return options;
}

/**
 * Extract product variants from SAP Commerce variant options
 */
function extractVariants(product: OccProduct): ProductVariant[] {
  const variants: ProductVariant[] = [];

  // If product has variant options (configurable product)
  if (product.variantOptions && product.variantOptions.length > 0) {
    for (const variantOption of product.variantOptions) {
      const selectedOptions =
        variantOption.variantOptionQualifiers?.map((q) => ({
          name: q.qualifier,
          value: q.value,
        })) || [];

      variants.push({
        id: variantOption.code,
        title: selectedOptions.map((o) => o.value).join(" / ") || product.name,
        availableForSale:
          variantOption.stock?.stockLevelStatus !== "outOfStock",
        selectedOptions,
        price: reshapePrice(variantOption.priceData),
      });
    }
  }

  // If no variants, create a default variant from the product itself
  if (variants.length === 0) {
    variants.push({
      id: product.code,
      title: "Default",
      availableForSale: product.stock?.stockLevelStatus !== "outOfStock",
      selectedOptions: [],
      price: reshapePrice(product.price),
    });
  }

  return variants;
}

/**
 * Calculate price range from variants
 */
function calculatePriceRange(variants: ProductVariant[]): {
  minVariantPrice: Money;
  maxVariantPrice: Money;
} {
  const defaultPrice: Money = { amount: "0", currencyCode: defaultCurrency };
  
  if (variants.length === 0) {
    return { minVariantPrice: defaultPrice, maxVariantPrice: defaultPrice };
  }

  const firstVariant = variants[0];
  if (!firstVariant) {
    return { minVariantPrice: defaultPrice, maxVariantPrice: defaultPrice };
  }

  const prices = variants.map((v) => parseFloat(v.price.amount));
  const minPrice = Math.min(...prices);
  const maxPrice = Math.max(...prices);
  const currencyCode = firstVariant.price.currencyCode;

  return {
    minVariantPrice: { amount: minPrice.toString(), currencyCode },
    maxVariantPrice: { amount: maxPrice.toString(), currencyCode },
  };
}

/**
 * Convert SAP Commerce product to our Product type
 */
function reshapeProduct(
  product: OccProduct,
  filterHidden: boolean = true
): Product | undefined {
  // Filter hidden products if configured
  if (filterHidden && product.tags?.includes(HIDDEN_PRODUCT_TAG)) {
    return undefined;
  }

  const images = reshapeImages(product.images, product.name);
  const primaryImage = getPrimaryImage(product.images, product.name);
  const variants = extractVariants(product);
  const options = extractOptions(product);
  const priceRange = calculatePriceRange(variants);

  // Strip HTML tags from name (SAP search adds highlight tags)
  const cleanName = stripHtmlTags(product.name);

  return {
    id: product.code,
    handle: product.code.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
    availableForSale:
      product.purchasable !== false &&
      product.stock?.stockLevelStatus !== "outOfStock",
    title: cleanName,
    description: stripHtmlTags(product.summary || product.description || ""),
    descriptionHtml: product.description || product.summary || "",
    options,
    priceRange,
    variants,
    featuredImage: primaryImage || {
      url: "",
      altText: product.name,
      width: DEFAULT_IMAGE_WIDTH,
      height: DEFAULT_IMAGE_HEIGHT,
    },
    images,
    seo: {
      title: product.name,
      description: product.summary || product.description || "",
    },
    tags: product.tags || [],
    updatedAt: new Date().toISOString(), // SAP doesn't provide this in standard response
  };
}

/**
 * Convert SAP Commerce products array to our Product array
 */
function reshapeProducts(
  products: OccProduct[],
  filterHidden: boolean = true
): Product[] {
  const result: Product[] = [];

  for (const product of products) {
    const reshaped = reshapeProduct(product, filterHidden);
    if (reshaped) {
      result.push(reshaped);
    }
  }

  return result;
}

/**
 * Convert SAP Commerce category to our Collection type
 */
function reshapeCategory(category: OccCategoryHierarchy): Collection {
  return {
    handle: category.id.toLowerCase(),
    title: category.name,
    description: "", // SAP categories don't have descriptions by default
    seo: {
      title: category.name,
      description: `Browse ${category.name} products`,
    },
    path: `/search/${category.id.toLowerCase()}`,
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Convert SAP Commerce cart to our Cart type
 */
function reshapeCart(cart: OccCart): Cart {
  const lines: CartItem[] = (cart.entries || []).map((entry) =>
    reshapeCartEntry(entry)
  );

  return {
    id: cart.guid || cart.code,
    checkoutUrl: `/checkout`, // SAP checkout handled in-app or configured separately
    cost: {
      subtotalAmount: reshapePrice(cart.subTotal),
      totalAmount: reshapePrice(cart.totalPrice),
      totalTaxAmount: reshapePrice(cart.totalTax) || {
        amount: "0",
        currencyCode: defaultCurrency,
      },
    },
    lines,
    totalQuantity: cart.totalUnitCount || 0,
  };
}

/**
 * Convert SAP Commerce cart entry to our CartItem type
 */
function reshapeCartEntry(entry: OccCartEntry): CartItem {
  const product = entry.product;
  const primaryImage = product?.images
    ? getPrimaryImage(product.images, product.name)
    : null;

  return {
    id: entry.entryNumber?.toString(),
    quantity: entry.quantity,
    cost: {
      totalAmount: reshapePrice(entry.totalPrice),
    },
    merchandise: {
      id: product?.code || "",
      title: product?.name || "",
      selectedOptions: [], // Would need to extract from product if variant
      product: {
        id: product?.code || "",
        handle:
          product?.code?.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "",
        title: product?.name || "",
        featuredImage: primaryImage || {
          url: "",
          altText: product?.name || "",
          width: DEFAULT_IMAGE_WIDTH,
          height: DEFAULT_IMAGE_HEIGHT,
        },
      },
    },
  };
}

// =============================================================================
// Sort Key Mapping
// =============================================================================

type SortKey = "RELEVANCE" | "BEST_SELLING" | "CREATED_AT" | "PRICE";

/**
 * Map our sort keys to SAP Commerce sort codes
 */
function mapSortKey(sortKey?: string, reverse?: boolean): string {
  const key = (sortKey as SortKey) || "RELEVANCE";
  const direction = reverse ? "desc" : "asc";

  switch (key) {
    case "RELEVANCE":
      return "relevance";
    case "BEST_SELLING":
      return "topRated"; // SAP's equivalent for popular products
    case "CREATED_AT":
      return "name-asc"; // SAP doesn't have created date sort typically
    case "PRICE":
      return `price-${direction}`;
    default:
      return "relevance";
  }
}

// =============================================================================
// Cart ID Management
// =============================================================================

/**
 * Get cart ID and user info from cookies
 */
async function getCartInfo(): Promise<{
  cartId: string | undefined;
  userId: string;
  guid: string | undefined;
}> {
  const cookieStore = await cookies();
  const cartId = cookieStore.get("cartId")?.value;
  const cartGuid = cookieStore.get("cartGuid")?.value;

  return {
    cartId,
    userId: ANONYMOUS_USER_ID,
    guid: cartGuid,
  };
}

// =============================================================================
// Product API Functions
// =============================================================================

/**
 * Get a single product by handle (product code)
 */
export async function getProduct(
  handle: string
): Promise<Product | undefined> {
  "use cache";
  cacheTag(TAGS.products);
  cacheLife("days");

  if (!baseUrl) {
    console.log(`Skipping getProduct for '${handle}' - SAP Commerce not configured`);
    return undefined;
  }

  try {
    // SAP uses product codes, which may need to be mapped from handle
    const productCode = handle.toUpperCase().replace(/-/g, "_");

    const product = await sapFetch<OccProduct>(
      `/products/${encodeURIComponent(productCode)}?fields=FULL&lang=${defaultLanguage}&curr=${defaultCurrency}`,
      { requiresAuth: false }
    );

    return reshapeProduct(product, false);
  } catch (error) {
    console.error(`Error fetching product '${handle}':`, error);
    return undefined;
  }
}

/**
 * Search/list products with optional query and sorting
 */
export async function getProducts({
  query,
  reverse,
  sortKey,
}: {
  query?: string;
  reverse?: boolean;
  sortKey?: string;
}): Promise<Product[]> {
  "use cache";
  cacheTag(TAGS.products);
  cacheLife("days");

  if (!baseUrl) {
    console.log("Skipping getProducts - SAP Commerce not configured");
    return [];
  }

  try {
    const sort = mapSortKey(sortKey, reverse);
    const searchQuery = query ? encodeURIComponent(query) : "*";

    const result = await sapFetch<OccProductSearchResult>(
      `/products/search?query=${searchQuery}&fields=products(FULL),pagination,sorts&sort=${sort}&pageSize=100&lang=${defaultLanguage}&curr=${defaultCurrency}`,
      { requiresAuth: false }
    );

    return reshapeProducts(result.products || []);
  } catch (error) {
    console.error("Error fetching products:", error);
    return [];
  }
}

/**
 * Get product recommendations for a given product
 */
export async function getProductRecommendations(
  productId: string
): Promise<Product[]> {
  "use cache";
  cacheTag(TAGS.products);
  cacheLife("days");

  if (!baseUrl) {
    return [];
  }

  try {
    // SAP Commerce provides product references for related products
    const productCode = productId.toUpperCase().replace(/-/g, "_");

    const result = await sapFetch<{ references?: Array<{ target: OccProduct }> }>(
      `/products/${encodeURIComponent(productCode)}/references?referenceType=SIMILAR&fields=FULL&pageSize=10&lang=${defaultLanguage}&curr=${defaultCurrency}`,
      { requiresAuth: false }
    );

    const products = result.references?.map((ref) => ref.target) || [];
    return reshapeProducts(products);
  } catch (error) {
    console.error(`Error fetching recommendations for '${productId}':`, error);
    return [];
  }
}

// =============================================================================
// Collection/Category API Functions
// =============================================================================

/**
 * Get a single collection (category) by handle
 */
export async function getCollection(
  handle: string
): Promise<Collection | undefined> {
  "use cache";
  cacheTag(TAGS.collections);
  cacheLife("days");

  if (!baseUrl) {
    return undefined;
  }

  try {
    // SAP Commerce category IDs are lowercase
    const categoryId = handle.toLowerCase();

    const category = await sapFetch<OccCategoryHierarchy>(
      `/catalogs/${productCatalog}/Online/categories/${encodeURIComponent(categoryId)}?lang=${defaultLanguage}`,
      { requiresAuth: false }
    );

    return reshapeCategory(category);
  } catch (error) {
    console.error(`Error fetching collection '${handle}':`, error);
    return undefined;
  }
}

/**
 * Get products in a collection (category)
 */
export async function getCollectionProducts({
  collection,
  reverse,
  sortKey,
}: {
  collection: string;
  reverse?: boolean;
  sortKey?: string;
}): Promise<Product[]> {
  "use cache";
  cacheTag(TAGS.collections, TAGS.products);
  cacheLife("days");

  if (!baseUrl) {
    console.log(`Skipping getCollectionProducts for '${collection}' - SAP Commerce not configured`);
    return [];
  }

  try {
    const sort = mapSortKey(sortKey, reverse);
    // SAP Commerce category IDs are lowercase, remove hyphens for some categories
    const categoryId = collection.toLowerCase();
    const normalizedId = categoryId.replace(/-/g, ""); // t-shirts -> tshirts

    // Try category facet first
    let result = await sapFetch<OccProductSearchResult>(
      `/products/search?query=:${sort}:category:${encodeURIComponent(categoryId)}&fields=products(FULL),pagination&pageSize=100&lang=${defaultLanguage}&curr=${defaultCurrency}`,
      { requiresAuth: false }
    );

    // If no results, try with normalized ID (without hyphens)
    if (!result.products?.length && normalizedId !== categoryId) {
      result = await sapFetch<OccProductSearchResult>(
        `/products/search?query=:${sort}:category:${encodeURIComponent(normalizedId)}&fields=products(FULL),pagination&pageSize=100&lang=${defaultLanguage}&curr=${defaultCurrency}`,
        { requiresAuth: false }
      );
    }

    // If still no results, try collection facet (SAP uses both)
    if (!result.products?.length) {
      result = await sapFetch<OccProductSearchResult>(
        `/products/search?query=:${sort}:collection:${encodeURIComponent(categoryId)}&fields=products(FULL),pagination&pageSize=100&lang=${defaultLanguage}&curr=${defaultCurrency}`,
        { requiresAuth: false }
      );
    }

    return reshapeProducts(result.products || []);
  } catch (error) {
    console.error(`Error fetching products for collection '${collection}':`, error);
    return [];
  }
}

/**
 * Get all collections (categories)
 */
export async function getCollections(): Promise<Collection[]> {
  "use cache";
  cacheTag(TAGS.collections);
  cacheLife("days");

  // Always include "All" collection
  const allCollection: Collection = {
    handle: "",
    title: "All",
    description: "All products",
    seo: {
      title: "All",
      description: "All products",
    },
    path: "/search",
    updatedAt: new Date().toISOString(),
  };

  if (!baseUrl) {
    console.log("Skipping getCollections - SAP Commerce not configured");
    return [allCollection];
  }

  try {
    // Get category hierarchy from catalog
    const catalog = await sapFetch<{
      catalogs?: Array<{
        catalogVersions?: Array<{
          categories?: OccCategoryHierarchy[];
        }>;
      }>;
    }>(`/catalogs?fields=FULL&lang=${defaultLanguage}`, { requiresAuth: false });

    const categories: Collection[] = [];
    const seenIds = new Set<string>();

    // Extract categories with limited depth to avoid overwhelming sidebar
    const extractCategories = (cats: OccCategoryHierarchy[] = [], depth = 0) => {
      for (const cat of cats) {
        // Filter out hidden categories and duplicates
        const catId = cat.id.toLowerCase();
        if (!catId.startsWith("hidden") && !seenIds.has(catId)) {
          seenIds.add(catId);
          categories.push(reshapeCategory(cat));
        }
        // Only go one level deep for subcategories to keep list manageable
        if (cat.subcategories && depth < 1) {
          extractCategories(cat.subcategories, depth + 1);
        }
      }
    };

    for (const catalogItem of catalog.catalogs || []) {
      for (const version of catalogItem.catalogVersions || []) {
        extractCategories(version.categories);
      }
    }

    return [allCollection, ...categories];
  } catch (error) {
    console.error("Error fetching collections:", error);
    return [allCollection];
  }
}

// =============================================================================
// Cart API Functions
// =============================================================================

/**
 * Create a new cart
 */
export async function createCart(): Promise<Cart> {
  const result = await sapFetch<OccCart>(
    `/users/${ANONYMOUS_USER_ID}/carts?fields=FULL&lang=${defaultLanguage}&curr=${defaultCurrency}`,
    {
      method: "POST",
      requiresAuth: false,
    }
  );

  return reshapeCart(result);
}

/**
 * Get the current cart
 */
export async function getCart(): Promise<Cart | undefined> {
  "use cache: private";
  cacheTag(TAGS.cart);
  cacheLife("seconds");

  const { cartId, guid } = await getCartInfo();
  const cartIdentifier = guid || cartId;

  if (!cartIdentifier) {
    return undefined;
  }

  try {
    const cart = await sapFetch<OccCart>(
      `/users/${ANONYMOUS_USER_ID}/carts/${encodeURIComponent(cartIdentifier)}?fields=FULL&lang=${defaultLanguage}&curr=${defaultCurrency}`,
      { requiresAuth: false }
    );

    return reshapeCart(cart);
  } catch (error) {
    console.error("Error fetching cart:", error);
    return undefined;
  }
}

/**
 * Add items to cart
 */
export async function addToCart(
  lines: { merchandiseId: string; quantity: number }[]
): Promise<Cart> {
  const { cartId, guid } = await getCartInfo();
  const cartIdentifier = guid || cartId;

  if (!cartIdentifier) {
    throw new Error("No cart found");
  }

  // SAP Commerce adds items one at a time
  for (const line of lines) {
    await sapFetch<OccCartModification>(
      `/users/${ANONYMOUS_USER_ID}/carts/${encodeURIComponent(cartIdentifier)}/entries?lang=${defaultLanguage}&curr=${defaultCurrency}`,
      {
        method: "POST",
        body: {
          product: { code: line.merchandiseId },
          quantity: line.quantity,
        },
        requiresAuth: false,
      }
    );
  }

  // Fetch and return updated cart
  const cart = await sapFetch<OccCart>(
    `/users/${ANONYMOUS_USER_ID}/carts/${encodeURIComponent(cartIdentifier)}?fields=FULL&lang=${defaultLanguage}&curr=${defaultCurrency}`,
    { requiresAuth: false }
  );

  return reshapeCart(cart);
}

/**
 * Update cart item quantities
 */
export async function updateCart(
  lines: { id: string; merchandiseId: string; quantity: number }[]
): Promise<Cart> {
  const { cartId, guid } = await getCartInfo();
  const cartIdentifier = guid || cartId;

  if (!cartIdentifier) {
    throw new Error("No cart found");
  }

  for (const line of lines) {
    await sapFetch<OccCartModification>(
      `/users/${ANONYMOUS_USER_ID}/carts/${encodeURIComponent(cartIdentifier)}/entries/${line.id}?lang=${defaultLanguage}&curr=${defaultCurrency}`,
      {
        method: "PATCH",
        body: {
          quantity: line.quantity,
        },
        requiresAuth: false,
      }
    );
  }

  // Fetch and return updated cart
  const cart = await sapFetch<OccCart>(
    `/users/${ANONYMOUS_USER_ID}/carts/${encodeURIComponent(cartIdentifier)}?fields=FULL&lang=${defaultLanguage}&curr=${defaultCurrency}`,
    { requiresAuth: false }
  );

  return reshapeCart(cart);
}

/**
 * Remove items from cart
 */
export async function removeFromCart(lineIds: string[]): Promise<Cart> {
  const { cartId, guid } = await getCartInfo();
  const cartIdentifier = guid || cartId;

  if (!cartIdentifier) {
    throw new Error("No cart found");
  }

  for (const entryNumber of lineIds) {
    await sapFetch<void>(
      `/users/${ANONYMOUS_USER_ID}/carts/${encodeURIComponent(cartIdentifier)}/entries/${entryNumber}?lang=${defaultLanguage}&curr=${defaultCurrency}`,
      {
        method: "DELETE",
        requiresAuth: false,
      }
    );
  }

  // Fetch and return updated cart
  const cart = await sapFetch<OccCart>(
    `/users/${ANONYMOUS_USER_ID}/carts/${encodeURIComponent(cartIdentifier)}?fields=FULL&lang=${defaultLanguage}&curr=${defaultCurrency}`,
    { requiresAuth: false }
  );

  return reshapeCart(cart);
}

// =============================================================================
// Menu/Navigation API Functions
// =============================================================================

/**
 * Get navigation menu
 */
export async function getMenu(handle: string): Promise<Menu[]> {
  "use cache";
  cacheTag(TAGS.collections);
  cacheLife("days");

  if (!baseUrl) {
    console.log(`Skipping getMenu for '${handle}' - SAP Commerce not configured`);
    return [];
  }

  try {
    // SAP Commerce uses CMS navigation nodes
    // The handle would map to a navigation component ID
    const result = await sapFetch<{ navigationNode?: OccNavigationNode }>(
      `/cms/components/${encodeURIComponent(handle)}?fields=FULL&lang=${defaultLanguage}`,
      { requiresAuth: false }
    );

    const menu: Menu[] = [];

    // Extract category slug from navigation node UID
    // e.g., "SnowNavigationNode" → "snow", "StreetWearNavigationNode" → "streetwear"
    const extractCategoryFromUid = (uid: string | undefined): string | null => {
      if (!uid) return null;
      // Remove common suffixes like "NavigationNode", "NavNode", "Node"
      const match = uid.match(/^(.+?)(?:Navigation)?(?:Nav)?Node$/i);
      if (match && match[1]) {
        // Convert CamelCase to lowercase
        return match[1].replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase();
      }
      return uid.toLowerCase();
    };

    // Extract title from node - try title first, then name, then derive from UID
    const extractTitle = (node: OccNavigationNode): string | null => {
      if (node.title) return node.title;
      if (node.name) return node.name;
      // Derive from UID: "SnowNavigationNode" → "Snow"
      if (!node.uid) return null;
      const match = node.uid.match(/^(.+?)(?:Navigation)?(?:Nav)?Node$/i);
      if (match && match[1]) {
        // Add spaces before capitals and capitalize first letter
        return match[1].replace(/([a-z])([A-Z])/g, '$1 $2');
      }
      return null;
    };

    const extractMenuItems = (node: OccNavigationNode, isTopLevel = false) => {
      // For category navigation, extract from first-level children of root
      if (node.entries?.length) {
        const entry = node.entries[0];
        const title = extractTitle(node);
        
        if (title && entry) {
          // Check if entry has a direct URL
          if (entry.url) {
            menu.push({ title, path: entry.url });
          } else {
            // Derive category path from node UID
            const category = extractCategoryFromUid(node.uid);
            if (category) {
              menu.push({
                title,
                path: `/search/${category}`,
              });
            }
          }
        }
      }

      // Only process first-level children (don't go too deep)
      if (isTopLevel && node.children) {
        for (const child of node.children) {
          extractMenuItems(child, false);
        }
      }
    };

    if (result.navigationNode) {
      // Start from root, process its children
      extractMenuItems(result.navigationNode, true);
    }

    return menu;
  } catch (error) {
    console.error(`Error fetching menu '${handle}':`, error);

    // Return fallback menu from collections
    try {
      const collections = await getCollections();
      return collections
        .filter((c) => c.handle)
        .slice(0, 5)
        .map((c) => ({
          title: c.title,
          path: c.path,
        }));
    } catch {
      return [];
    }
  }
}

// =============================================================================
// CMS Page API Functions
// =============================================================================

/**
 * Get a CMS page by handle
 */
export async function getPage(handle: string): Promise<Page> {
  if (!baseUrl) {
    return {
      id: handle,
      title: handle,
      handle,
      body: "",
      bodySummary: "",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  }

  try {
    const page = await sapFetch<OccCMSPage>(
      `/cms/pages?pageType=ContentPage&pageLabelOrId=${encodeURIComponent(handle)}&fields=FULL&lang=${defaultLanguage}`,
      { requiresAuth: false }
    );

    // Extract content from page components
    let body = "";
    let title = page.title || handle;

    if (page.contentSlots?.contentSlot) {
      for (const slot of page.contentSlots.contentSlot) {
        for (const component of slot.components.component) {
          if (component.content) {
            body += component.content;
          }
        }
      }
    }

    return {
      id: page.uid,
      title,
      handle,
      body,
      bodySummary: body.substring(0, 200),
      seo: {
        title,
        description: page.description || "",
      },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    console.error(`Error fetching page '${handle}':`, error);
    return {
      id: handle,
      title: handle,
      handle,
      body: "",
      bodySummary: "",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  }
}

/**
 * Get all CMS pages
 */
export async function getPages(): Promise<Page[]> {
  if (!baseUrl) {
    return [];
  }

  try {
    const result = await sapFetch<{ pages?: OccCMSPage[] }>(
      `/cms/pages?pageType=ContentPage&fields=FULL&lang=${defaultLanguage}`,
      { requiresAuth: false }
    );

    return (result.pages || []).map((page) => ({
      id: page.uid,
      title: page.title || page.name || page.uid,
      handle: page.label || page.uid.toLowerCase(),
      body: "",
      bodySummary: page.description || "",
      seo: {
        title: page.title || page.name || "",
        description: page.description || "",
      },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }));
  } catch (error) {
    console.error("Error fetching pages:", error);
    return [];
  }
}

// =============================================================================
// Revalidation Webhook Handler
// =============================================================================

/**
 * Handle revalidation webhooks from SAP Commerce
 */
export async function revalidate(req: NextRequest): Promise<NextResponse> {
  // SAP Commerce can send webhooks for product/catalog updates
  // This handler processes those and revalidates the cache

  const secret = req.nextUrl.searchParams.get("secret");

  if (!secret || secret !== process.env.SAP_COMMERCE_REVALIDATION_SECRET) {
    console.error("Invalid revalidation secret.");
    return NextResponse.json({ status: 401 });
  }

  try {
    const body = await req.json();
    const eventType = body.eventType || body.type || "";

    const isProductUpdate =
      eventType.includes("product") ||
      eventType.includes("PRODUCT") ||
      eventType.includes("item");
    const isCategoryUpdate =
      eventType.includes("category") ||
      eventType.includes("CATEGORY") ||
      eventType.includes("catalog");

    if (isProductUpdate) {
      revalidateTag(TAGS.products, "seconds");
    }

    if (isCategoryUpdate) {
      revalidateTag(TAGS.collections, "seconds");
    }

    return NextResponse.json({
      status: 200,
      revalidated: true,
      now: Date.now(),
    });
  } catch (error) {
    console.error("Error processing revalidation:", error);
    return NextResponse.json({ status: 500 });
  }
}
