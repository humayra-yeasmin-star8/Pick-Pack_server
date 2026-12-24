import { ObjectId } from "mongodb";
import { db } from "../../config/db.ts";

export interface IOrderItem {
  productId?: ObjectId | string;
  name?: string;
  imageUrl?: string;
  unit?: string;
  unitPrice?: number;
  price?: number;
  quantity?: number;
  discount?: number;
  lineTotal?: number;
}

export interface IOrderPricing {
  subtotal?: number;
  discountTotal?: number;
  deliveryCharge?: number;
  finalTotal?: number;
  finalPayableAmount?: number;
  currency?: string;
}

export interface IOrderStatusEvent {
  status: string;
  at?: Date | string;
  /** Older entries written by the store manager API. */
  changedAt?: Date | string;
  byUserId?: ObjectId | string;
  role?: string;
  note?: string;
}

export interface IOrder {
  _id: ObjectId | string;

  orderNumber: string;
  customerUserId: ObjectId | string;
  storeId: ObjectId | string;
  storeName?: string;

  items?: IOrderItem[];
  pricing?: IOrderPricing;
  deliveryAddress?: object;
  customerNote?: string;

  paymentMethod?: string;
  paymentStatus?: string;
  /** See orders.status.ts. Older documents may use other spellings. */
  orderStatus?: string;
  /** Mirrors the delivery part of `orderStatus`. */
  deliveryStatus?: string;
  /** Optional alias used by some older documents. */
  status?: string;

  statusHistory?: IOrderStatusEvent[];
  /** The key the browser sent, so a repeated submit returns the same order. */
  idempotencyKey?: string;
  /** True when placing the order reduced stock, so cancelling must return it. */
  stockDeducted?: boolean;

  placedAt?: Date | string;
  deliveredAt?: Date | string;
  cancelledAt?: Date | string;
  createdAt: Date | string;
  updatedAt: Date | string;
}

export const orderCollection = db.collection<IOrder>("orders");
