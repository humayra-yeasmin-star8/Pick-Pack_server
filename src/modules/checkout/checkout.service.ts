import { ObjectId, type Filter } from "mongodb";

import type { DeliveryAddress } from "../../lib/address.ts";
import { HttpError } from "../../lib/http.ts";
import { idCandidates } from "../../lib/ids.ts";
import { cartCollection, type CartView } from "../cart/cart.interface.ts";
import { getCart } from "../cart/cart.service.ts";
import { orderCollection, type IOrder } from "../orders/orders.interface.ts";
import { inTransaction, toCustomerOrder, type CustomerOrder } from "../orders/orders.service.ts";
import { createCodPayment } from "../payments/payments.service.ts";
import { productCollection, type IProduct } from "../products/products.interface.ts";

/** Flat charge in BDT, as on existing orders, until the rule is decided (B-003). */
export const DELIVERY_CHARGE = 60;

function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function priceCheckout(cart: CartView) {
  return {
    subtotal: cart.subtotal,
    discountTotal: cart.discountTotal,
    deliveryCharge: DELIVERY_CHARGE,
    finalTotal: roundMoney(cart.subtotal - cart.discountTotal + DELIVERY_CHARGE),
    currency: "BDT",
  };
}

function assertCanOrder(cart: CartView): void {
  if (cart.items.length === 0) {
    throw new HttpError(409, "CART_EMPTY", "Your cart is empty.");
  }
  const gone = cart.items.find((item) => !item.available);
  if (gone) {
    throw new HttpError(422, "PRODUCT_UNAVAILABLE", `${gone.name} is no longer available. Remove it from your cart.`);
  }
  const short = cart.items.find((item) => item.quantity > item.stockQuantity);
  if (short) throw insufficientStock(short.name);
  if (new Set(cart.items.map((item) => item.storeId)).size > 1) {
    throw new HttpError(409, "CART_STORE_CONFLICT", "An order can only have items from one store.");
  }
}

function insufficientStock(name: string): HttpError {
  return new HttpError(422, "INSUFFICIENT_STOCK", `There is not enough ${name} in stock. Update your cart.`);
}

export async function previewCheckout(userId: string) {
  const cart = await getCart(userId);
  assertCanOrder(cart);
  return { ...cart, pricing: priceCheckout(cart) };
}

export interface PlaceOrderInput {
  deliveryAddress: DeliveryAddress;
  customerNote: string;
  idempotencyKey: string;
  /** The total the customer agreed to. */
  expectedTotal: number;
  paymentMethod: "cod" | "sslcommerz";
}

async function findPlacedOrder(userId: string, idempotencyKey: string): Promise<CustomerOrder | null> {
  const order = await orderCollection.findOne({ customerUserId: userId, idempotencyKey });
  return order ? toCustomerOrder(order, order.storeName ?? "") : null;
}

export async function placeOrder(userId: string, input: PlaceOrderInput): Promise<CustomerOrder> {
  const placed = await findPlacedOrder(userId, input.idempotencyKey);
  if (placed) return placed;

  const savedCart = await cartCollection.findOne({ _id: userId });
  const cart = await getCart(userId);
  // A repeated submit can find the cart already emptied by the first one.
  if (!savedCart || cart.items.length === 0) {
    const repeated = await findPlacedOrder(userId, input.idempotencyKey);
    if (repeated) return repeated;
  }
  assertCanOrder(cart);

  const pricing = priceCheckout(cart);
  if (pricing.finalTotal !== input.expectedTotal) {
    throw new HttpError(409, "PRICE_CHANGED", "Prices in your cart just changed. Check the new total and try again.");
  }

  const now = new Date();
  const _id = new ObjectId();
  const store = cart.items[0]!;
  const isCod = input.paymentMethod === "cod";
  const order: IOrder = {
    _id,
    orderNumber: `PP-${now.toISOString().slice(0, 10).replaceAll("-", "")}-${_id.toHexString().slice(-6).toUpperCase()}`,
    customerUserId: userId,
    storeId: store.storeId,
    storeName: store.storeName,
    items: cart.items.map((item) => ({
      productId: item.productId,
      name: item.name,
      imageUrl: item.imageUrl,
      unit: item.unit,
      unitPrice: item.unitPrice,
      price: item.originalPrice,
      quantity: item.quantity,
      discount: roundMoney((item.originalPrice - item.unitPrice) * item.quantity),
      lineTotal: item.lineTotal,
    })),
    pricing,
    deliveryAddress: input.deliveryAddress,
    ...(input.customerNote ? { customerNote: input.customerNote } : {}),
    paymentMethod: input.paymentMethod,
    paymentStatus: isCod ? "unpaid" : "pending",
    orderStatus: "pending",
    status: "pending",
    statusHistory: [
      { status: "pending", at: now, byUserId: userId, role: "customer", note: `Order placed (${isCod ? "cash on delivery" : "online payment"}).` },
    ],
    idempotencyKey: input.idempotencyKey,
    stockDeducted: true,
    placedAt: now,
    createdAt: now,
    updatedAt: now,
  };

  try {
    await inTransaction(async (session) => {
      // Taking the cart first means only one of two simultaneous submits wins,
      // and `updatedAt` proves the cart is still the one that was priced.
      const taken = await cartCollection.deleteOne(
        { _id: userId, updatedAt: savedCart!.updatedAt },
        { session },
      );
      if (taken.deletedCount === 0) {
        throw new HttpError(409, "CART_CONFLICT", "Your cart just changed. Please check it and try again.");
      }
      for (const item of cart.items) {
        const reserved = await productCollection.updateOne(
          {
            _id: { $in: idCandidates(item.productId) },
            isActive: { $ne: false },
            stockQuantity: { $gte: item.quantity },
          } as Filter<IProduct>,
          { $inc: { stockQuantity: -item.quantity } },
          { session },
        );
        if (reserved.modifiedCount === 0) throw insufficientStock(item.name);
      }
      await orderCollection.insertOne(order, { session });
      if (isCod) await createCodPayment(order, now, session);
    });
  } catch (error) {
    if (error instanceof HttpError && error.code === "CART_CONFLICT") {
      const repeated = await findPlacedOrder(userId, input.idempotencyKey);
      if (repeated) return repeated;
    }
    throw error;
  }
  return toCustomerOrder(order, store.storeName);
}
