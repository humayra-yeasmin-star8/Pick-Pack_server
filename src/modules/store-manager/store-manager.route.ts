import { Router } from "express";

import { requireAuth, requireRole } from "../../middlewares/index.ts";
import storeManagerController from "./store-manager.controller.ts";

export const storeManagerRouter = Router();

// Every store-manager endpoint requires an authenticated store manager account.
// Ownership (own store only) is enforced in the service layer.
storeManagerRouter.use(requireAuth, requireRole(["store_manager"]));

storeManagerRouter.get("/dashboard/summary", storeManagerController.getDashboardSummary);

storeManagerRouter.get("/products", storeManagerController.listProducts);
storeManagerRouter.post("/products", storeManagerController.createProduct);
storeManagerRouter.get("/products/:productId", storeManagerController.getProduct);
storeManagerRouter.patch("/products/:productId", storeManagerController.updateProduct);
storeManagerRouter.delete("/products/:productId", storeManagerController.deleteProduct);

storeManagerRouter.get("/orders", storeManagerController.listOrders);
storeManagerRouter.get("/orders/:orderId", storeManagerController.getOrder);
storeManagerRouter.patch("/orders/:orderId/status", storeManagerController.updateOrderStatus);

storeManagerRouter.get("/profile", storeManagerController.getProfile);
storeManagerRouter.patch("/profile", storeManagerController.updateProfile);
