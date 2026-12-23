import type { Request, Response, NextFunction } from "express";
import { fromNodeHeaders } from "better-auth/node";
import { auth } from "../modules/auth/auth.ts"; // Adjust to your actual Better Auth configuration path.

// Extend Express Request type to include authenticated user context.
declare global {
  namespace Express {
    interface User {
      id: string;
      email: string | null;
      role: "customer" | "store_manager" | "admin";
      storeIds?: string[];
    }

    interface Request {
      user?: User;
      managedStoreIds?: string[];
      verifiedStoreId?: string;
    }
  }
}

/**
 * Normalize role strings safely.
 */
function normalizeRole(
  role: string | null | undefined
): "customer" | "store_manager" | "admin" {
  if (!role) return "customer";

  const trimmed = role.trim().toLowerCase();

  if (trimmed === "admin") return "admin";
  if (trimmed === "store_manager") return "store_manager";
  if (trimmed === "customer") return "customer";

  return "customer";
}

/**
 * A blocked account keeps a valid session cookie but must not reach any
 * protected functionality. Documents without a status are legacy and active.
 */
function isBlockedAccount(user: { status?: unknown }): boolean {
  return (
    typeof user.status === "string" &&
    user.status.trim().toLowerCase() === "blocked"
  );
}

/**
 * Attach Better Auth user information to Express request.
 */
function attachUser(req: Request, user: typeof auth.$Infer.Session.user) {
  // storeIds is optional because it is not currently configured
  // as an additional field in the supplied Better Auth configuration.
  const userData = user as typeof user & {
    storeIds?: string[];
  };

  req.user = {
    id: userData.id,
    email: userData.email,
    role: normalizeRole(userData.role),
    storeIds: userData.storeIds,
  };
}

/**
 * Middleware to verify Better Auth session.
 * Returns 401 if authentication is missing or invalid.
 */
export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const session = await auth.api.getSession({
      headers: fromNodeHeaders(req.headers),
    });

    if (!session?.user) {
      res.status(401).json({
        success: false,
        error: {
          code: "UNAUTHORIZED",
          message: "Missing or invalid authentication.",
          requestId: (req.headers["x-request-id"] as string) || "",
          timestamp: new Date().toISOString(),
        },
      });
      return;
    }

    if (isBlockedAccount(session.user)) {
      res.status(403).json({
        success: false,
        error: {
          code: "ACCOUNT_BLOCKED",
          message: "This account has been deactivated. Contact support.",
          requestId: (req.headers["x-request-id"] as string) || "",
          timestamp: new Date().toISOString(),
        },
      });
      return;
    }

    attachUser(req, session.user);

    next();
  } catch (error) {
    next(error);
  }
}

/**
 * Optional authentication middleware.
 * Public endpoints remain accessible without a session.
 */
export async function optionalAuth(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const session = await auth.api.getSession({
      headers: fromNodeHeaders(req.headers),
    });

    if (session?.user && !isBlockedAccount(session.user)) {
      attachUser(req, session.user);
    }
  } catch (error) {
    // Authentication is optional for this endpoint.
  }

  next();
}

/**
 * Middleware to check whether the authenticated user
 * has one of the required roles.
 */
export function requireRole(
  allowedRoles: ("customer" | "store_manager" | "admin")[],
  options: { optional?: boolean } = { optional: false }
) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      if (options.optional) {
        next();
        return;
      }

      res.status(401).json({
        success: false,
        error: {
          code: "UNAUTHORIZED",
          message: "Authentication required.",
          requestId: (req.headers["x-request-id"] as string) || "",
          timestamp: new Date().toISOString(),
        },
      });
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      res.status(403).json({
        success: false,
        error: {
          code: "FORBIDDEN",
          message: "Authenticated user lacks the required permission.",
          requestId: (req.headers["x-request-id"] as string) || "",
          timestamp: new Date().toISOString(),
        },
      });
      return;
    }

    next();
  };
}

/**
 * Middleware to verify customer access.
 */
export function requireCustomerOwnership(
  customerIdParam = "customerId"
) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      res.status(401).json({
        success: false,
        error: {
          code: "UNAUTHORIZED",
          message: "Authentication required.",
          requestId: (req.headers["x-request-id"] as string) || "",
          timestamp: new Date().toISOString(),
        },
      });
      return;
    }

    if (req.user.role !== "customer") {
      res.status(403).json({
        success: false,
        error: {
          code: "FORBIDDEN",
          message: "Customers can access only their own resources.",
          requestId: (req.headers["x-request-id"] as string) || "",
          timestamp: new Date().toISOString(),
        },
      });
      return;
    }

    const requestedCustomerId = req.params[customerIdParam];

    if (requestedCustomerId && requestedCustomerId !== req.user.id) {
      res.status(403).json({
        success: false,
        error: {
          code: "FORBIDDEN",
          message: "You cannot access another customer's resources.",
          requestId: (req.headers["x-request-id"] as string) || "",
          timestamp: new Date().toISOString(),
        },
      });
      return;
    }

    next();
  };
}

/**
 * Middleware to verify Store Manager access.
 */
export function requireStoreManagerStoreOwnership() {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      res.status(401).json({
        success: false,
        error: {
          code: "UNAUTHORIZED",
          message: "Authentication required.",
          requestId: (req.headers["x-request-id"] as string) || "",
          timestamp: new Date().toISOString(),
        },
      });
      return;
    }

    if (req.user.role !== "store_manager") {
      res.status(403).json({
        success: false,
        error: {
          code: "FORBIDDEN",
          message: "Store Manager access required.",
          requestId: (req.headers["x-request-id"] as string) || "",
          timestamp: new Date().toISOString(),
        },
      });
      return;
    }

    const managedStoreIds = req.user.storeIds || [];

    req.managedStoreIds = managedStoreIds;

    next();
  };
}

/**
 * Check whether a store belongs to an authenticated Store Manager.
 */
export function isStoreManagerStore(
  storeId: string,
  user: Express.User
): boolean {
  return user.storeIds?.includes(storeId) ?? false;
}

/**
 * Middleware to verify customer resource access.
 */
export function requireCustomerResourceOwnership() {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      res.status(401).json({
        success: false,
        error: {
          code: "UNAUTHORIZED",
          message: "Authentication required.",
          requestId: (req.headers["x-request-id"] as string) || "",
          timestamp: new Date().toISOString(),
        },
      });
      return;
    }

    if (req.user.role !== "customer") {
      res.status(403).json({
        success: false,
        error: {
          code: "FORBIDDEN",
          message: "Customers can access only their own resources.",
          requestId: (req.headers["x-request-id"] as string) || "",
          timestamp: new Date().toISOString(),
        },
      });
      return;
    }

    next();
  };
}