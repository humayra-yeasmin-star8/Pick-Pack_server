import { Router } from "express";

import { handle, sendSuccess } from "../../lib/http.ts";
import { requireAuth, requireRole } from "../../middlewares/index.ts";
import * as ordersService from "./orders.service.ts";

const router = Router();

// Every query is limited to the signed-in customer's own orders.
router.use(requireAuth, requireRole(["customer"]));

router.get(
  "/",
  handle(async (req, res) => {
    const { items, pagination } = await ordersService.listCustomerOrders(
      req.user!.id,
      req.query as Record<string, unknown>,
    );
    sendSuccess(req, res, items, { pagination });
  }),
);

router.get(
  "/stats",
  handle(async (req, res) => {
    sendSuccess(req, res, await ordersService.getCustomerStats(req.user!.id));
  }),
);

router.get(
  "/:orderId",
  handle(async (req, res) => {
    sendSuccess(req, res, await ordersService.getCustomerOrder(req.user!.id, req.params.orderId as string));
  }),
);

router.post(
  "/:orderId/cancel",
  handle(async (req, res) => {
    sendSuccess(req, res, await ordersService.cancelCustomerOrder(req.user!.id, req.params.orderId as string));
  }),
);

export default router;
