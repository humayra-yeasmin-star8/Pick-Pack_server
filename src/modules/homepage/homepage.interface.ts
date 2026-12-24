import type { CatalogProduct } from "../products/products.interface.ts";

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

export interface IHomepageStore {
  id: string;
  name: string;
  slug: string;
  logoUrl: string;
  coverImageUrl: string;
  location: string;
  rating: number;
  reviewCount: number;
  deliveryTime: string;
  tags: string[];
  isFeatured: boolean;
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
  stores: IHomepageStore[];
  newArrivals: CatalogProduct[];
  whyPickPack: IHomepageTrustItem[];
}
