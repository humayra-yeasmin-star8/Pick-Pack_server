import type { ClientSession, Filter } from "mongodb";

import { client } from "../../config/db.ts";
import { HttpError } from "../../lib/http.ts";
import { idCandidates } from "../../lib/ids.ts";
import { closeOrderPayment } from "../payments/payments.service.ts";
import { productCollection, type IProduct } from "../products/products.interface.ts";
import { storeCollection, type IStore } from "../stores/stores.interface.ts";
import { orderCollection, type IOrder } from "./orders.interface.ts";
import {
  ORDER_STATUSES,
  assertTransition,
  currentStatus,
  parseOrderStatus,
  storedSpellings,
  type OrderStatus,
} from "./orders.status.ts";

const MAX_PAGE_SIZE = 50;
const CHART_MONTHS = 6;

export interface OrderActor {
  userId: string;
  role: "customer" | "store_manager";
}

/** Either every change below is saved or none is. */
export async function inTransaction<T>(work: (session: ClientSession) => Promise<T>): Promise<T> {
  return client.withSession((session) => session.withTransaction(() => work(session)));
}

function ownedBy(userId: string): Filter<IOrder> {
  return { customerUserId: { $in: idCandidates(userId) } };
}

function iso(value: Date | string | undefined): string | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function orderTotal(order: IOrder): number {
  return order.pricing?.finalTotal ?? order.pricing?.finalPayableAmount ?? 0;
}

async function storeNames(orders: IOrder[]): Promise<Map<string, string>> {
  const ids = orders.flatMap((order) => idCandidates(String(order.storeId)));
  if (ids.length === 0) return new Map();
  const stores = await storeCollection.find({ _id: { $in: ids } } as Filter<IStore>).toArray();
  return new Map(stores.map((store) => [String(store._id), store.name]));
}

export function toCustomerOrder(order: IOrder, storeName: string) {
  const status = currentStatus(order);
  return {
    id: String(order._id),
    orderNumber: order.orderNumber ?? String(order._id),
    storeId: String(order.storeId),
    storeName,
    status,
    paymentMethod: order.paymentMethod ?? "",
    paymentStatus: order.paymentStatus ?? "unpaid",
    // Customers may cancel only before the store accepts the order.
    canCancel: status === "pending" && order.paymentStatus?.toLowerCase() !== "paid",
    items: (order.items ?? []).map((item) => {
      const unitPrice = item.unitPrice ?? item.price ?? 0;
      const quantity = item.quantity ?? 1;
      return {
        productId: String(item.productId ?? ""),
        name: item.name ?? "",
        imageUrl: item.imageUrl ?? "",
        unit: item.unit ?? "",
        unitPrice,
        quantity,
        lineTotal: item.lineTotal ?? unitPrice * quantity,
      };
    }),
    itemCount: (order.items ?? []).reduce((sum, item) => sum + (item.quantity ?? 1), 0),
    pricing: {
      subtotal: order.pricing?.subtotal ?? 0,
      discountTotal: order.pricing?.discountTotal ?? 0,
      deliveryCharge: order.pricing?.deliveryCharge ?? 0,
      finalTotal: orderTotal(order),
    },
    deliveryAddress: order.deliveryAddress ?? null,
    customerNote: order.customerNote ?? "",
    statusHistory: (order.statusHistory ?? []).map((event) => ({
      status: event.status,
      at: iso(event.at ?? event.changedAt),
    })),
    placedAt: iso(order.placedAt ?? order.createdAt),
  };
}

export type CustomerOrder = ReturnType<typeof toCustomerOrder>;

async function withStoreName(order: IOrder): Promise<CustomerOrder> {
  const names = await storeNames([order]);
  return toCustomerOrder(order, names.get(String(order.storeId)) ?? order.storeName ?? "");
}

function readPositive(value: unknown, fallback: number, label: string): number {
  if (value === undefined || value === "") return fallback;
  if (typeof value !== "string" || !/^[1-9]\d{0,6}$/.test(value)) {
    throw new HttpError(400, "VALIDATION_ERROR", `${label} must be a whole number of at least 1.`);
  }
  return Number(value);
}

export function statusFilter(value: unknown): Filter<IOrder> {
  if (value === undefined || value === "") return {};
  const status = parseOrderStatus(value);
  if (!status) {
    throw new HttpError(400, "VALIDATION_ERROR", `status must be one of: ${ORDER_STATUSES.join(", ")}.`);
  }
  const spellings = storedSpellings(status);
  // `orderStatus` wins when an older document has both fields.
  return {
    $or: [
      { orderStatus: { $in: spellings } },
      { orderStatus: { $exists: false }, status: { $in: spellings } },
    ],
  };
}

export async function listCustomerOrders(userId: string, query: Record<string, unknown>) {
  const page = readPositive(query.page, 1, "page");
  const pageSize = Math.min(readPositive(query.pageSize, 10, "pageSize"), MAX_PAGE_SIZE);
  const filter: Filter<IOrder> = { $and: [ownedBy(userId), statusFilter(query.status)] };

  const [orders, totalItems] = await Promise.all([
    orderCollection
      .find(filter)
      // Older documents hold dates as text, which MongoDB sorts separately.
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .toArray(),
    orderCollection.countDocuments(filter),
  ]);
  const names = await storeNames(orders);
  const totalPages = Math.ceil(totalItems / pageSize);
  return {
    items: orders.map((order) =>
      toCustomerOrder(order, names.get(String(order.storeId)) ?? order.storeName ?? ""),
    ),
    pagination: {
      page,
      pageSize,
      totalItems,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1,
    },
  };
}

async function findOwnOrder(userId: string, orderId: string): Promise<IOrder> {
  const order = await orderCollection.findOne({
    _id: { $in: idCandidates(orderId) },
    ...ownedBy(userId),
  } as Filter<IOrder>);
  // The same answer for a missing order and someone else's order.
  if (!order) throw new HttpError(404, "NOT_FOUND", "Order not found.");
  return order;
}

export async function getCustomerOrder(userId: string, orderId: string): Promise<CustomerOrder> {
  return withStoreName(await findOwnOrder(userId, orderId));
}

export async function cancelCustomerOrder(userId: string, orderId: string): Promise<CustomerOrder> {
  const order = await findOwnOrder(userId, orderId);
  if (currentStatus(order) !== "pending") {
    throw new HttpError(
      409,
      "ORDER_STATUS_CONFLICT",
      "This order can no longer be cancelled because the store has already started on it.",
    );
  }
  return withStoreName(
    await changeOrderStatus(order, "cancelled", { userId, role: "customer" }, "Cancelled by the customer."),
  );
}

/**
 * The only place an existing order changes status. Keeps the order, its
 * payment record and the stock in step.
 */
export async function changeOrderStatus(
  order: IOrder,
  next: OrderStatus,
  actor: OrderActor,
  note: string,
): Promise<IOrder> {
  assertTransition(order, next);
  const isDelivery = !["pending", "confirmed", "cancelled"].includes(next);
  const isCod = order.paymentMethod === "cod";
  // A failed online payment keeps its own result.
  const paymentIsOpen = isCod || !["failed", "expired"].includes(order.paymentStatus?.toLowerCase() ?? "");
  const now = new Date();

  return inTransaction(async (session) => {
    const updated = await orderCollection.findOneAndUpdate(
      // Matching the old status stops two people changing one order at once.
      {
        _id: order._id,
        orderStatus: order.orderStatus ?? null,
        status: order.status ?? null,
      } as Filter<IOrder>,
      {
        $set: {
          orderStatus: next,
          status: next,
          updatedAt: now,
          ...(isDelivery ? { deliveryStatus: next } : {}),
          ...(next === "delivered" ? { deliveredAt: now } : {}),
          ...(next === "cancelled" ? { cancelledAt: now, stockDeducted: false } : {}),
          ...(next === "delivered" && isCod ? { paymentStatus: "paid" } : {}),
          ...(next === "cancelled" && paymentIsOpen ? { paymentStatus: "cancelled" } : {}),
        },
        $push: {
          statusHistory: { status: next, at: now, byUserId: actor.userId, role: actor.role, note },
        },
      },
      { returnDocument: "after", session },
    );
    if (!updated) {
      throw new HttpError(409, "ORDER_STATUS_CONFLICT", "This order just changed. Refresh and try again.");
    }

    if (next === "delivered" && isCod) await closeOrderPayment(order, "PAID", now, session);
    if (next === "cancelled") {
      await closeOrderPayment(order, "CANCELLED", now, session);
      if (order.stockDeducted) {
        for (const item of order.items ?? []) {
          await productCollection.updateOne(
            { _id: { $in: idCandidates(String(item.productId)) } } as Filter<IProduct>,
            { $inc: { stockQuantity: item.quantity ?? 0 } },
            { session },
          );
        }
      }
    }
    return updated;
  });
}

/** Totals and the six-month chart for the customer dashboard. */
export async function getCustomerStats(userId: string, now = new Date()) {
  const orders = await orderCollection
    .find(ownedBy(userId), {
      projection: { orderStatus: 1, status: 1, pricing: 1, placedAt: 1, createdAt: 1 },
    })
    .toArray();

  const months = Array.from({ length: CHART_MONTHS }, (_, index) => {
    const date = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (CHART_MONTHS - 1 - index), 1),
    );
    return {
      month: date.toISOString().slice(0, 7),
      label: date.toLocaleString("en-US", { month: "short", timeZone: "UTC" }),
      orders: 0,
      spent: 0,
    };
  });
  const stats = {
    totalOrders: orders.length,
    pendingOrders: 0,
    activeOrders: 0,
    completedOrders: 0,
    cancelledOrders: 0,
    totalSpent: 0,
  };

  for (const order of orders) {
    const status = currentStatus(order);
    if (status === "cancelled") {
      stats.cancelledOrders += 1;
      continue; // Cancelled orders cost nothing.
    }
    if (status === "pending") stats.pendingOrders += 1;
    else if (status === "delivered") stats.completedOrders += 1;
    else stats.activeOrders += 1;

    stats.totalSpent += orderTotal(order);
    const key = iso(order.placedAt ?? order.createdAt)?.slice(0, 7);
    const month = months.find((entry) => entry.month === key);
    if (month) {
      month.orders += 1;
      month.spent += orderTotal(order);
    }
  }
  return { ...stats, monthly: months };
}
