import { Router } from "express";

import { requireAuth, requireRole } from "../../middlewares/index.ts";
import cartController from "./cart.controller.ts";

const router = Router();

// The cart is always the signed-in customer's own; no id is accepted.
router.use(requireAuth, requireRole(["customer"]));

router.get("/", cartController.getCart);
router.delete("/", cartController.clearCart);
router.post("/items", cartController.addItem);
router.patch("/items/:productId", cartController.updateItem);
router.delete("/items/:productId", cartController.removeItem);

export default router;
