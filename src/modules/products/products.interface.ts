
import { ObjectId } from "mongodb";
import { db } from "../../config/db.ts";

export interface IProduct {
  _id:string;

  name: string;
  description?: string;

  storeId: string;
  categoryId: string;

  price: number;
  stockQuantity: number;

  unit?: string;
  imageUrl?: string;

  isActive: boolean;

  createdAt: string;
  updatedAt: string;
}

 export const productCollection=db.collection<IProduct>('products');
