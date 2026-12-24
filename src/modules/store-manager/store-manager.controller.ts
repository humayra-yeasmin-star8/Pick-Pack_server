import type { Request, Response } from "express";

import * as storeManagerService from "./store-manager.service.ts";
import { HttpError } from "../../lib/http.ts";

type Handler = (req: Request, res: Response) => Promise<void>;

function requestId(req: Request): string {
  return (req.headers["x-request-id"] as string) || "";
}

function errorEnvelope(req: Request, code: string, message: string) {
  return {
    success: false,
    error: {
      code,
      message,
      requestId: requestId(req),
      timestamp: new Date().toISOString(),
    },
  };
}

function sendSuccess<T>(
  req: Request,
  res: Response,
  data: T,
  meta?: Record<string, unknown>,
) {
  res.status(200).json({
    success: true,
    data,
    meta: {
      requestId: requestId(req),
      timestamp: new Date().toISOString(),
      ...meta,
    },
  });
}

function handle(handler: Handler): Handler {
  return async (req, res) => {
    try {
      await handler(req, res);
    } catch (error) {
      if (error instanceof HttpError) {
        res
          .status(error.status)
          .json(errorEnvelope(req, error.code, error.message));
        return;
      }
      console.error("Store manager API error:", error);
      res
        .status(500)
        .json(
          errorEnvelope(
            req,
            "INTERNAL_ERROR",
            "An unexpected error occurred.",
          ),
        );
    }
  };
}

function actor(req: Request): { userId: string; storeIds: string[] } {
  return {
    userId: req.user?.id ?? "",
    storeIds: req.user?.storeIds ?? [],
  };
}

const getDashboardSummary = handle(async (req, res) => {
  const { userId, storeIds } = actor(req);
  const data = await storeManagerService.getDashboardSummary(userId, storeIds);
  sendSuccess(req, res, data);
});

const listProducts = handle(async (req, res) => {
  const { userId, storeIds } = actor(req);
  const result = await storeManagerService.listProducts(
    userId,
    req.query as Record<string, unknown>,
    storeIds,
  );
  sendSuccess(req, res, result.items, { pagination: result.pagination });
});

const getProduct = handle(async (req, res) => {
  const { userId, storeIds } = actor(req);
  const data = await storeManagerService.getProduct(
    userId,
    req.params.productId as string,
    storeIds,
  );
  sendSuccess(req, res, data);
});

const createProduct = handle(async (req, res) => {
  const { userId, storeIds } = actor(req);
  const data = await storeManagerService.createProduct(
    userId,
    (req.body ?? {}) as Record<string, unknown>,
    storeIds,
  );
  res.status(201).json({
    success: true,
    data,
    meta: {
      requestId: requestId(req),
      timestamp: new Date().toISOString(),
    },
  });
});

const updateProduct = handle(async (req, res) => {
  const { userId, storeIds } = actor(req);
  const data = await storeManagerService.updateProduct(
    userId,
    req.params.productId as string,
    (req.body ?? {}) as Record<string, unknown>,
    storeIds,
  );
  sendSuccess(req, res, data);
});

const deleteProduct = handle(async (req, res) => {
  const { userId, storeIds } = actor(req);
  const data = await storeManagerService.deleteProduct(
    userId,
    req.params.productId as string,
    storeIds,
  );
  sendSuccess(req, res, data);
});

const listOrders = handle(async (req, res) => {
  const { userId, storeIds } = actor(req);
  const result = await storeManagerService.listOrders(
    userId,
    req.query as Record<string, unknown>,
    storeIds,
  );
  sendSuccess(req, res, result.items, { pagination: result.pagination });
});

const getOrder = handle(async (req, res) => {
  const { userId, storeIds } = actor(req);
  sendSuccess(
    req,
    res,
    await storeManagerService.getOrder(userId, req.params.orderId as string, storeIds),
  );
});

const updateOrderStatus = handle(async (req, res) => {
  const { userId, storeIds } = actor(req);
  const body = (req.body ?? {}) as Record<string, unknown>;
  const data = await storeManagerService.updateOrderStatus(
    userId,
    req.params.orderId as string,
    body,
    storeIds,
  );
  sendSuccess(req, res, data);
});

const getProfile = handle(async (req, res) => {
  const { userId, storeIds } = actor(req);
  const data = await storeManagerService.getProfile(userId, storeIds);
  sendSuccess(req, res, data);
});

const updateProfile = handle(async (req, res) => {
  const { userId, storeIds } = actor(req);
  const data = await storeManagerService.updateProfile(
    userId,
    (req.body ?? {}) as Record<string, unknown>,
  );
  sendSuccess(req, res, data);
});

export default {
  getDashboardSummary,
  listProducts,
  getProduct,
  createProduct,
  updateProduct,
  deleteProduct,
  listOrders,
  getOrder,
  updateOrderStatus,
  getProfile,
  updateProfile,
};
