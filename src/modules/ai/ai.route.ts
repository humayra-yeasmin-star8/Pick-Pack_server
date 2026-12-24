import { Router } from "express";

import { handle, sendSuccess } from "../../lib/http.ts";
import { requireAuth, requireRole } from "../../middlewares/index.ts";
import { chat, countRequest, readMessages } from "./ai.service.ts";

export const aiRouter = Router();

aiRouter.post(
  "/chat",
  requireAuth,
  requireRole(["customer"]),
  handle(async (req, res) => {
    const messages = readMessages((req.body as Record<string, unknown> | undefined)?.messages);
    countRequest(req.user!.id);
    // Only the conversation is passed on, nothing about the customer.
    sendSuccess(req, res, await chat(messages));
  }),
);
