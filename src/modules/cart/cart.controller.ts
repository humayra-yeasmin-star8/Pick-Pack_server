import type { Request } from "express";

import { handle, HttpError, sendSuccess } from "../../lib/http.ts";
import * as cartService from "./cart.service.ts";

function readQuantity(value: unknown): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 1) {
    throw new HttpError(400, "VALIDATION_ERROR", "quantity must be a whole number of at least 1.");
  }
  return value;
}

function body(req: Request): Record<string, unknown> {
  return (req.body ?? {}) as Record<string, unknown>;
}

const getCart = handle(async (req, res) => {
  sendSuccess(req, res, await cartService.getCart(req.user!.id));
});

const addItem = handle(async (req, res) => {
  const { productId, quantity = 1 } = body(req);
  if (typeof productId !== "string" || !productId.trim()) {
    throw new HttpError(400, "VALIDATION_ERROR", "productId is required.");
  }
  sendSuccess(
    req,
    res,
    await cartService.addItem(req.user!.id, productId.trim(), readQuantity(quantity)),
  );
});

const updateItem = handle(async (req, res) => {
  const quantity = readQuantity(body(req).quantity);
  sendSuccess(
    req,
    res,
    await cartService.updateItem(req.user!.id, req.params.productId as string, quantity),
  );
});

const removeItem = handle(async (req, res) => {
  sendSuccess(
    req,
    res,
    await cartService.removeItem(req.user!.id, req.params.productId as string),
  );
});

const clearCart = handle(async (req, res) => {
  sendSuccess(req, res, await cartService.clearCart(req.user!.id));
});

export default { getCart, addItem, updateItem, removeItem, clearCart };
