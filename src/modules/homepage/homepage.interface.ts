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

export interface IHomepageProduct {
  id: string;
  name: string;
  description: string;
  categoryName: string;
  storeId: string;
  storeName: string;
  price: number;
  originalPrice?: number;
  discountPercent?: number;
  unit: string;
  imageUrl: string;
  rating: number;
  reviewCount: number;
  inStock: boolean;
  tag?: string;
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
  popularProducts: IHomepageProduct[];
  freshPicks: IHomepageProduct[];
  bestDeals: IHomepageProduct[];
  stores: IHomepageStore[];
  newArrivals: IHomepageProduct[];
  whyPickPack: IHomepageTrustItem[];
}
