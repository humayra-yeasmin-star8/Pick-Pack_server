import { Router } from "express";

import { requireAdminResourceAccess } from "../../middlewares/index.ts";
import categoryController from "../categories/categories.controller.ts";
import adminController from "./admin.controller.ts";

export const adminRouter = Router();

// Every admin endpoint requires an authenticated admin account. Blocked
// accounts are rejected by requireAuth before reaching the controller.
adminRouter.use(requireAdminResourceAccess());

adminRouter.get("/dashboard/summary", adminController.getDashboardSummary);

adminRouter.get("/users", adminController.listUsers);
adminRouter.patch("/users/:userId/status", adminController.updateUserStatus);

adminRouter.patch("/users/:userId/role", adminController.updateUserRole);

adminRouter.get("/categories", categoryController.listAllCategories);
adminRouter.post("/categories", categoryController.createCategory);
adminRouter.patch("/categories/:categoryId", categoryController.updateCategory);
adminRouter.patch("/categories/:categoryId/status", categoryController.updateCategory);
adminRouter.delete("/categories/:categoryId", categoryController.deleteCategory);

adminRouter.get("/stores", adminController.listStores);
adminRouter.patch("/stores/:storeId/status", adminController.updateStoreStatus);

adminRouter.get("/products", adminController.listProducts);
adminRouter.patch(
  "/products/:productId/status",
  adminController.updateProductStatus,
);

adminRouter.get("/orders", adminController.listOrders);
adminRouter.get("/orders/:orderId", adminController.getOrderById);

adminRouter.get("/transactions", adminController.listTransactions);

adminRouter.get("/profile", adminController.getProfile);
adminRouter.patch("/profile", adminController.updateProfile);
