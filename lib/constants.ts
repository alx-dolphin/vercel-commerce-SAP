export type SortFilterItem = {
  title: string;
  slug: string | null;
  sortKey: "RELEVANCE" | "BEST_SELLING" | "CREATED_AT" | "PRICE";
  reverse: boolean;
};

export const defaultSort: SortFilterItem = {
  title: "Relevance",
  slug: null,
  sortKey: "RELEVANCE",
  reverse: false,
};

export const sorting: SortFilterItem[] = [
  defaultSort,
  {
    title: "Trending",
    slug: "trending-desc",
    sortKey: "BEST_SELLING",
    reverse: false,
  }, // asc
  {
    title: "Latest arrivals",
    slug: "latest-desc",
    sortKey: "CREATED_AT",
    reverse: true,
  },
  {
    title: "Price: Low to high",
    slug: "price-asc",
    sortKey: "PRICE",
    reverse: false,
  }, // asc
  {
    title: "Price: High to low",
    slug: "price-desc",
    sortKey: "PRICE",
    reverse: true,
  },
];

export const TAGS = {
  collections: "collections",
  products: "products",
  cart: "cart",
};

export const HIDDEN_PRODUCT_TAG = "nextjs-frontend-hidden";
export const DEFAULT_OPTION = "Default Title";

// SAP Commerce Cloud OCC API configuration
export const SAP_OCC_API_VERSION = "v2";

// SAP Commerce sort codes mapping
export const SAP_SORT_CODES = {
  RELEVANCE: "relevance",
  BEST_SELLING: "topRated",
  CREATED_AT: "name-asc",
  PRICE_ASC: "price-asc",
  PRICE_DESC: "price-desc",
} as const;

// SAP Commerce default field configurations
export const SAP_PRODUCT_FIELDS = "FULL";
export const SAP_CART_FIELDS = "FULL";
