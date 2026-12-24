import { Router } from "express";

import { requireAuth, requireRole } from "../../middlewares/index.ts";
import { createStoreRegistration } from "./stores.controller.ts";

export const storesRouter = Router();

storesRouter.post(
  "/registrations",
  requireAuth,
  requireRole(["store_manager"]),
  createStoreRegistration,
);
