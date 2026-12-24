import { Router } from "express";
import { availabilityRouter } from "../availability/availability.route.ts";
import { productsRouter } from "../products/products.routes.ts";
import { paymentsRouter } from "../payments/payments.route.ts";
import { discountsRouter } from "../discounts/discounts.route.ts";
import { homepageRouter } from "../homepage/homepage.route.ts";
import { adminRouter } from "../admin/admin.route.ts";
import { storeManagerRouter } from "../store-manager/store-manager.route.ts";
import { categoriesRouter } from "../categories/categories.routes.ts";
import { uploadsRouter } from "../uploads/uploads.routes.ts";
import { storesRouter } from "../stores/stores.route.ts";
import ordersCustomerRouter from "../orders/orders.customer.route.ts";
import cartRouter from "../cart/cart.route.ts";
import { checkoutRouter } from "../checkout/checkout.route.ts";
import { usersRouter } from "../users/users.route.ts";
import { aiRouter } from "../ai/ai.route.ts";

const router = Router();

router.use("/homepage", homepageRouter);
router.use("/availability", availabilityRouter);
router.use("/products", productsRouter);
router.use("/payments", paymentsRouter);
router.use("/discounts", discountsRouter);
router.use("/admin", adminRouter);
router.use("/store-manager", storeManagerRouter);
router.use("/categories", categoriesRouter);
router.use("/uploads", uploadsRouter);
router.use("/stores", storesRouter);
router.use("/orders", ordersCustomerRouter);
router.use("/cart", cartRouter);
router.use("/checkout", checkoutRouter);
router.use("/users", usersRouter);
router.use("/ai", aiRouter);

export default router;
