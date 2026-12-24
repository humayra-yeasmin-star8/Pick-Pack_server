import { HttpError } from "../../lib/http.ts";
import type { IOrder } from "./orders.interface.ts";

export const ORDER_STATUSES = [
  "pending",
  "confirmed",
  "packing",
  "ready_for_delivery",
  "delivery_ongoing",
  "delivered",
  "cancelled",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

/** Working status map while B-002 is pending; change transitions only here. */
const NEXT_STATUSES: Record<OrderStatus, readonly OrderStatus[]> = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["packing", "ready_for_delivery", "cancelled"],
  packing: ["ready_for_delivery", "cancelled"],
  ready_for_delivery: ["delivery_ongoing", "cancelled"],
  delivery_ongoing: ["delivered", "cancelled"],
  delivered: [],
  cancelled: [],
};

/** Other spellings used by the UI and by older order documents. */
const ALIASES: Record<string, OrderStatus> = {
  confirm: "confirmed",
  processing: "packing",
  out_for_delivery: "delivery_ongoing",
  completed: "delivered",
  cancel: "cancelled",
  canceled: "cancelled",
};

export function parseOrderStatus(value: unknown): OrderStatus | null {
  if (typeof value !== "string") return null;
  const key = value.trim().toLowerCase().replace(/[\s-]+/g, "_");
  const status = Object.hasOwn(ALIASES, key) ? ALIASES[key] : key;
  return ORDER_STATUSES.find((known) => known === status) ?? null;
}

/** Every stored spelling of a status, for database filters. */
export function storedSpellings(status: OrderStatus): string[] {
  return [status, ...Object.keys(ALIASES).filter((alias) => ALIASES[alias] === status)];
}

export function currentStatus(order: Pick<IOrder, "orderStatus" | "status">): OrderStatus {
  return parseOrderStatus(order.orderStatus ?? order.status) ?? "pending";
}

/** Refunds are undefined (B-007), so an order that is already paid cannot be cancelled. */
export function nextStatuses(order: IOrder): OrderStatus[] {
  const paid = order.paymentStatus?.toLowerCase() === "paid";
  // An online order must be paid before the store works on it.
  const waiting = order.paymentMethod === "sslcommerz" && !paid;
  return NEXT_STATUSES[currentStatus(order)].filter((next) => (next === "cancelled" ? !paid : !waiting));
}

export function assertTransition(order: IOrder, next: OrderStatus): void {
  if (nextStatuses(order).includes(next)) return;
  const paidCancel = next === "cancelled" && order.paymentStatus?.toLowerCase() === "paid";
  if (order.paymentMethod === "sslcommerz" && order.paymentStatus?.toLowerCase() !== "paid" && next !== "cancelled") {
    throw new HttpError(409, "ORDER_STATUS_CONFLICT", "The customer has not paid for this order yet.");
  }
  throw new HttpError(
    409,
    "ORDER_STATUS_CONFLICT",
    paidCancel
      ? "This order is already paid, so it cannot be cancelled here."
      : `An order that is ${currentStatus(order).replaceAll("_", " ")} cannot be changed to ${next.replaceAll("_", " ")}.`,
  );
}
