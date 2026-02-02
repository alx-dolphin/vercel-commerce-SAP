/**
 * SAP Commerce Cloud OCC API Types
 * These types represent the raw OCC API responses and the transformed types
 * used by the storefront components.
 */

// =============================================================================
// Shared Types (Used by components - same as before for compatibility)
// =============================================================================

export type Maybe<T> = T | null;

export type Cart = {
  id: string | undefined;
  checkoutUrl: string;
  cost: {
    subtotalAmount: Money;
    totalAmount: Money;
    totalTaxAmount: Money;
  };
  lines: CartItem[];
  totalQuantity: number;
};

export type CartProduct = {
  id: string;
  handle: string;
  title: string;
  featuredImage: Image;
};

export type CartItem = {
  id: string | undefined;
  quantity: number;
  cost: {
    totalAmount: Money;
  };
  merchandise: {
    id: string;
    title: string;
    selectedOptions: {
      name: string;
      value: string;
    }[];
    product: CartProduct;
  };
};

export type Collection = {
  handle: string;
  title: string;
  description: string;
  seo: SEO;
  updatedAt: string;
  path: string;
};

export type Image = {
  url: string;
  altText: string;
  width: number;
  height: number;
};

export type Menu = {
  title: string;
  path: string;
};

export type Money = {
  amount: string;
  currencyCode: string;
};

export type Page = {
  id: string;
  title: string;
  handle: string;
  body: string;
  bodySummary: string;
  seo?: SEO;
  createdAt: string;
  updatedAt: string;
};

export type Product = {
  id: string;
  handle: string;
  availableForSale: boolean;
  title: string;
  description: string;
  descriptionHtml: string;
  options: ProductOption[];
  priceRange: {
    maxVariantPrice: Money;
    minVariantPrice: Money;
  };
  variants: ProductVariant[];
  featuredImage: Image;
  images: Image[];
  seo: SEO;
  tags: string[];
  updatedAt: string;
};

export type ProductOption = {
  id: string;
  name: string;
  values: string[];
};

export type ProductVariant = {
  id: string;
  title: string;
  availableForSale: boolean;
  selectedOptions: {
    name: string;
    value: string;
  }[];
  price: Money;
};

export type SEO = {
  title: string;
  description: string;
};

// =============================================================================
// SAP Commerce OCC API Response Types
// =============================================================================

/**
 * OCC Price type
 */
export type OccPrice = {
  currencyIso: string;
  value: number;
  formattedValue?: string;
  priceType?: "BUY" | "FROM";
};

/**
 * OCC Image type
 */
export type OccImage = {
  url: string;
  altText?: string;
  format?: "zoom" | "product" | "thumbnail" | "cartIcon";
  imageType?: "PRIMARY" | "GALLERY";
  galleryIndex?: number;
};

/**
 * OCC Stock type
 */
export type OccStock = {
  stockLevel?: number;
  stockLevelStatus: "inStock" | "outOfStock" | "lowStock";
};

/**
 * OCC Category type
 */
export type OccCategory = {
  code: string;
  name: string;
  url?: string;
  description?: string;
  image?: OccImage;
};

/**
 * OCC Variant Option type (for configurable products)
 */
export type OccVariantOption = {
  code: string;
  priceData?: OccPrice;
  stock?: OccStock;
  url?: string;
  variantOptionQualifiers?: OccVariantOptionQualifier[];
};

export type OccVariantOptionQualifier = {
  name: string;
  qualifier: string;
  value: string;
  image?: OccImage;
};

/**
 * OCC Base Option type (for variant selection)
 */
export type OccBaseOption = {
  selected: OccVariantOption;
  options: OccVariantOption[];
  variantType: string;
};

/**
 * OCC Classification type (product attributes)
 */
export type OccClassification = {
  code: string;
  name: string;
  features?: OccFeature[];
};

export type OccFeature = {
  code: string;
  name: string;
  featureUnit?: {
    name: string;
    symbol: string;
    unitType: string;
  };
  featureValues?: {
    value: string;
  }[];
};

/**
 * OCC Product type - main product response from SAP Commerce
 */
export type OccProduct = {
  code: string;
  name: string;
  url?: string;
  description?: string;
  summary?: string;
  manufacturer?: string;
  averageRating?: number;
  numberOfReviews?: number;
  purchasable?: boolean;
  stock?: OccStock;
  price?: OccPrice;
  priceRange?: {
    minPrice?: OccPrice;
    maxPrice?: OccPrice;
  };
  images?: OccImage[];
  categories?: OccCategory[];
  baseOptions?: OccBaseOption[];
  variantOptions?: OccVariantOption[];
  baseProduct?: string;
  classifications?: OccClassification[];
  potentialPromotions?: OccPromotion[];
  multidimensional?: boolean;
  configurable?: boolean;
  configuratorType?: string;
  tags?: string[];
};

export type OccPromotion = {
  code: string;
  title?: string;
  description?: string;
  promotionType?: string;
};

/**
 * OCC Product Search Result
 */
export type OccProductSearchResult = {
  products: OccProduct[];
  pagination: OccPagination;
  sorts: OccSort[];
  currentQuery?: {
    query: {
      value: string;
    };
    url: string;
  };
  freeTextSearch?: string;
  facets?: OccFacet[];
  breadcrumbs?: OccBreadcrumb[];
};

export type OccPagination = {
  pageSize: number;
  currentPage: number;
  totalPages: number;
  totalResults: number;
  sort?: string;
};

export type OccSort = {
  code: string;
  name: string;
  selected: boolean;
};

export type OccFacet = {
  code: string;
  name: string;
  priority: number;
  category: boolean;
  multiSelect: boolean;
  visible: boolean;
  values: OccFacetValue[];
  topValues?: OccFacetValue[];
};

export type OccFacetValue = {
  code: string;
  name: string;
  count: number;
  selected: boolean;
  query: {
    query: {
      value: string;
    };
    url: string;
  };
};

export type OccBreadcrumb = {
  facetCode: string;
  facetName: string;
  facetValueCode: string;
  facetValueName: string;
  removeQuery: {
    query: {
      value: string;
    };
    url: string;
  };
};

/**
 * OCC Category/Collection types
 */
export type OccCategoryHierarchy = {
  id: string;
  name: string;
  url?: string;
  subcategories?: OccCategoryHierarchy[];
};

/**
 * OCC Cart types
 */
export type OccCart = {
  code: string;
  guid: string;
  user?: {
    uid: string;
    name?: string;
  };
  totalItems: number;
  totalUnitCount: number;
  subTotal?: OccPrice;
  totalPrice?: OccPrice;
  totalTax?: OccPrice;
  deliveryCost?: OccPrice;
  totalDiscounts?: OccPrice;
  entries?: OccCartEntry[];
  appliedProductPromotions?: OccPromotionResult[];
  appliedOrderPromotions?: OccPromotionResult[];
  potentialProductPromotions?: OccPromotionResult[];
  potentialOrderPromotions?: OccPromotionResult[];
  pickupItemsQuantity?: number;
  deliveryItemsQuantity?: number;
};

export type OccCartEntry = {
  entryNumber: number;
  quantity: number;
  basePrice?: OccPrice;
  totalPrice?: OccPrice;
  product?: OccProduct;
  updateable?: boolean;
  deliveryMode?: OccDeliveryMode;
  deliveryPointOfService?: OccPointOfService;
  configurationInfos?: OccConfigurationInfo[];
};

export type OccConfigurationInfo = {
  configuratorType: string;
  status: string;
  configurationLabel?: string;
  configurationValue?: string;
};

export type OccDeliveryMode = {
  code: string;
  name?: string;
  description?: string;
  deliveryCost?: OccPrice;
};

export type OccPointOfService = {
  name: string;
  displayName?: string;
  address?: OccAddress;
  geoPoint?: {
    latitude: number;
    longitude: number;
  };
  openingHours?: {
    specialDayOpeningList?: OccSpecialOpeningDay[];
    weekDayOpeningList?: OccWeekDayOpening[];
  };
};

export type OccAddress = {
  id?: string;
  firstName?: string;
  lastName?: string;
  companyName?: string;
  line1?: string;
  line2?: string;
  town?: string;
  region?: {
    countryIso: string;
    isocode: string;
    isocodeShort: string;
    name: string;
  };
  postalCode?: string;
  country?: {
    isocode: string;
    name: string;
  };
  phone?: string;
  email?: string;
  defaultAddress?: boolean;
  shippingAddress?: boolean;
  visibleInAddressBook?: boolean;
};

export type OccSpecialOpeningDay = {
  closed: boolean;
  closingTime?: { hour: number; minute: number };
  openingTime?: { hour: number; minute: number };
  date?: string;
  name?: string;
  formattedDate?: string;
};

export type OccWeekDayOpening = {
  closed: boolean;
  closingTime?: { hour: number; minute: number };
  openingTime?: { hour: number; minute: number };
  weekDay: string;
};

export type OccPromotionResult = {
  consumedEntries?: OccPromotionOrderEntryConsumed[];
  description?: string;
  promotion?: OccPromotion;
};

export type OccPromotionOrderEntryConsumed = {
  adjustedUnitPrice?: number;
  code?: string;
  orderEntryNumber?: number;
  quantity?: number;
};

/**
 * OCC Cart modification result
 */
export type OccCartModification = {
  deliveryModeChanged?: boolean;
  entry?: OccCartEntry;
  quantity?: number;
  quantityAdded?: number;
  statusCode?: string;
  statusMessage?: string;
};

/**
 * OCC Navigation/CMS types
 */
export type OccNavigationNode = {
  uid: string;
  uuid?: string;
  title?: string;
  name?: string;
  entries?: OccNavigationEntry[];
  children?: OccNavigationNode[];
};

export type OccNavigationEntry = {
  itemId?: string;
  itemSuperType?: string;
  itemType?: string;
  url?: string;
};

export type OccCMSPage = {
  uid: string;
  uuid?: string;
  title?: string;
  template?: string;
  typeCode?: string;
  name?: string;
  description?: string;
  label?: string;
  contentSlots?: {
    contentSlot: OccContentSlot[];
  };
};

export type OccContentSlot = {
  slotId: string;
  slotUuid?: string;
  position: string;
  name?: string;
  slotShared?: boolean;
  components: {
    component: OccComponent[];
  };
};

export type OccComponent = {
  uid: string;
  uuid?: string;
  typeCode: string;
  name?: string;
  // CMS Paragraph Component
  content?: string;
  // CMS Link Component
  linkName?: string;
  url?: string;
  external?: boolean;
  // CMS Banner Component
  headline?: string;
  media?: OccMedia;
  // And many more component types...
  [key: string]: unknown;
};

export type OccMedia = {
  code: string;
  url: string;
  altText?: string;
  mime?: string;
};

/**
 * OCC Authentication types
 */
export type OccTokenResponse = {
  access_token: string;
  token_type: string;
  expires_in: number;
  scope: string;
  refresh_token?: string;
};

/**
 * OCC Error response
 */
export type OccError = {
  errors: OccErrorDetail[];
};

export type OccErrorDetail = {
  message: string;
  reason?: string;
  subject?: string;
  subjectType?: string;
  type: string;
};
