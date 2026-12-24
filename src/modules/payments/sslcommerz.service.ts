import { randomBytes } from "node:crypto";
import type { Filter } from "mongodb";

import type { DeliveryAddress } from "../../lib/address.ts";
import { HttpError } from "../../lib/http.ts";
import { idCandidates } from "../../lib/ids.ts";
import { orderCollection, type IOrder } from "../orders/orders.interface.ts";
import { inTransaction } from "../orders/orders.service.ts";
import { currentStatus } from "../orders/orders.status.ts";
import { findOpenStores } from "../stores/stores.open.ts";
import { paymentCollection } from "./payments.interface.ts";
import { createPaymentSession, validatePayment } from "./sslcommerz.gateway.ts";

const apiUrl = () => (process.env.BETTER_AUTH_URL ?? "http://localhost:5000").replace(/\/$/, "");

export async function startPayment(customer: { id: string; email: string }, orderId: string) {
  const order = await orderCollection.findOne({
    _id: { $in: idCandidates(orderId) },
    customerUserId: { $in: idCandidates(customer.id) },
  } as Filter<IOrder>);
  // The same answer for a missing order and someone else's order.
  if (!order) throw new HttpError(404, "NOT_FOUND", "Order not found.");
  if (
    order.paymentMethod !== "sslcommerz" ||
    order.paymentStatus === "paid" ||
    currentStatus(order) !== "pending"
  ) {
    throw new HttpError(409, "PAYMENT_NOT_ALLOWED", "This order can't be paid online.");
  }
  // Don't take money for an order that nobody can prepare.
  const openStores = await findOpenStores();
  if (!openStores.some((store) => String(store._id) === String(order.storeId))) {
    throw new HttpError(409, "STORE_CLOSED", "This store is closed right now, so this order can't be paid.");
  }

  const now = new Date();
  const amount = order.pricing?.finalTotal ?? 0;
  const address = order.deliveryAddress as DeliveryAddress;
  // SSLCommerz needs a new reference for every attempt, at most 30 characters.
  const transactionId = `${order.orderNumber}-${randomBytes(3).toString("hex").toUpperCase()}`;
  const callback = `${apiUrl()}/api/v1/payments/sslcommerz`;

  // Saved first, so a result can always be matched to an order.
  await paymentCollection.insertOne({
    orderId: String(order._id),
    customerId: customer.id,
    storeId: String(order.storeId),
    gateway: "sslcommerz",
    transactionId,
    amount,
    currency: "BDT",
    status: "INITIATED",
    createdAt: now,
    updatedAt: now,
  });

  try {
    const { redirectUrl, sessionKey } = await createPaymentSession({
      total_amount: amount.toFixed(2),
      currency: "BDT",
      tran_id: transactionId,
      success_url: `${callback}/success`,
      fail_url: `${callback}/fail`,
      cancel_url: `${callback}/cancel`,
      ipn_url: `${callback}/ipn`,
      emi_option: "0",
      cus_name: address.fullName.slice(0, 50),
      cus_email: customer.email,
      cus_phone: address.phone,
      cus_add1: address.addressLine.slice(0, 50),
      cus_city: address.city.slice(0, 50),
      cus_postcode: address.postalCode || "1000",
      cus_country: "Bangladesh",
      shipping_method: "NO",
      num_of_item: String(order.items?.length ?? 1),
      product_name: `Order ${order.orderNumber}`,
      product_category: "Grocery",
      product_profile: "general",
    });
    await paymentCollection.updateOne({ transactionId }, { $set: { sessionKey } });
    return { redirectUrl };
  } catch (error) {
    await closeAttempt(transactionId, "FAILED");
    throw error;
  }
}

/** Marks an unfinished attempt as failed or cancelled. A paid one never changes. */
export async function closeAttempt(transactionId: string, status: "FAILED" | "CANCELLED") {
  await paymentCollection.updateOne(
    { transactionId, gateway: "sslcommerz", status: "INITIATED" },
    { $set: { status, updatedAt: new Date() } },
  );
}

/** Marks an order as paid, but only after SSLCommerz confirms it. Safe to repeat. */
export async function confirmPayment(transactionId: string, valId: string): Promise<boolean> {
  const payment = await paymentCollection.findOne({ transactionId, gateway: "sslcommerz" });
  if (!payment || !valId) return false;
  if (payment.status === "PAID") return true;

  const result = await validatePayment(valId);
  const matches =
    result.isPaid &&
    result.transactionId === transactionId &&
    result.currency === "BDT" &&
    Math.abs(result.amount - payment.amount) < 0.01;
  if (!matches) {
    console.error(`Payment ${transactionId} did not pass validation.`);
    return false;
  }

  const now = new Date();
  await inTransaction(async (session) => {
    // Two messages can arrive together; only the first one changes anything.
    const updated = await paymentCollection.updateOne(
      { transactionId, status: { $ne: "PAID" } },
      {
        $set: {
          status: "PAID",
          paidAt: now,
          updatedAt: now,
          gatewayTransactionId: result.bankTransactionId,
          gatewayResponse: { valId, bankTransactionId: result.bankTransactionId, cardType: result.cardType },
          validation: { isValidated: true, validatedAt: now },
        },
      },
      { session },
    );
    if (updated.modifiedCount === 0) return;
    await orderCollection.updateOne(
      { _id: { $in: idCandidates(String(payment.orderId)) } } as Filter<IOrder>,
      { $set: { paymentStatus: "paid", updatedAt: now } },
      { session },
    );
  });
  return true;
}

/** The website page to show after SSLCommerz sends the customer back. */
export async function resultPage(transactionId: string, result: "success" | "failed" | "cancelled") {
  const web = (process.env.WEB_ORIGIN ?? "http://localhost:3000").replace(/\/$/, "");
  const payment = await paymentCollection.findOne({ transactionId, gateway: "sslcommerz" });
  return payment ? `${web}/orders/${payment.orderId}?payment=${result}` : `${web}/orders`;
}