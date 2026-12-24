import { Router } from "express";
import paymentsController from "./payments.controller.ts";
import { sslcommerzRouter } from "./sslcommerz.route.ts";
import {
  requireAuth,
  requireRole,
  requireStoreManagerResourceOwnership,
} from "../../middlewares/index.ts";

export const paymentsRouter = Router();

paymentsRouter.use("/sslcommerz", sslcommerzRouter);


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