import { Router } from "express";

import { readDeliveryAddress } from "../../lib/address.ts";
import { handle, HttpError, sendSuccess } from "../../lib/http.ts";
import { requireAuth, requireRole } from "../../middlewares/index.ts";
import { placeOrder, previewCheckout } from "./checkout.service.ts";

export const checkoutRouter = Router();

checkoutRouter.use(requireAuth, requireRole(["customer"]));

checkoutRouter.post(
  "/preview",
  handle(async (req, res) => {
    sendSuccess(req, res, await previewCheckout(req.user!.id));
  }),
);

checkoutRouter.post(
  "/place-order",
  handle(async (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const { paymentMethod } = body;
    if (paymentMethod !== "cod" && paymentMethod !== "sslcommerz") {
      throw new HttpError(400, "VALIDATION_ERROR", "Choose a payment method.");
    }
    const { idempotencyKey, expectedTotal, customerNote = "" } = body;
    if (typeof idempotencyKey !== "string" || !/^[\w-]{8,100}$/.test(idempotencyKey)) {
      throw new HttpError(400, "VALIDATION_ERROR", "idempotencyKey is required.");
    }
    if (typeof expectedTotal !== "number" || !Number.isFinite(expectedTotal)) {
      throw new HttpError(400, "VALIDATION_ERROR", "expectedTotal is required.");
    }
    if (typeof customerNote !== "string" || customerNote.length > 500) {
      throw new HttpError(400, "VALIDATION_ERROR", "Order note must be at most 500 characters.");
    }
    const order = await placeOrder(req.user!.id, {
      deliveryAddress: readDeliveryAddress(body.deliveryAddress),
      customerNote: customerNote.trim(),
      idempotencyKey,
      expectedTotal,
      paymentMethod,
    });
    res.status(201);
    sendSuccess(req, res, order);
  }),
);
