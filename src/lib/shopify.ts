import { SHOP_CONFIG } from '../theme/tokens';

export interface ProductVariantNode {
  id: string;
  title: string;
  sku: string | null;
  availableForSale: boolean;
  price: {
    amount: string;
    currencyCode: string;
  };
  compareAtPrice: {
    amount: string;
    currencyCode: string;
  } | null;
}

export interface ProductSummary {
  id: string;
  handle: string;
  title: string;
  vendor: string;
  productType: string;
  description: string;
  tags: string[];
  availableForSale: boolean;
  featuredImageUrl: string | null;
  /** Full Shopify media gallery (featured image first). Optional so seeded/mock parts stay valid. */
  imageUrls?: string[];
  price: number;
  compareAtPrice: number | null;
  primaryVariantId: string;
  primarySku: string;
  variants: ProductVariantNode[];
}

export interface ShopifyCartLine {
  id: string;
  quantity: number;
  merchandiseId: string;
  variantTitle: string;
  productHandle: string;
  productTitle: string;
  vendor: string;
  sku: string;
  tags: string[];
  imageUrl: string | null;
  unitPrice: number;
  lineTotal: number;
  attributes: Array<{ key: string; value: string }>;
}

export interface ShopifyCart {
  id: string;
  checkoutUrl: string;
  totalQuantity: number;
  subtotal: number;
  currencyCode: string;
  lines: ShopifyCartLine[];
}

const PRODUCT_FIELDS = `
  id
  handle
  title
  vendor
  productType
  description
  tags
  availableForSale
  featuredImage { url }
  images(first: 6) { nodes { url } }
  priceRange { minVariantPrice { amount currencyCode } }
  variants(first: 15) {
    nodes {
      id
      title
      sku
      availableForSale
      price { amount currencyCode }
      compareAtPrice { amount currencyCode }
    }
  }
`;

const CART_FIELDS = `
  id
  checkoutUrl
  totalQuantity
  cost {
    subtotalAmount { amount currencyCode }
    totalAmount { amount currencyCode }
  }
  lines(first: 100) {
    nodes {
      id
      quantity
      attributes {
        key
        value
      }
      merchandise {
        ... on ProductVariant {
          id
          title
          sku
          price { amount currencyCode }
          image { url }
          product {
            handle
            title
            vendor
            tags
            featuredImage { url }
          }
        }
      }
    }
  }
`;

/** Shopify refused a cart change and said why (sold out, quantity limit, and so on). */
export class ShopifyUserError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ShopifyUserError';
  }
}

/** The store could not be reached (offline, timed out, or the server failed). */
export class StoreUnreachableError extends Error {
  constructor(message = 'Store unreachable') {
    super(message);
    this.name = 'StoreUnreachableError';
  }
}

/** A cart after a change, plus any notes Shopify attached (for example, limited stock). */
export interface CartMutationResult {
  cart: ShopifyCart;
  warnings: string[];
}

const REQUEST_TIMEOUT_MS = 15000;

async function storefrontGql<T>(query: string, variables: Record<string, unknown> = {}): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (SHOP_CONFIG.storefrontToken) {
    headers['X-Shopify-Storefront-Access-Token'] = SHOP_CONFIG.storefrontToken;
  }
  // Without a timeout a dead connection leaves spinners running forever.
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    let res: Response;
    try {
      res = await fetch(SHOP_CONFIG.storefrontApiUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify({ query, variables }),
        signal: controller.signal,
      });
    } catch {
      throw new StoreUnreachableError();
    }
    if (!res.ok) {
      if (res.status >= 500 || res.status === 429) throw new StoreUnreachableError(`HTTP ${res.status}`);
      throw new Error(`Shopify Storefront HTTP ${res.status}`);
    }
    const json = await res.json();
    if (json.errors && json.errors.length > 0) {
      throw new Error(json.errors[0].message || 'Shopify GraphQL error');
    }
    return json.data as T;
  } finally {
    clearTimeout(timer);
  }
}

interface CartPayload {
  cart: any;
  userErrors?: Array<{ message: string }>;
  warnings?: Array<{ message: string }>;
}

function toCartResult(payload: CartPayload | null | undefined): CartMutationResult {
  if (!payload) throw new Error('Empty response from Shopify');
  if (payload.userErrors?.length) {
    throw new ShopifyUserError(payload.userErrors[0].message);
  }
  if (!payload.cart) throw new Error('Shopify returned no cart');
  return {
    cart: mapCart(payload.cart),
    warnings: (payload.warnings || []).map((w) => w.message).filter(Boolean),
  };
}

function mapProduct(raw: any): ProductSummary {
  const variants: ProductVariantNode[] = (raw?.variants?.nodes || []).map((v: any) => ({
    id: v.id,
    title: v.title || 'Default Title',
    sku: v.sku || null,
    availableForSale: Boolean(v.availableForSale),
    price: v.price || { amount: '0', currencyCode: 'USD' },
    compareAtPrice: v.compareAtPrice || null,
  }));
  const firstAvail = variants.find((v) => v.availableForSale) || variants[0];
  const price = firstAvail
    ? Number(firstAvail.price.amount)
    : Number(raw?.priceRange?.minVariantPrice?.amount || 0);
  const cmp = firstAvail?.compareAtPrice ? Number(firstAvail.compareAtPrice.amount) : null;
  return {
    id: raw.id,
    handle: raw.handle,
    title: raw.title,
    vendor: raw.vendor || 'Dean Strong',
    productType: raw.productType || '',
    description: raw.description || '',
    tags: Array.isArray(raw.tags) ? raw.tags : [],
    availableForSale: Boolean(raw.availableForSale),
    featuredImageUrl: raw?.featuredImage?.url || null,
    imageUrls: Array.from(
      new Set(
        [raw?.featuredImage?.url, ...((raw?.images?.nodes || []).map((n: any) => n?.url))].filter(
          (u): u is string => typeof u === 'string' && u.length > 0
        )
      )
    ),
    price: Number.isFinite(price) ? price : 0,
    compareAtPrice: cmp && Number.isFinite(cmp) && cmp > price ? cmp : null,
    primaryVariantId: firstAvail?.id || '',
    primarySku: firstAvail?.sku || '',
    variants,
  };
}

function mapCart(raw: any): ShopifyCart {
  const lines: ShopifyCartLine[] = (raw?.lines?.nodes || []).map((node: any) => {
    const m = node.merchandise || {};
    const p = m.product || {};
    const unitPrice = Number(m?.price?.amount || 0);
    const qty = Number(node.quantity || 1);
    const attributes = Array.isArray(node.attributes)
      ? node.attributes
          .filter((a: any) => a && a.key)
          .map((a: any) => ({ key: String(a.key), value: String(a.value ?? '') }))
      : [];
    return {
      id: node.id,
      quantity: qty,
      merchandiseId: m.id || '',
      variantTitle: m.title && m.title !== 'Default Title' ? m.title : '',
      productHandle: p.handle || '',
      productTitle: p.title || 'Watercraft Part',
      vendor: p.vendor || 'Dean Strong',
      sku: m.sku || '',
      tags: Array.isArray(p.tags) ? p.tags : [],
      imageUrl: m?.image?.url || p?.featuredImage?.url || null,
      unitPrice,
      lineTotal: Number((unitPrice * qty).toFixed(2)),
      attributes,
    };
  });

  const subtotal = Number(raw?.cost?.subtotalAmount?.amount || raw?.cost?.totalAmount?.amount || 0);
  return {
    id: raw.id,
    checkoutUrl: raw.checkoutUrl || 'https://deanstrong.cc/cart',
    totalQuantity: Number(raw.totalQuantity || 0),
    subtotal: Number.isFinite(subtotal) ? subtotal : 0,
    currencyCode: raw?.cost?.subtotalAmount?.currencyCode || 'USD',
    lines,
  };
}

export interface PaginatedProducts {
  items: ProductSummary[];
  hasNextPage: boolean;
  endCursor: string | null;
}

export interface CartLineInputPayload {
  merchandiseId: string;
  quantity: number;
  attributes?: Array<{ key: string; value: string }>;
}

export type CatalogSortKey = 'BEST_SELLING' | 'NEWEST' | 'PRICE_ASC' | 'PRICE_DESC';

export async function fetchCollectionProductsPage(
  handle: string,
  first = 30,
  after: string | null = null,
  sort: CatalogSortKey = 'BEST_SELLING'
): Promise<PaginatedProducts> {
  const rootSortKey =
    sort === 'NEWEST' ? 'CREATED_AT' : sort === 'PRICE_ASC' || sort === 'PRICE_DESC' ? 'PRICE' : 'BEST_SELLING';
  const collSortKey =
    sort === 'NEWEST' ? 'CREATED' : sort === 'PRICE_ASC' || sort === 'PRICE_DESC' ? 'PRICE' : 'BEST_SELLING';
  const reverse = sort === 'NEWEST' || sort === 'PRICE_DESC';

  if (!handle || handle === 'all') {
    const data = await storefrontGql<{
      products: { nodes: any[]; pageInfo: { hasNextPage: boolean; endCursor: string | null } };
    }>(
      `query ($first: Int!, $after: String, $sortKey: ProductSortKeys!, $reverse: Boolean!) {
        products(first: $first, after: $after, sortKey: $sortKey, reverse: $reverse) {
          nodes { ${PRODUCT_FIELDS} }
          pageInfo { hasNextPage endCursor }
        }
      }`,
      { first, after, sortKey: rootSortKey, reverse }
    );
    return {
      items: (data.products?.nodes || []).map(mapProduct),
      hasNextPage: Boolean(data.products?.pageInfo?.hasNextPage),
      endCursor: data.products?.pageInfo?.endCursor || null,
    };
  }
  const data = await storefrontGql<{
    collection: {
      products: { nodes: any[]; pageInfo: { hasNextPage: boolean; endCursor: string | null } };
    } | null;
  }>(
    `query ($handle: String!, $first: Int!, $after: String, $sortKey: ProductCollectionSortKeys!, $reverse: Boolean!) {
      collection(handle: $handle) {
        products(first: $first, after: $after, sortKey: $sortKey, reverse: $reverse) {
          nodes { ${PRODUCT_FIELDS} }
          pageInfo { hasNextPage endCursor }
        }
      }
    }`,
    { handle, first, after, sortKey: collSortKey, reverse }
  );
  return {
    items: (data.collection?.products?.nodes || []).map(mapProduct),
    hasNextPage: Boolean(data.collection?.products?.pageInfo?.hasNextPage),
    endCursor: data.collection?.products?.pageInfo?.endCursor || null,
  };
}

export async function fetchProductsByVendorPage(
  vendor: string,
  first = 30,
  after: string | null = null,
  sort: CatalogSortKey = 'BEST_SELLING'
): Promise<PaginatedProducts> {
  const sortKey =
    sort === 'NEWEST' ? 'CREATED_AT' : sort === 'PRICE_ASC' || sort === 'PRICE_DESC' ? 'PRICE' : 'BEST_SELLING';
  const reverse = sort === 'NEWEST' || sort === 'PRICE_DESC';
  const q = `vendor:"${vendor.replace(/"/g, '\\"')}"`;
  const data = await storefrontGql<{
    products: { nodes: any[]; pageInfo: { hasNextPage: boolean; endCursor: string | null } };
  }>(
    `query ($first: Int!, $after: String, $query: String!, $sortKey: ProductSortKeys!, $reverse: Boolean!) {
      products(first: $first, after: $after, query: $query, sortKey: $sortKey, reverse: $reverse) {
        nodes { ${PRODUCT_FIELDS} }
        pageInfo { hasNextPage endCursor }
      }
    }`,
    { first, after, query: q, sortKey, reverse }
  );
  return {
    items: (data.products?.nodes || []).map(mapProduct),
    hasNextPage: Boolean(data.products?.pageInfo?.hasNextPage),
    endCursor: data.products?.pageInfo?.endCursor || null,
  };
}

export async function fetchCollectionProducts(handle: string, first = 24): Promise<ProductSummary[]> {
  const page = await fetchCollectionProductsPage(handle, first, null);
  return page.items;
}

export async function searchProductsPage(
  query: string,
  first = 30,
  after: string | null = null
): Promise<PaginatedProducts> {
  const cleaned = query.trim();
  if (!cleaned) return fetchCollectionProductsPage('dean-strong-parts', first, after);
  const data = await storefrontGql<{
    search: { nodes: any[]; pageInfo: { hasNextPage: boolean; endCursor: string | null } };
  }>(
    `query ($q: String!, $first: Int!, $after: String) {
      search(query: $q, first: $first, after: $after, types: PRODUCT) {
        nodes {
          ... on Product { ${PRODUCT_FIELDS} }
        }
        pageInfo { hasNextPage endCursor }
      }
    }`,
    { q: cleaned, first, after }
  );
  return {
    items: (data.search?.nodes || []).filter((n) => n && n.handle).map(mapProduct),
    hasNextPage: Boolean(data.search?.pageInfo?.hasNextPage),
    endCursor: data.search?.pageInfo?.endCursor || null,
  };
}

export async function searchProducts(query: string, first = 24): Promise<ProductSummary[]> {
  const page = await searchProductsPage(query, first, null);
  return page.items;
}

export async function fetchProductByHandle(handle: string): Promise<ProductSummary | null> {
  const data = await storefrontGql<{ product: any | null }>(
    `query ($handle: String!) {
      product(handle: $handle) { ${PRODUCT_FIELDS} }
    }`,
    { handle }
  );
  return data.product ? mapProduct(data.product) : null;
}

export async function fetchProductsByHandles(handles: string[]): Promise<Record<string, ProductSummary>> {
  const unique = Array.from(new Set(handles.filter(Boolean))).slice(0, 15);
  if (!unique.length) return {};
  const aliases = unique
    .map((h, i) => `p${i}: product(handle: ${JSON.stringify(h)}) { ${PRODUCT_FIELDS} }`)
    .join('\n');
  const data = await storefrontGql<Record<string, any>>(`query {\n${aliases}\n}`);
  const out: Record<string, ProductSummary> = {};
  unique.forEach((h, i) => {
    const node = data[`p${i}`];
    if (node) out[h] = mapProduct(node);
  });
  return out;
}

/**
 * Finds parts by SKU, part number or words. The Storefront API has no SKU filter (an unknown
 * `sku:` field is ignored and matches unrelated parts), but its full-text search does index
 * variant SKUs, so search the text and put exact SKU matches first.
 */
export async function lookupBySkuOrQuery(input: string): Promise<ProductSummary[]> {
  const raw = input.trim();
  if (!raw) return [];
  const hits = await searchProducts(raw, 8);
  const needle = raw.toLowerCase();
  const isExact = (p: ProductSummary) =>
    (p.primarySku || '').toLowerCase() === needle ||
    p.variants.some((v) => (v.sku || '').toLowerCase() === needle);
  const exact = hits.filter(isExact);
  return exact.length ? [...exact, ...hits.filter((p) => !isExact(p))] : hits;
}

export async function createCart(lines: CartLineInputPayload[], note = ''): Promise<CartMutationResult> {
  const data = await storefrontGql<{ cartCreate: CartPayload }>(
    `mutation ($input: CartInput!) {
      cartCreate(input: $input) {
        cart { ${CART_FIELDS} }
        userErrors { field message }
        warnings { code message }
      }
    }`,
    { input: { lines, ...(note ? { note } : {}) } }
  );
  return toCartResult(data.cartCreate);
}

export async function addCartLines(
  cartId: string,
  lines: CartLineInputPayload[]
): Promise<CartMutationResult> {
  const data = await storefrontGql<{ cartLinesAdd: CartPayload }>(
    `mutation ($cartId: ID!, $lines: [CartLineInput!]!) {
      cartLinesAdd(cartId: $cartId, lines: $lines) {
        cart { ${CART_FIELDS} }
        userErrors { field message }
        warnings { code message }
      }
    }`,
    { cartId, lines }
  );
  return toCartResult(data.cartLinesAdd);
}

export async function updateCartLineQty(
  cartId: string,
  lineId: string,
  quantity: number
): Promise<CartMutationResult> {
  const data = await storefrontGql<{ cartLinesUpdate: CartPayload }>(
    `mutation ($cartId: ID!, $lines: [CartLineUpdateInput!]!) {
      cartLinesUpdate(cartId: $cartId, lines: $lines) {
        cart { ${CART_FIELDS} }
        userErrors { field message }
        warnings { code message }
      }
    }`,
    { cartId, lines: [{ id: lineId, quantity }] }
  );
  return toCartResult(data.cartLinesUpdate);
}

export async function removeCartLines(cartId: string, lineIds: string[]): Promise<CartMutationResult> {
  const data = await storefrontGql<{ cartLinesRemove: CartPayload }>(
    `mutation ($cartId: ID!, $lineIds: [ID!]!) {
      cartLinesRemove(cartId: $cartId, lineIds: $lineIds) {
        cart { ${CART_FIELDS} }
        userErrors { field message }
        warnings { code message }
      }
    }`,
    { cartId, lineIds }
  );
  return toCartResult(data.cartLinesRemove);
}

/**
 * Loads a cart. Resolves null when Shopify no longer has it (checked out or expired) and
 * throws when the store can't be reached, so callers never mistake "offline" for "gone".
 */
export async function fetchCart(cartId: string): Promise<ShopifyCart | null> {
  const data = await storefrontGql<{ cart: any | null }>(
    `query ($id: ID!) {
      cart(id: $id) { ${CART_FIELDS} }
    }`,
    { id: cartId }
  );
  return data.cart ? mapCart(data.cart) : null;
}
