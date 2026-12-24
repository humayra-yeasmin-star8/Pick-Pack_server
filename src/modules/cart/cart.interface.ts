import { ObjectId } from "mongodb";
import { db } from "../../config/db.ts";

export interface ICartItem {
  productId: ObjectId | string;
  name: string;
  storeId: ObjectId | string;
  storeName: string;
  unitPrice: number;
  quantity: number;
  discount?: number;
  lineTotal: number;
}

export interface ICart {
  _id: ObjectId;
  customerUserId: ObjectId | string;
  storeId: ObjectId | string;
  storeName: string;
  items: ICartItem[];
  createdAt: Date;
  updatedAt: Date;
}

export const cartCollection = db.collection<ICart>("cart");