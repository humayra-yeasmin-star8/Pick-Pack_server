import type { Request, Response } from "express";
import { fromNodeHeaders } from "better-auth/node";

import * as adminService from "./admin.service.ts";
import { HttpError } from "../../lib/http.ts";
import type { QueryParams } from "./admin.service.ts";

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

      console.error("Admin API error:", error);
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

function query(req: Request): QueryParams {
  return req.query as QueryParams;
}

function body(req: Request): Record<string, unknown> {
  return (req.body ?? {}) as Record<string, unknown>;
}

function param(req: Request, key: string): string {
  const value = req.params[key];
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

const getDashboardSummary = handle(async (req, res) => {
  const summary = await adminService.getDashboardSummary();
  sendSuccess(req, res, summary);
});

const listUsers = handle(async (req, res) => {
  const result = await adminService.listUsers(query(req));
  sendSuccess(req, res, result.items, { pagination: result.pagination });
});

const updateUserStatus = handle(async (req, res) => {
  const user = await adminService.updateUserStatus(
    param(req, "userId"),
    body(req).status,
    req.user?.id ?? "",
  );
  sendSuccess(req, res, user);
});

const updateUserRole = handle(async (req, res) => {
  const user = await adminService.updateUserRole(
    param(req, "userId"),
    body(req).role,
    req.user?.id ?? "",
  );
  sendSuccess(req, res, user);
});

const listStores = handle(async (req, res) => {
  const result = await adminService.listStores(query(req));
  sendSuccess(req, res, result.items, { pagination: result.pagination });
});

const updateStoreStatus = handle(async (req, res) => {
  const store = await adminService.updateStoreStatus(
    param(req, "storeId"),
    body(req).status,
    req.user?.id ?? "",
  );
  sendSuccess(req, res, store);
});

const listProducts = handle(async (req, res) => {
  const result = await adminService.listProducts(query(req));
  sendSuccess(req, res, result.items, { pagination: result.pagination });
});

const updateProductStatus = handle(async (req, res) => {
  const product = await adminService.updateProductStatus(
    param(req, "productId"),
    body(req).isActive,
  );
  sendSuccess(req, res, product);
});

const listOrders = handle(async (req, res) => {
  const result = await adminService.listOrders(query(req));
  sendSuccess(req, res, result.items, { pagination: result.pagination });
});

const getOrderById = handle(async (req, res) => {
  const order = await adminService.getOrderById(param(req, "orderId"));
  sendSuccess(req, res, order);
});

const listTransactions = handle(async (req, res) => {
  const result = await adminService.listTransactions(query(req));
  sendSuccess(req, res, result.items, { pagination: result.pagination });
});

const getProfile = handle(async (req, res) => {
  const profile = await adminService.getProfile(req.user?.id ?? "");
  sendSuccess(req, res, profile);
});

const updateProfile = handle(async (req, res) => {
  const profile = await adminService.updateProfile(
    req.user?.id ?? "",
    body(req),
    fromNodeHeaders(req.headers),
  );
  sendSuccess(req, res, profile);
});

const adminController = {
  getDashboardSummary,
  listUsers,
  updateUserStatus,
  updateUserRole,
  listStores,
  updateStoreStatus,
  listProducts,
  updateProductStatus,
  listOrders,
  getOrderById,
  listTransactions,
  getProfile,
  updateProfile,
};

export default adminController;
