import { Router } from "express";

import { handle, sendSuccess } from "../../lib/http.ts";
import { requireAuth, requireRole } from "../../middlewares/index.ts";
import { readQueryString } from "../store-manager/store-manager.validation.ts";
import { createStoreRegistration } from "./stores.controller.ts";
import { listPublicStores } from "./stores.public.service.ts";

export const storesRouter = Router();

// Public store directory.
storesRouter.get(
  "/",
  handle(async (req, res) => {
    const search = readQueryString(req.query, "q")?.slice(0, 100);
    sendSuccess(req, res, await listPublicStores(search));
  }),
);

storesRouter.post(
  "/registrations",
  requireAuth,
  requireRole(["store_manager"]),
  createStoreRegistration,
);
