import { db } from "../../config/db.ts";
export interface IDiscount {
  id: string;
  product: string;
  offer: string;
  isActive: boolean;
}
export const discountCollection = db.collection<IDiscount>('discounts');