import { db } from "../../config/db.ts";

export interface ICartItem {
  productId: string;
  /** Shown only if the product later becomes unavailable. */
  name: string;
  quantity: number;
}

/**
 * Prices are not stored: they are read from the product on every request.
 * `_id` is the customer id, so a customer can never have two carts.
 */
export interface ICart {
  _id: string;
  customerUserId: string;
  storeId: string;
  items: ICartItem[];
  createdAt: Date;
  updatedAt: Date;
}

export interface CartLine {
  id: string;
  productId: string;
  name: string;
  storeId: string;
  storeName: string;
  imageUrl: string;
  unit: string;
  quantity: number;
  stockQuantity: number;
  unitPrice: number;
  originalPrice: number;
  lineTotal: number;
  /** False when the product or its store is no longer visible. */
  available: boolean;
}

export interface CartView {
  items: CartLine[];
  itemCount: number;
  subtotal: number;
  discountTotal: number;
  total: number;
}

export const cartCollection = db.collection<ICart>("cart");
