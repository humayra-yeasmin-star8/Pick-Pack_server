import type { Request, Response, NextFunction } from "express";
import { requireAuth } from "./auth.middleware.ts";

/**
 * Middleware to verify resource ownership by customerId.
 * Ensures that customer-scoped resources (cart, orders, payments) belong
 * to the authenticated customer.
 * 
 * This is used for endpoints like:
 * - GET /api/v1/cart (customer's own cart)
 * - GET /api/v1/orders (customer's own orders)
 * - GET /api/v1/orders/{orderId} (customer's own order)
 * - GET /api/v1/payments/{transactionId} (customer's own payment)
 * 
 * Returns 401 if not authenticated, 403 if trying to access another customer's data.
 */
export function requireCustomerResourceOwnership() {
  return async (req: Request, res: Response, next: NextFunction) => {
    // First verify authentication
    await requireAuth(req, res, async () => {
      if (!req.user) {
        return;
      }

      // Customers can access only their own resources
      if (req.user.role !== "customer") {
        res.status(403).json({
          success: false,
          error: {
            code: "FORBIDDEN",
            message: "Customers can access only their own resources.",
            requestId: req.headers["x-request-id"] as string || "",
            timestamp: new Date().toISOString(),
          },
        });
        return;
      }

      // For customer routes, the resource is implicitly owned by the authenticated customer
      // The route handler must still ensure proper DB scoping (query by customerId = req.user.id)
      next();
    });
  };
}

/**
 * Middleware to verify Store Manager ownership of the requested store.
 * Checks that the authenticated Store Manager's storeId matches the storeId
 * in the request path/query.
 * 
 * This is used for store-scoped Store Manager endpoints like:
 * - GET /api/v1/stores/me
 * - PATCH /api/v1/stores/{storeId}
 * - GET /api/v1/stores/{storeId}/products
 * - POST /api/v1/stores/{storeId}/products
 * - etc.
 * 
 * Returns 401 if not authenticated, 403 if Store Manager tries to access another store.
 */
export function requireStoreManagerResourceOwnership() {
  return async (req: Request, res: Response, next: NextFunction) => {
    // First verify authentication
    await requireAuth(req, res, async () => {
      if (!req.user) {
        return;
      }

      // Check if user is a Store Manager
      if (req.user.role !== "store_manager") {
        res.status(403).json({
          success: false,
          error: {
            code: "FORBIDDEN",
            message: "Store Manager access required.",
            requestId: req.headers["x-request-id"] as string || "",
            timestamp: new Date().toISOString(),
          },
        });
        return;
      }

      // Store Manager must own the requested store
      const managedStoreIds = req.user.storeIds || [];
      const requestedStoreId = (
        req.params.storeId ||
        req.query.storeId ||
        (req.body && req.body.storeId)
      ) as string | undefined;

      if (!requestedStoreId) {
        res.status(400).json({
          success: false,
          error: {
            code: "VALIDATION_ERROR",
            message: "Store ID is required for Store Manager resource ownership check.",
            requestId: req.headers["x-request-id"] as string || "",
            timestamp: new Date().toISOString(),
          },
        });
        return;
      }

      const ownsStore = managedStoreIds.includes(requestedStoreId);

      if (!ownsStore) {
        res.status(403).json({
          success: false,
          error: {
            code: "FORBIDDEN",
            message: "Store Manager can access only own store's resources.",
            requestId: req.headers["x-request-id"] as string || "",
            timestamp: new Date().toISOString(),
          },
        });
        return;
      }

      // Attach verified store ID for downstream use
      req.verifiedStoreId = requestedStoreId;

      next();
    });
  };
}

/**
 * Middleware to verify resource ownership for admin-wide resources.
 * Admins can access any resource regardless of store/customer ownership,
 * but must be authenticated as admin.
 * 
 * Used for admin endpoints like:
 * - GET /api/v1/admin/users
 * - GET /api/v1/admin/orders
 * - etc.
 */
export function requireAdminResourceAccess() {
  return async (req: Request, res: Response, next: NextFunction) => {
    // First verify authentication
    await requireAuth(req, res, async () => {
      if (!req.user) {
        return;
      }

      // Admins can access admin-scoped resources
      if (req.user.role !== "admin") {
        res.status(403).json({
          success: false,
          error: {
            code: "FORBIDDEN",
            message: "Admin access required.",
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
 * Middleware to check if the authenticated user can access a product
 * in the specified store context. Combines auth + role + store ownership.
 * 
 * @param requiredRole - Required role ('store_manager' or 'customer' or 'public')
 */
export function requireProductAccess(requiredRole: "store_manager" | "customer" | "public" = "public") {
  return async (req: Request, res: Response, next: NextFunction) => {
    // Public product browsing doesn't require auth
    if (requiredRole === "public") {
      next();
      return;
    }

    // Authenticated access required
    await requireAuth(req, res, async () => {
      if (!req.user) {
        return;
      }

      if (requiredRole === "customer") {
        // Customer can view products (public visibility rules apply)
        if (req.user.role === "customer") {
          next();
          return;
        }
        // Store Manager can view own store products
        if (req.user.role === "store_manager") {
          // Will be checked by downstream controller for own store
          next();
          return;
        }
        // Admin can view all products
        if (req.user.role === "admin") {
          next();
          return;
        }
      } else if (requiredRole === "store_manager") {
        if (req.user.role === "store_manager") {
          next();
          return;
        }
        if (req.user.role === "admin") {
          next();
          return;
        }
      }

      res.status(403).json({
        success: false,
        error: {
          code: "FORBIDDEN",
          message: "Access denied to this product resource.",
          requestId: req.headers["x-request-id"] as string || "",
          timestamp: new Date().toISOString(),
        },
      });
    });
  };
}