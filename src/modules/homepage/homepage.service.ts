import { db } from "../../config/db.ts";
import { productCollection } from "../products/products.interface.ts";
import type { IProduct } from "../products/products.interface.ts";
import type {
  IHeroBanner,
  IHomepageCollection,
  IHomepageProduct,
  IHomepageStore,
  IHomepageTrustItem,
} from "./homepage.interface.ts";

type AnyRecord = Record<string, unknown>;

const asString = (value: unknown, fallback = ""): string => {
  if (typeof value === "string") return value;
  if (value && typeof value === "object" && "toString" in value) {
    const text = String(value);
    return text && text !== "[object Object]" ? text : fallback;
  }
  return fallback;
};

const asNumber = (value: unknown, fallback = 0): number =>
  typeof value === "number" && Number.isFinite(value) ? value : fallback;

const asBoolean = (value: unknown, fallback = false): boolean =>
  typeof value === "boolean" ? value : fallback;

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

const PRODUCT_IMAGE_POOL = [
  "https://images.unsplash.com/photo-1610832958506-aa56368176cf?auto=format&fit=crop&w=800&q=80",
  "https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=800&q=80",
  "https://images.unsplash.com/photo-1607623814075-e51df1bdc82f?auto=format&fit=crop&w=800&q=80",
  "https://images.unsplash.com/photo-1628088062854-d1870b4553da?auto=format&fit=crop&w=800&q=80",
  "https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=800&q=80",
  "https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=800&q=80",
  "https://images.unsplash.com/photo-1604719312566-8912e9227c6a?auto=format&fit=crop&w=800&q=80",
  "https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&w=800&q=80",
];

const BANNER_IMAGE_POOL = [
  "https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=1600&q=80",
  "https://images.unsplash.com/photo-1610832958506-aa56368176cf?auto=format&fit=crop&w=1600&q=80",
  "https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=1600&q=80",
  "https://images.unsplash.com/photo-1604719312566-8912e9227c6a?auto=format&fit=crop&w=1600&q=80",
  "https://images.unsplash.com/photo-1488459716781-31db52582fe9?auto=format&fit=crop&w=1600&q=80",
];

function pickImage(seed: string, pool: string[]): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  return pool[hash % pool.length] ?? pool[0]!;
}

function resolveImage(value: unknown, seed: string, pool = PRODUCT_IMAGE_POOL): string {
  const raw = asString(value);
  if (raw && /^https?:\/\//i.test(raw)) {
    // Avoid broken placeholder hosts; keep real image CDNs.
    try {
      const host = new URL(raw).hostname.toLowerCase();
      if (host === "example.com" || host === "www.example.com" || host.endsWith(".example.com")) {
        return pickImage(seed || raw, pool);
      }
    } catch {
      return pickImage(seed || raw, pool);
    }
    return raw;
  }
  // Local /images/* paths from seed JSON may not exist in web/public; use a stable
  // high-quality fallback so the UI renders reliably.
  if (raw.startsWith("/images/") || !raw) return pickImage(seed || raw || "pick-pack", pool);
  if (raw.startsWith("/")) return raw;
  return pickImage(seed || raw, pool);
}

// -------------------- Normalizers for MongoDB homepage JSON --------------------

function normalizeHeroBanner(item: unknown, index: number): IHeroBanner | null {
  if (!item || typeof item !== "object") return null;
  const r = item as AnyRecord;
  const title = asString(r.title);
  if (!title) return null;
  const themes: IHeroBanner["theme"][] = ["green", "cream", "orange", "green", "orange"];
  return {
    id: asString(r.id) || asString(r._id) || `banner-${index + 1}`,
    badge: asString(r.badge) || "PickAndPack",
    title,
    description: asString(r.subtitle) || asString(r.description),
    imageUrl: resolveImage(r.image ?? r.imageUrl, `${title}-${index}`, BANNER_IMAGE_POOL),
    ctaLabel: asString(r.buttonText) || asString(r.ctaLabel) || "Shop Now",
    ctaHref: asString(r.buttonLink) || asString(r.ctaHref) || "/shop",
    theme: (asString(r.theme) as IHeroBanner["theme"]) || themes[index % themes.length],
    isActive: asBoolean(r.isActive, true),
  };
}

function normalizeCollection(item: unknown, index: number): IHomepageCollection | null {
  if (!item || typeof item !== "object") return null;
  const r = item as AnyRecord;
  const name = asString(r.name);
  if (!name) return null;
  const slug = asString(r.slug) || slugify(name);
  return {
    id: asString(r.id) || asString(r._id) || `col-${index + 1}`,
    slug,
    name,
    description: asString(r.description, "Fresh picks"),
    imageUrl: resolveImage(r.image ?? r.imageUrl, slug || name, PRODUCT_IMAGE_POOL),
    itemCount: asNumber(r.productCount ?? r.itemCount, 0),
    href: asString(r.href) || `/shop?category=${encodeURIComponent(slug)}`,
  };
}

function normalizeProduct(item: unknown, index: number): IHomepageProduct | null {
  if (!item || typeof item !== "object") return null;
  const r = item as AnyRecord;
  const name = asString(r.name);
  if (!name) return null;
  const price = asNumber(r.price, 0);
  const originalPriceRaw = r.originalPrice;
  const originalPrice = typeof originalPriceRaw === "number" && originalPriceRaw > price ? originalPriceRaw : undefined;
  const discountPercentRaw = r.discountPercent ?? r.discountPercentage;
  const discountPercent =
    typeof discountPercentRaw === "number" && discountPercentRaw > 0
      ? Math.round(discountPercentRaw)
      : originalPrice
        ? Math.round(((originalPrice - price) / originalPrice) * 100)
        : undefined;
  const stockQuantity = r.stockQuantity;
  const inStock =
    typeof stockQuantity === "number"
      ? stockQuantity > 0 && asBoolean(r.isActive, true)
      : asBoolean(r.inStock, asBoolean(r.isActive, true));

  return {
    id: asString(r._id) || asString(r.id) || asString(r.slug) || `p-${index + 1}`,
    name,
    description: asString(r.description, "Fresh quality product from PickAndPack."),
    categoryName: asString(r.categoryName) || asString(r.category) || "Grocery",
    storeId: asString(r.storeId, "store"),
    storeName: asString(r.storeName, "PickAndPack Partner Store"),
    price,
    originalPrice,
    discountPercent,
    unit: asString(r.unit, "1 unit"),
    imageUrl: resolveImage(r.image ?? r.imageUrl, asString(r.slug) || name, PRODUCT_IMAGE_POOL),
    rating: typeof r.rating === "number" && Number.isFinite(r.rating) ? Math.max(0, Math.min(5, r.rating)) : 4.7,
    reviewCount: typeof r.reviewCount === "number" && Number.isFinite(r.reviewCount) ? Math.max(0, Math.round(r.reviewCount)) : 24,
    inStock,
    tag: asString(r.tag) || asString(r.badge) || (discountPercent ? `${discountPercent}% off` : undefined),
  };
}

function normalizeStore(item: unknown, index: number): IHomepageStore | null {
  if (!item || typeof item !== "object") return null;
  const r = item as AnyRecord;
  const name = asString(r.name);
  if (!name) return null;
  const slug = asString(r.slug) || slugify(name);
  const image = resolveImage(r.image ?? r.coverImageUrl, slug || name, BANNER_IMAGE_POOL);
  return {
    id: asString(r.id) || asString(r._id) || `s-${index + 1}`,
    name,
    slug,
    logoUrl: resolveImage(r.logoUrl, `${slug}-logo`, PRODUCT_IMAGE_POOL),
    coverImageUrl: image,
    location: asString(r.location, "Dhaka, Bangladesh"),
    rating: typeof r.rating === "number" && Number.isFinite(r.rating) ? r.rating : 4.7,
    reviewCount: asNumber(r.reviewCount, 0),
    deliveryTime: asString(r.deliveryTime, "30-45 min"),
    tags: Array.isArray(r.tags)
      ? (r.tags.filter((t) => typeof t === "string") as string[]).slice(0, 3)
      : [asString(r.description, "Quality products")].filter(Boolean).slice(0, 1),
    isFeatured: asBoolean(r.isFeatured, true),
  };
}

const iconMap: Record<string, IHomepageTrustItem["icon"]> = {
  fresh: "fresh",
  sprout: "fresh",
  leaf: "fresh",
  delivery: "delivery",
  truck: "delivery",
  secure: "secure",
  shieldcheck: "secure",
  shield: "secure",
  local: "local",
  store: "local",
  shop: "local",
  support: "support",
  badgecheck: "support",
  tags: "local",
  tag: "local",
  badgepercent: "local",
  affordable: "local",
};

function normalizeTrustItem(item: unknown, index: number): IHomepageTrustItem | null {
  if (!item || typeof item !== "object") return null;
  const r = item as AnyRecord;
  const title = asString(r.title);
  if (!title) return null;
  const iconRaw = asString(r.icon).toLowerCase().replace(/[^a-z]/g, "");
  const icon = iconMap[iconRaw] ?? "support";
  return {
    id: asString(r.id) || asString(r._id) || `w-${index + 1}`,
    icon,
    title,
    description: asString(r.description),
  };
}

// -------------------- Data loading --------------------

const fallbackBanners: IHeroBanner[] = [
  { id: "banner-1", badge: "Fresh from local farms", title: "Fresh groceries, delivered to your door", description: "PickAndPack brings farm-fresh produce and daily essentials from trusted local stores across Bangladesh.", imageUrl: BANNER_IMAGE_POOL[0]!, ctaLabel: "Shop Now", ctaHref: "/shop", theme: "green", isActive: true },
  { id: "banner-2", badge: "Quality you can taste", title: "Handpicked quality for your family", description: "From crisp vegetables to pantry goods, every item is chosen with care so you can cook and live well.", imageUrl: BANNER_IMAGE_POOL[1]!, ctaLabel: "Shop Now", ctaHref: "/shop?category=fruits-vegetables", theme: "cream", isActive: true },
  { id: "banner-3", badge: "Save more every day", title: "Great deals on everyday essentials", description: "Stock up on essentials at affordable prices. Smart shopping starts with PickAndPack.", imageUrl: BANNER_IMAGE_POOL[3]!, ctaLabel: "Shop Now", ctaHref: "/shop?collection=special-offers", theme: "orange", isActive: true },
];

async function loadHomepageDoc(): Promise<AnyRecord | null> {
  try {
    // The homepage JSON may be stored in a dedicated collection.
    for (const name of ["homepage", "homepages", "home", "siteContent", "homePage"]) {
      const doc = (await db.collection(name).findOne({})) as AnyRecord | null;
      if (doc && (doc.heroBanners || doc.popularProducts || doc.collections)) {
        return doc;
      }
    }
    // Or as a single document inside the products collection.
    const fromProducts = (await db.collection("products").findOne({
      $or: [{ heroBanners: { $exists: true } }, { popularProducts: { $exists: true } }],
    })) as AnyRecord | null;
    if (fromProducts) return fromProducts;
  } catch (error) {
    console.error("Failed to load homepage document from MongoDB:", error);
  }
  return null;
}

async function loadProductsFromCollection(): Promise<IHomepageProduct[]> {
  try {
    const products = (await productCollection.find({}).toArray()) as (IProduct & AnyRecord)[];
    // Skip the homepage-config document if it lives in products collection.
    const realProducts = products.filter((p) => !("heroBanners" in p) && !("popularProducts" in p));
    return realProducts
      .filter((p) => asBoolean((p as AnyRecord).isActive, true))
      .map((p, i) => normalizeProduct(p as unknown as AnyRecord, i))
      .filter((p): p is IHomepageProduct => Boolean(p && p.id && p.name));
  } catch (error) {
    console.error("Failed to load homepage products from MongoDB:", error);
    return [];
  }
}

function pickByCategory(products: IHomepageProduct[], keywords: string[], limit: number): IHomepageProduct[] {
  const matched = products.filter((p) => {
    const hay = `${p.categoryName} ${p.name} ${p.description}`.toLowerCase();
    return keywords.some((k) => hay.includes(k));
  });
  return (matched.length > 0 ? matched : products).slice(0, limit);
}

// -------------------- Public getters (used by controllers) --------------------

const getHeroBanners = async (): Promise<IHeroBanner[]> => {
  const doc = await loadHomepageDoc();
  const raw = Array.isArray(doc?.heroBanners) ? (doc!.heroBanners as unknown[]) : [];
  const banners = raw.map(normalizeHeroBanner).filter((b): b is IHeroBanner => Boolean(b && b.isActive));
  return banners.length > 0 ? banners : fallbackBanners;
};

const getCollections = async (): Promise<IHomepageCollection[]> => {
  const doc = await loadHomepageDoc();
  const raw = Array.isArray(doc?.collections) ? (doc!.collections as unknown[]) : [];
  return raw.map(normalizeCollection).filter((c): c is IHomepageCollection => Boolean(c));
};

const getPopularProducts = async (): Promise<IHomepageProduct[]> => {
  const doc = await loadHomepageDoc();
  const raw = Array.isArray(doc?.popularProducts) ? (doc!.popularProducts as unknown[]) : [];
  const fromDoc = raw.map(normalizeProduct).filter((p): p is IHomepageProduct => Boolean(p));
  if (fromDoc.length > 0) return fromDoc;
  const products = await loadProductsFromCollection();
  const tagged = products.filter((p) => /popular|best|bestseller|top/i.test(p.tag ?? ""));
  return (tagged.length >= 4 ? tagged : products).slice(0, 8);
};

const getFreshPicks = async (): Promise<IHomepageProduct[]> => {
  const doc = await loadHomepageDoc();
  const raw = Array.isArray(doc?.freshPicks) ? (doc!.freshPicks as unknown[]) : [];
  const fromDoc = raw.map(normalizeProduct).filter((p): p is IHomepageProduct => Boolean(p));
  if (fromDoc.length > 0) return fromDoc;
  const products = await loadProductsFromCollection();
  return pickByCategory(products, ["fruit", "vegetable", "fresh", "green", "leaf", "veg"], 8);
};

const getBestDeals = async (): Promise<IHomepageProduct[]> => {
  const doc = await loadHomepageDoc();
  const raw = Array.isArray(doc?.bestDeals) ? (doc!.bestDeals as unknown[]) : [];
  const fromDoc = raw.map(normalizeProduct).filter((p): p is IHomepageProduct => Boolean(p));
  if (fromDoc.length > 0) return fromDoc;
  const products = await loadProductsFromCollection();
  const deals = products.filter((p) => (p.discountPercent ?? 0) > 0 || (p.originalPrice ?? 0) > p.price);
  const sorted = (deals.length > 0 ? deals : products).slice().sort((a, b) => (b.discountPercent ?? 0) - (a.discountPercent ?? 0));
  return sorted.slice(0, 8);
};

const getStores = async (): Promise<IHomepageStore[]> => {
  const doc = await loadHomepageDoc();
  const raw = Array.isArray(doc?.stores) ? (doc!.stores as unknown[]) : [];
  return raw.map(normalizeStore).filter((s): s is IHomepageStore => Boolean(s));
};

const getNewArrivals = async (): Promise<IHomepageProduct[]> => {
  const doc = await loadHomepageDoc();
  const raw = Array.isArray(doc?.newArrivals) ? (doc!.newArrivals as unknown[]) : [];
  const fromDoc = raw.map(normalizeProduct).filter((p): p is IHomepageProduct => Boolean(p));
  if (fromDoc.length > 0) return fromDoc;
  const products = await loadProductsFromCollection();
  const tagged = products.filter((p) => /new|arrival/i.test(p.tag ?? ""));
  const source = tagged.length >= 4 ? tagged : products.slice().reverse();
  return source.slice(0, 8);
};

const getWhyPickPack = async (): Promise<IHomepageTrustItem[]> => {
  const doc = await loadHomepageDoc();
  const raw = Array.isArray(doc?.whyPickPack) ? (doc!.whyPickPack as unknown[]) : [];
  const items = raw.map(normalizeTrustItem).filter((i): i is IHomepageTrustItem => Boolean(i));
  return items.length > 0
    ? items
    : [
        { id: "w-1", icon: "fresh", title: "Fresh and Quality Products", description: "Carefully sourced groceries to bring freshness to your table." },
        { id: "w-2", icon: "local", title: "Affordable Prices", description: "Everyday essentials at fair, honest prices." },
        { id: "w-3", icon: "delivery", title: "Fast Home Delivery", description: "Picked, packed, and delivered to your doorstep on time." },
        { id: "w-4", icon: "secure", title: "Secure Payment System", description: "Pay with confidence using secure options in BDT." },
      ];
};

const getHomepagePayload = async () => {
  const [hero, cols, popular, fresh, deals, storeList, arrivals, why] = await Promise.all([
    getHeroBanners(),
    getCollections(),
    getPopularProducts(),
    getFreshPicks(),
    getBestDeals(),
    getStores(),
    getNewArrivals(),
    getWhyPickPack(),
  ]);

  return {
    heroBanners: hero,
    collections: cols,
    popularProducts: popular,
    freshPicks: fresh,
    bestDeals: deals,
    stores: storeList,
    newArrivals: arrivals,
    whyPickPack: why,
  };
};

export default {
  getHeroBanners,
  getCollections,
  getPopularProducts,
  getFreshPicks,
  getBestDeals,
  getStores,
  getNewArrivals,
  getWhyPickPack,
  getHomepagePayload,
};
