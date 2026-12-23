import { Router } from "express";
import categoryController from "./categories.controller.ts";
import {
  requireAuth,
  requireRole,
} from "../../middlewares/index.ts";

export const categoriesRouter = Router();

// --- Public category listing ---
// GET /api/v1/categories - List categories (public/customer)
// Open to all authenticated users
categoriesRouter.get("/", requireAuth, requireRole(["customer", "store_manager", "admin"]), categoryController.listCategories);

// --- Admin-only category CRUD ---
// POST /api/v1/admin/categories - Create category
// Admin only
categoriesRouter.post("/", requireAuth, requireRole(["admin"]), categoryController.createCategory);

// PATCH /api/v1/admin/categories/:categoryId - Update category
// Admin only
categoriesRouter.patch(
  "/:categoryId",
  requireAuth,
  requireRole(["admin"]),
  categoryController.updateCategory
);

// PATCH /api/v1/admin/categories/:categoryId/status - Activate/deactivate category
// Admin only
categoriesRouter.patch(
  "/:categoryId/status",
  requireAuth,
  requireRole(["admin"]),
  categoryController.updateCategoryStatus
);