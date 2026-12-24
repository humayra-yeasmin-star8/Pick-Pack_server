import type { Request, Response } from "express";

import { registerStore } from "./stores.service.ts";
import { validateStoreRegistration } from "./stores.validation.ts";

function envelopeMeta(req: Request) {
  return {
    requestId: (req.headers["x-request-id"] as string) || "",
    timestamp: new Date().toISOString(),
  };
}

function sendError(
  req: Request,
  res: Response,
  status: number,
  code: string,
  message: string,
) {
  res
    .status(status)
    .json({ success: false, error: { code, message, ...envelopeMeta(req) } });
}

export async function createStoreRegistration(req: Request, res: Response) {
  const parsed = validateStoreRegistration(
    (req.body ?? {}) as Record<string, unknown>,
  );
  if (!parsed.ok) {
    sendError(req, res, 400, "VALIDATION_ERROR", parsed.message);
    return;
  }

  try {
    // The owner always comes from the session, never from the request body.
    const store = await registerStore(req.user!.id, parsed.value);
    if (!store) {
      sendError(req, res, 409, "STORE_ALREADY_EXISTS", "You already have a store.");
      return;
    }
    res.status(201).json({ success: true, data: store, meta: envelopeMeta(req) });
  } catch (error) {
    console.error("Store registration error:", error);
    sendError(req, res, 500, "INTERNAL_ERROR", "An unexpected error occurred.");
  }
}
