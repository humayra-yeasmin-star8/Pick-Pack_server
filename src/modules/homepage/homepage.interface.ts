import type { CatalogProduct } from "../products/products.interface.ts";
import type { PublicStore } from "../stores/stores.public.service.ts";

export interface IHeroBanner {
  id: string;
  badge: string;
  title: string;
  description: string;
  imageUrl: string;
  ctaLabel: string;
  ctaHref: string;
  theme: "green" | "orange" | "cream";
  isActive: boolean;
}

export interface IHomepageCollection {
  id: string;
  slug: string;
  name: string;
  description: string;
  imageUrl: string;
  itemCount: number;
  href: string;
}

export interface IHomepageTrustItem {
  id: string;
  icon: "fresh" | "delivery" | "secure" | "local" | "support";
  title: string;
  description: string;
}

export interface IHomepagePayload {
  heroBanners: IHeroBanner[];
  collections: IHomepageCollection[];
  popularProducts: CatalogProduct[];
  freshPicks: CatalogProduct[];
  bestDeals: CatalogProduct[];
  stores: PublicStore[];
  newArrivals: CatalogProduct[];
  whyPickPack: IHomepageTrustItem[];
}
