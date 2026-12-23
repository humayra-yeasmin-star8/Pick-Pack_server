import { Router } from "express";
import { availabilityRouter } from "../availability/availability.route.ts";
import { productsRouter } from "../products/products.routes.ts";
import { paymentsRouter } from "../payments/payments.route.ts";
import { discountsRouter } from "../discounts/discounts.route.ts";
import { homepageRouter } from "../homepage/homepage.route.ts";

const router = Router();

router.use("/homepage", homepageRouter);
router.use("/availability", availabilityRouter);
router.use("/products", productsRouter);
router.use("/payments", paymentsRouter);
router.use("/discounts", discountsRouter);

export default router;
