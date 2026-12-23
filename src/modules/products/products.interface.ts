
import { ObjectId } from "mongodb";
import { db } from "../../config/db.ts";

export interface IProduct {
  _id:string;

  name: string;
  description?: string;

  storeId: string;
  categoryId: string;

  price: number;
  /** Optional sale price applied when lower than the base price. */
  discountedPrice?: number | null;
  stockQuantity: number;

  unit?: string;
  imageUrl?: string;

  isActive: boolean;

  createdAt: string;
  updatedAt: string;
}

 export const productCollection=db.collection<IProduct>('products');
