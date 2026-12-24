import { db } from "../../config/db.ts";
import {
  BANNER_IMAGE_POOL,
  PRODUCT_IMAGE_POOL,
  resolveImage,
  slugify,
} from "../../lib/catalog-media.ts";
import { categoryCollection } from "../categories/categories.interface.ts";
import type { CatalogProduct } from "../products/products.interface.ts";
import { categoryMatches, loadVisibleProducts } from "../products/products.service.ts";
import type {
  IHeroBanner,
  IHomepageCollection,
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

// -------------------- Normalizers for MongoDB homepage JSON --------------------

/** Saved banners may link to pages that do not exist; send those to the shop. */
function resolveBannerHref(href: string): string {
  if (/^\/deals(?=$|\?)/.test(href)) return "/shop?collection=special-offers";
  return href.replace(/^\/products(?=$|\?)/, "/shop") || "/shop";
}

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
    ctaHref: resolveBannerHref(asString(r.buttonLink) || asString(r.ctaHref)),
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

const SECTION_SIZE = 8;

/**
 * The homepage document only suggests which products to feature. The products
 * themselves always come from the catalog, so price, discount, stock and links
 * are real. Suggestions without a matching product are skipped.
 */
async function pickFeatured(
  section: string,
  products: CatalogProduct[],
  fallback: CatalogProduct[],
): Promise<CatalogProduct[]> {
  const doc = await loadHomepageDoc();
  const raw = Array.isArray(doc?.[section]) ? (doc[section] as unknown[]) : [];
  const slugs = raw.flatMap((item) => {
    const r = (item ?? {}) as AnyRecord;
    return [asString(r.slug), slugify(asString(r.name))];
  });
  const featured = products.filter((p) => slugs.includes(p.slug) || slugs.includes(slugify(p.name)));
  return [...new Set([...featured, ...fallback])].slice(0, SECTION_SIZE);
}

// -------------------- Public getters (used by controllers) --------------------

const getHeroBanners = async (): Promise<IHeroBanner[]> => {
  const doc = await loadHomepageDoc();
  const raw = Array.isArray(doc?.heroBanners) ? (doc!.heroBanners as unknown[]) : [];
  const banners = raw.map(normalizeHeroBanner).filter((b): b is IHeroBanner => Boolean(b && b.isActive));
  return banners.length > 0 ? banners : fallbackBanners;
};

const getCollections = async (): Promise<IHomepageCollection[]> => {
  const [doc, products, categories] = await Promise.all([
    loadHomepageDoc(),
    loadVisibleProducts(),
    categoryCollection.find({}).toArray(),
  ]);
  const slugOf = (category: (typeof categories)[number]) => category.slug || slugify(category.name ?? "");
  const active = categories.filter((category) => category.isActive !== false);
  const saved = Array.isArray(doc?.collections) ? (doc!.collections as unknown[]) : [];
  const collections = saved
    .map(normalizeCollection)
    .filter((c): c is IHomepageCollection => Boolean(c))
    // Hide a saved collection once every category in it has been deactivated.
    .filter((c) => {
      const covers = (category: (typeof categories)[number]) => categoryMatches(slugOf(category), c.slug);
      return active.some(covers) || !categories.some(covers);
    });

  // Categories without a saved collection would otherwise be unreachable.
  for (const category of active) {
    const slug = slugOf(category);
    if (collections.some((c) => categoryMatches(slug, c.slug))) continue;
    const extra = normalizeCollection({ ...category, slug }, collections.length);
    if (extra) collections.push(extra);
  }

  return collections.map((c) => ({
    ...c,
    itemCount: products.filter((p) => categoryMatches(p.categorySlug, c.slug)).length,
  }));
};

const getPopularProducts = async (): Promise<CatalogProduct[]> => {
  const products = await loadVisibleProducts();
  return pickFeatured("popularProducts", products, products);
};

const getFreshPicks = async (): Promise<CatalogProduct[]> => {
  const products = await loadVisibleProducts();
  const produce = products.filter((p) => categoryMatches(p.categorySlug, "fruits-vegetables"));
  return pickFeatured("freshPicks", products, produce);
};

/** Every product a store manager has put on sale, biggest discount first. */
const getBestDeals = async (): Promise<CatalogProduct[]> => {
  const products = await loadVisibleProducts();
  return products
    .filter((p) => p.discountPercent !== undefined)
    .sort((a, b) => (b.discountPercent ?? 0) - (a.discountPercent ?? 0))
    .slice(0, SECTION_SIZE);
};

const getStores = async (): Promise<IHomepageStore[]> => {
  const doc = await loadHomepageDoc();
  const raw = Array.isArray(doc?.stores) ? (doc!.stores as unknown[]) : [];
  return raw.map(normalizeStore).filter((s): s is IHomepageStore => Boolean(s));
};

/** loadVisibleProducts returns newest first. */
const getNewArrivals = async (): Promise<CatalogProduct[]> =>
  (await loadVisibleProducts()).slice(0, SECTION_SIZE);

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
