import { Router } from "express";

import { handle, sendSuccess } from "../../lib/http.ts";
import { requireAuth } from "../../middlewares/index.ts";
import { getMyProfile, updateMyProfile } from "./users.service.ts";

export const usersRouter = Router();

// "me" always means the signed-in account; no id is accepted.
usersRouter.use("/me", requireAuth);

usersRouter.get(
  "/me",
  handle(async (req, res) => {
    sendSuccess(req, res, await getMyProfile(req.user!.id));
  }),
);

usersRouter.patch(
  "/me",
  handle(async (req, res) => {
    sendSuccess(req, res, await updateMyProfile(req.user!.id, (req.body ?? {}) as Record<string, unknown>));
  }),
);
