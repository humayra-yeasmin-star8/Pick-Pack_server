import { Router } from "express";
import discountController from "./discounts.controller.ts";
import {
  requireAuth,
  requireRole,
  requireStoreManagerResourceOwnership,
} from "../../middlewares/index.ts";

export const discountsRouter = Router();

// --- Store Manager discount rules for own store ---
// GET /api/v1/stores/:storeId/discount-rules - List store discount rules
// Store Manager (own store) only
discountsRouter.get(
  "/stores/:storeId/discount-rules",
  requireAuth,
  requireRole(["store_manager"]),
  requireStoreManagerResourceOwnership(),
  discountController.listDiscountRules
);

// POST /api/v1/stores/:storeId/discount-rules - Create Friday category discount rule
// Store Manager (own store) only
discountsRouter.post(
  "/stores/:storeId/discount-rules",
  requireAuth,
  requireRole(["store_manager"]),
  requireStoreManagerResourceOwnership(),
  discountController.createDiscountRule
);

// PATCH /api/v1/stores/:storeId/discount-rules/:ruleId - Update discount rule
// Store Manager (own store) only
discountsRouter.patch(
  "/stores/:storeId/discount-rules/:ruleId",
  requireAuth,
  requireRole(["store_manager"]),
  requireStoreManagerResourceOwnership(),
  discountController.updateDiscountRule
);

// PATCH /api/v1/stores/:storeId/discount-rules/:ruleId/status - Activate/deactivate rule
// Store Manager (own store) only
discountsRouter.patch(
  "/stores/:storeId/discount-rules/:ruleId/status",
  requireAuth,
  requireRole(["store_manager"]),
  requireStoreManagerResourceOwnership(),
  discountController.updateDiscountRuleStatus
);