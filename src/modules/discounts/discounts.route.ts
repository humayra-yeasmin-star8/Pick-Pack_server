import { Router } from "express";
import discountController from "./discounts.controller.ts";
import { optionalAuth, requireAuth, requireRole } from "../../middlewares/index.ts";

export const discountsRouter = Router();

// Public sale-ticker/marketing feed: active discounts only (no sensitive data).
// Keep optional auth so the same endpoint works for guests and logged-in users.
discountsRouter.get(
  "/active",
  optionalAuth,
  requireRole(["customer", "store_manager", "admin"], { optional: true }),
  discountController.getActiveDiscounts
);
discountsRouter.get(
  "/",
  requireAuth,
  requireRole(["customer", "store_manager", "admin"]),
  discountController.getAllDiscounts
);
