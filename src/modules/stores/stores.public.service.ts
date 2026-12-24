import { BANNER_IMAGE_POOL, resolveImage } from "../../lib/catalog-media.ts";
import { loadVisibleProducts } from "../products/products.service.ts";
import { storeCollection, type IStore } from "./stores.interface.ts";

/** What a shopper may see about a store. Owner and contact details stay out. */
export interface PublicStore {
  id: string;
  name: string;
  description: string;
  location: string;
  /** Empty when the store has no logo. */
  logoUrl: string;
  coverImageUrl: string;
  productCount: number;
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function toPublicStore(store: IStore, productCount: number): PublicStore {
  const logoUrl = text(store.logoImageUrl);
  return {
    id: String(store._id),
    name: store.name ?? "",
    description: text(store.description),
    location: [store.address?.area, store.address?.city].map(text).filter(Boolean).join(", "),
    logoUrl: /^https?:\/\//i.test(logoUrl) ? logoUrl : "",
    coverImageUrl: resolveImage("", String(store._id), BANNER_IMAGE_POOL),
    productCount,
  };
}

/** Approved, active stores (BR-003); the ones with most products come first. */
export async function listPublicStores(search = ""): Promise<PublicStore[]> {
  const [stores, products] = await Promise.all([
    storeCollection.find({ status: "approved", isActive: { $ne: false } }).toArray(),
    loadVisibleProducts(),
  ]);
  const term = search.toLowerCase();
  return stores
    .map((store) =>
      toPublicStore(store, products.filter((product) => product.storeId === String(store._id)).length),
    )
    .filter((store) => `${store.name} ${store.location}`.toLowerCase().includes(term))
    .sort((a, b) => b.productCount - a.productCount || a.name.localeCompare(b.name));
}
