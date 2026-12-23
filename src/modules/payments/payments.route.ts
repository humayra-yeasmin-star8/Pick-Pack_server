import { Router } from "express";
import paymentsController from "./payments.controller.ts";
import {
  requireAuth,
  requireRole,
  requireCustomerResourceOwnership,
  requireStoreManagerResourceOwnership,
} from "../../middlewares/index.ts";

export const paymentsRouter = Router();

// --- SSLCommerz initiation ---
// Customer can initiate payment for own order
// Store Manager can initiate for support (proposed)
paymentsRouter.post(
  "/sslcommerz/initiate",
  requireCustomerResourceOwnership(),
  paymentsController.initiatePayment
);

// --- SSLCommerz callbacks (gateway server-to-server, may not require user session) ---
// These verify signature/validation independently
// POST /api/v1/payments/sslcommerz/ipn - SSLCommerz IPN (signature-verified)
// POST /api/v1/payments/sslcommerz/success - Browser callback after successful payment
// POST /api/v1/payments/sslcommerz/fail - Browser callback after failed payment
// POST /api/v1/payments/sslcommerz/cancel - Browser callback after cancelled payment

// --- Payment per-transaction ---
// GET /api/v1/orders/:orderId/payment - Get payment summary
// Customer (own order), Store Manager (own store order), Admin
paymentsRouter.get(
  "/orders/:orderId/payment",
  requireAuth,
  requireRole(["customer", "store_manager", "admin"]),
  paymentsController.getPaymentSummary
);

// GET /api/v1/admin/payments/transactions - List/search payment transactions
// Admin only
paymentsRouter.get(
  "/admin/payments/transactions",
  requireAuth,
  requireRole(["admin"]),
  paymentsController.listTransactions
);

// GET /api/v1/stores/:storeId/payments/transactions - List store-related transactions
// Store Manager (own store) only
paymentsRouter.get(
  "/stores/:storeId/payments/transactions",
  requireAuth,
  requireRole(["store_manager"]),
  requireStoreManagerResourceOwnership(),
  paymentsController.listStoreTransactions
);

// POST /api/v1/payments/:transactionId/reconcile - Admin/manual reconciliation action
// Admin only
paymentsRouter.patch(
  "/:transactionId/reconcile",
  requireAuth,
  requireRole(["admin"]),
  paymentsController.reconcileTransaction
);