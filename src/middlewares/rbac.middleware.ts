import type { Request, Response, NextFunction } from "express";
import { requireAuth } from "./auth.middleware.ts";

/**
 * Middleware to check if the authenticated user has one of the allowed roles.
 * Shorthand for `requireAuth` + role check combined.
 * Returns 401 if not authenticated, 403 if role mismatch.
 * 
 * @param allowedRoles - Array of roles allowed to access the endpoint
 * @example requireOneOfRoles(["store_manager", "admin"])
 */
export function requireOneOfRoles(
  allowedRoles: ("customer" | "store_manager" | "admin")[]
) {
  return async (req: Request, res: Response, next: NextFunction) => {
    // First verify authentication
    await requireAuth(req, res, async () => {
      if (!req.user) {
        return;
      }

      if (!allowedRoles.includes(req.user.role)) {
        res.status(403).json({
          success: false,
          error: {
            code: "FORBIDDEN",
            message: "Authenticated user lacks the required permission.",
            requestId: req.headers["x-request-id"] as string || "",
            timestamp: new Date().toISOString(),
          },
        });
        return;
      }

      next();
    });
  };
}

/**
 * Middleware to check if the authenticated user has ALL of the allowed roles.
 * (Use requireOneOfRoles for "any of these roles" logic.)
 */
export function requireAllRoles(
  allowedRoles: ("customer" | "store_manager" | "admin")[]
) {
  return async (req: Request, res: Response, next: NextFunction) => {
    // First verify authentication
    await requireAuth(req, res, async () => {
      const user = req.user;
      if (!user) {
        return;
      }

      const hasAllRoles = allowedRoles.every((role) => role === user.role);

      if (!hasAllRoles) {
        res.status(403).json({
          success: false,
          error: {
            code: "FORBIDDEN",
            message: "Authenticated user lacks the required permission.",
            requestId: req.headers["x-request-id"] as string || "",
            timestamp: new Date().toISOString(),
          },
        });
        return;
      }

      next();
    });
  };
}

/**
 * Convenience helpers - check for specific single role
 */
export function isCustomer(req: Request): boolean {
  return req.user?.role === "customer";
}

export function isStoreManager(req: Request): boolean {
  return req.user?.role === "store_manager";
}

export function isAdmin(req: Request): boolean {
  return req.user?.role === "admin";
}