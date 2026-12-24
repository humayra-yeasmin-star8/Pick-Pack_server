import type { ClientSession, Filter } from "mongodb";

import { idCandidates } from "../../lib/ids.ts";
import type { IOrder } from "../orders/orders.interface.ts";
import { paymentCollection, type Payment } from "./payments.interface.ts";

const loadAllPayments = async () => paymentCollection.find({}).toArray();

function codPayment(order: IOrder, now: Date): Omit<Payment, "status" | "updatedAt"> {
  return {
    orderId: String(order._id),
    customerId: String(order.customerUserId),
    storeId: String(order.storeId),
    gateway: "cod",
    transactionId: `COD-${order.orderNumber}`,
    amount: order.pricing?.finalTotal ?? 0,
    currency: "BDT",
    createdAt: now,
  };
}

/** Every cash on delivery order gets a record, unpaid until it is delivered. */
export async function createCodPayment(order: IOrder, now: Date, session: ClientSession): Promise<void> {
  await paymentCollection.insertOne(
    { ...codPayment(order, now), status: "UNPAID", updatedAt: now },
    { session },
  );
}

/**
 * Records the outcome of an order's payment. Online payments are settled by
 * their gateway, so only an unfinished one can be closed here, as cancelled.
 */
export async function closeOrderPayment(
  order: IOrder,
  status: "PAID" | "CANCELLED",
  now: Date,
  session: ClientSession,
): Promise<void> {
  const isCod = order.paymentMethod === "cod";
  await paymentCollection.updateOne(
    {
      orderId: { $in: idCandidates(String(order._id)) },
      ...(isCod ? { gateway: "cod" } : { status: { $in: ["PENDING", "INITIATED"] } }),
    } as Filter<Payment>,
    {
      $set: { status, updatedAt: now, ...(status === "PAID" ? { paidAt: now } : {}) },
      // Orders placed before payment records existed get theirs now.
      ...(isCod ? { $setOnInsert: codPayment(order, now) } : {}),
    },
    { session, upsert: isCod },
  );
}

export default { loadAllPayments };
