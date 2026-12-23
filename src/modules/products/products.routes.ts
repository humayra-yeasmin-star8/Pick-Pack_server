import { Router } from "express";
import productController from "./products.controller.ts";
import {
  requireAuth,
  requireRole,
} from "../../middlewares/index.ts";

export const productsRouter = Router();

// --- Public product browsing (no ownership check needed, just auth + visibility rules) ---
// GET /api/v1/products - List/search public products (approved stores only)
// Open to all authenticated users + public
productsRouter.get("/", requireAuth, requireRole(["customer", "store_manager", "admin"]), productController.getAllProducts);

// GET /api/v1/products/:productId - Get public product detail
productsRouter.get("/:productId", requireAuth, requireRole(["customer", "store_manager", "admin"]), productController.getProductById);

// --- Store Manager product operations (own store only) ---
// Applied after requireAuth + requireRole("store_manager") + requireStoreManagerStoreOwnership
// These are mounted with the SM auth context in the main routes index

// POST /api/v1/stores/:storeId/products - Create product in own store
// This route is defined in the main routes index, not here

// PATCH /api/v1/stores/:storeId/products/:productId - Update own store product
// This route is defined in the main routes index, not here

// PATCH /api/v1/stores/:storeId/products/:productId/inventory - Update stock quantity
// This route is defined in the main routes index, not here

// PATCH /api/v1/stores/:storeId/products/:productId/status - Activate/deactivate product
// This route is defined in the main routes index, not here