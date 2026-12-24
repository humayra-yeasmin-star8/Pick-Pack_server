import express, { Router, type Request } from "express";

import { handle, HttpError, sendSuccess } from "../../lib/http.ts";
import { requireAuth, requireRole } from "../../middlewares/index.ts";
import { closeAttempt, confirmPayment, resultPage, startPayment } from "./sslcommerz.service.ts";

export const sslcommerzRouter = Router();

/** Reads a field as text, so nobody can send a database query instead. */
function field(req: Request, name: string): string {
  const value = (req.body as Record<string, unknown> | undefined)?.[name];
  return typeof value === "string" ? value : "";
}

sslcommerzRouter.post(
  "/initiate",
  requireAuth,
  requireRole(["customer"]),
  handle(async (req, res) => {
    const orderId = field(req, "orderId");
    if (!orderId) throw new HttpError(400, "VALIDATION_ERROR", "orderId is required.");
    sendSuccess(req, res, await startPayment({ id: req.user!.id, email: req.user!.email ?? "" }, orderId));
  }),
);

// SSLCommerz sends form data, not JSON. It has no login, so nothing below is
// trusted until confirmPayment has checked it with SSLCommerz.
sslcommerzRouter.use(express.urlencoded({ extended: false }));

/** Server to server. Only works when the API has a public address. */
sslcommerzRouter.post(
  "/ipn",
  handle(async (req, res) => {
    const transactionId = field(req, "tran_id");
    const status = field(req, "status");
    if (status === "VALID" || status === "VALIDATED") {
      await confirmPayment(transactionId, field(req, "val_id"));
    } else if (status === "FAILED" || status === "CANCELLED") {
      await closeAttempt(transactionId, status);
    }
    sendSuccess(req, res, { received: true });
  }),
);

sslcommerzRouter.post(
  "/success",
  handle(async (req, res) => {
    const transactionId = field(req, "tran_id");
    // On an error the customer still gets back to their order.
    const paid = await confirmPayment(transactionId, field(req, "val_id")).catch(() => false);
    res.redirect(303, await resultPage(transactionId, paid ? "success" : "failed"));
  }),
);

sslcommerzRouter.post(
  "/fail",
  handle(async (req, res) => {
    const transactionId = field(req, "tran_id");
    await closeAttempt(transactionId, "FAILED");
    res.redirect(303, await resultPage(transactionId, "failed"));
  }),
);

sslcommerzRouter.post(
  "/cancel",
  handle(async (req, res) => {
    const transactionId = field(req, "tran_id");
    await closeAttempt(transactionId, "CANCELLED");
    res.redirect(303, await resultPage(transactionId, "cancelled"));
  }),
);