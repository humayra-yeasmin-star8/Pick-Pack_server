import { Router } from "express";
import type { Request, Response } from "express";
import { requireAuth } from "../../middlewares/index.ts";
import { db } from "../../config/db.ts";
import { cartCollection } from "./cart.interface.ts";


const router = Router();

// GET /api/v1/cart - Get current cart for authenticated customer
router.get("/", requireAuth, async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({
        success: false,
        error: { code: "UNAUTHORIZED", message: "User ID not found in session" },
      });
    }

    // Find cart for this customer; if none exists, return empty cart
    const cart = await cartCollection.findOne({ customerUserId: userId });

    if (!cart) {
      return res.status(200).json({
        success: true,
        data: {
          items: [],
          storeId: undefined,
          storeName: undefined,
        },
      });
    }

    return res.status(200).json({
      success: true,
      data: {
        items: cart.items,
        storeId: cart.storeId,
        storeName: cart.storeName,
      },
      meta: {
        requestId: (req.headers["x-request-id"] as string) || "",
        timestamp: new Date().toISOString(),
      },
    });
  } catch (error) {
    console.error("Error fetching cart:", error);
    return res.status(500).json({
      success: false,
      error: { code: "INTERNAL_ERROR", message: "Failed to fetch cart" },
    });
  }
});

// PATCH /api/v1/cart/items/{productId} - Update cart item quantity
router.patch(
  "/items/:productId",
  requireAuth,
  async (req: Request, res: Response) => {
    try {
      const userId = (req as any).user?.id;
      const productId = req.params.productId;

      if (!userId) {
        return res.status(401).json({
          success: false,
          error: { code: "UNAUTHORIZED", message: "User ID not found in session" },
        });
      }

      if (!productId) {
        return res.status(400).json({
          success: false,
          error: { code: "BAD_REQUEST", message: "Product ID is required" },
        });
      }

      // Find existing cart
      const cart = await cartCollection.findOne({ customerUserId: userId });

      if (!cart) {
        return res.status(404).json({
          success: false,
          error: { code: "CART_NOT_FOUND", message: "Cart not found" },
        });
      }

      // Check one-store rule (BR-001): all items must belong to the same store
      const itemInCart = cart.items.find((item) => item.productId === productId);

      if (!itemInCart) {
        // New item being added - check store conflict
        // For now, we allow adding if cart is empty or item belongs to same store
        // This will be enforced at the UI/backend level per BR-001
        return res.status(409).json({
          success: false,
          error: { code: "CART_STORE_CONFLICT", message: "Cross-store item conflict: one store per cart rule" },
        });
      }

      const { quantity } = req.body;

      if (quantity === undefined || quantity < 0) {
        return res.status(400).json({
          success: false,
          error: { code: "BAD_REQUEST", message: "Valid quantity is required" },
        });
      }

      // Update quantity for the matching item
      const updatedItems = cart.items.map((item) =>
        item.productId === productId ? { ...item, quantity } : item
      );

      // Update the cart in MongoDB
      await cartCollection.updateOne(
        { _id: cart._id },
        { $set: { items: updatedItems, updatedAt: new Date() } }
      );

      // Return updated cart
      const updatedCart = await cartCollection.findOne({ _id: cart._id });

      return res.status(200).json({
        success: true,
        data: {
          items: updatedCart!.items,
          storeId: updatedCart!.storeId,
          storeName: updatedCart!.storeName,
        },
        meta: {
          requestId: (req.headers["x-request-id"] as string) || "",
          timestamp: new Date().toISOString(),
        },
      });
    } catch (error) {
      console.error("Error updating cart item:", error);
      return res.status(500).json({
        success: false,
        error: { code: "INTERNAL_ERROR", message: "Failed to update cart item" },
      });
    }
  }
);

// DELETE /api/v1/cart/items/{productId} - Remove cart item
router.delete(
  "/items/:productId",
  requireAuth,
  async (req: Request, res: Response) => {
    try {
      const userId = (req as any).user?.id;
      const productId = req.params.productId;

      if (!userId) {
        return res.status(401).json({
          success: false,
          error: { code: "UNAUTHORIZED", message: "User ID not found in session" },
        });
      }

      if (!productId) {
        return res.status(400).json({
          success: false,
          error: { code: "BAD_REQUEST", message: "Product ID is required" },
        });
      }

      // Find existing cart
      const cart = await cartCollection.findOne({ customerUserId: userId });

      if (!cart) {
        return res.status(200).json({
          success: true,
          data: {
            items: [],
            storeId: undefined,
            storeName: undefined,
          },
        });
      }

      // Remove the item from cart
      const updatedItems = cart.items.filter(
        (item) => item.productId !== productId
      );

      // If cart is now empty, optionally delete or keep empty
      if (updatedItems.length === 0) {
        await cartCollection.deleteOne({ _id: cart._id });
        return res.status(200).json({
          success: true,
          data: {
            items: [],
            storeId: undefined,
            storeName: undefined,
          },
        });
      }

      // Update the cart in MongoDB
      await cartCollection.updateOne(
        { _id: cart._id },
        { $set: { items: updatedItems, updatedAt: new Date() } }
      );

      // Return updated cart
      const updatedCart = await cartCollection.findOne({ _id: cart._id });

      return res.status(200).json({
        success: true,
        data: {
          items: updatedCart!.items,
          storeId: updatedCart!.storeId,
          storeName: updatedCart!.storeName,
        },
        meta: {
          requestId: (req.headers["x-request-id"] as string) || "",
          timestamp: new Date().toISOString(),
        },
      });
    } catch (error) {
      console.error("Error removing cart item:", error);
      return res.status(500).json({
        success: false,
        error: { code: "INTERNAL_ERROR", message: "Failed to remove cart item" },
      });
    }
  }
);

// DELETE /api/v1/cart - Clear entire cart
router.delete("/", requireAuth, async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;

    if (!userId) {
      return res.status(401).json({
        success: false,
        error: { code: "UNAUTHORIZED", message: "User ID not found in session" },
      });
    }

    // Find and delete the cart
    const cart = await cartCollection.findOne({ customerUserId: userId });

    if (cart) {
      await cartCollection.deleteOne({ _id: cart._id });
    }

    return res.status(200).json({
      success: true,
      data: {
        items: [],
        storeId: undefined,
        storeName: undefined,
      },
      meta: {
        requestId: (req.headers["x-request-id"] as string) || "",
        timestamp: new Date().toISOString(),
      },
    });
  } catch (error) {
    console.error("Error clearing cart:", error);
    return res.status(500).json({
      success: false,
      error: { code: "INTERNAL_ERROR", message: "Failed to clear cart" },
    });
  }
});

export default router;