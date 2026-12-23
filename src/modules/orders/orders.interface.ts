import { ObjectId } from "mongodb";
import { db } from "../../config/db.ts";

/**
 * Order status enums are still Pending (UQ-002 / B-002), so status fields are
 * intentionally kept as strings. Consumers must treat unknown values safely.
 */
export interface IOrderItem {
  productId?: ObjectId | string;
  name?: string;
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
  byUserId?: ObjectId | string;
  role?: string;
  note?: string;
}

export interface IOrder {
  _id: ObjectId;

  orderNumber: string;
  customerUserId: ObjectId | string;
  storeId: ObjectId | string;

  items?: IOrderItem[];
  pricing?: IOrderPricing;
  deliveryAddress?: Record<string, unknown>;

  paymentMethod?: string;
  paymentStatus?: string;
  orderStatus?: string;
  /** Delivery status option for the MVP working decision (packing/delivery_ongoing/delivered). */
  deliveryStatus?: string;
  /** Optional alias used by some order writers. */
  status?: string;

  statusHistory?: IOrderStatusEvent[];

  placedAt?: Date | string;
  createdAt: Date | string;
  updatedAt: Date | string;
}

export const orderCollection = db.collection<IOrder>("orders");
