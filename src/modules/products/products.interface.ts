import { ObjectId } from "mongodb";
import { db } from "../../config/db.ts";

export interface IProduct {
  _id: ObjectId | string;

  name: string;
  slug?: string;
  description?: string;

  storeId: ObjectId | string;
  categoryId: ObjectId | string;

  price: number;
  /** Optional sale price applied when lower than the base price. */
  discountedPrice?: number | null;
  stockQuantity: number;

  unit?: string;
  imageUrl?: string | null;
  imageUrls?: string[];
  rating?: number;
  reviewCount?: number;
  tag?: string;

  isActive: boolean;

  createdAt: Date | string;
  updatedAt: Date | string;
}

/** A product as shown to shoppers. `price` is what the customer pays. */
export interface CatalogProduct {
  id: string;
  slug: string;
  name: string;
  description: string;
  categoryId: string;
  categoryName: string;
  categorySlug: string;
  storeId: string;
  storeName: string;
  price: number;
  /** Set only when the product is on sale. */
  originalPrice?: number;
  discountPercent?: number;
  unit: string;
  imageUrl: string;
  rating: number;
  reviewCount: number;
  stockQuantity: number;
  inStock: boolean;
  tag?: string;
}

export const productCollection = db.collection<IProduct>("products");
