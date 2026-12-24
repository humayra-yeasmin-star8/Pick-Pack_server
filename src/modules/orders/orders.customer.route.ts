import { Router } from "express";
import { requireAuth } from "../../middlewares/index.ts";
import { db } from "../../config/db.ts";
import { orderCollection } from "./orders.interface.ts";

const router = Router();

// GET /api/v1/orders/stats - Get order statistics for current customer
router.get("/stats", requireAuth, async (req, res) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({
        success: false,
        error: { code: "UNAUTHORIZED", message: "User ID not found in session" },
      });
    }

    const filter: any = { customerUserId: userId };

    // Count total orders
    const totalOrders = await orderCollection.countDocuments(filter);

    // Count pending orders (status = pending or orderStatus = pending)
    const pendingOrders = await orderCollection.countDocuments({
      ...filter,
      $or: [{ orderStatus: "pending" }, { status: "pending" }],
    });

    // Count completed orders (status = delivered or completed, or orderStatus = delivered or completed)
    const completedOrders = await orderCollection.countDocuments({
      ...filter,
      $or: [
        { orderStatus: { $in: ["delivered", "completed"] } },
        { status: { $in: ["delivered", "completed"] } },
      ],
    });

    // Count cancelled orders (status = cancelled or canceled, or orderStatus = cancelled or canceled)
    const cancelledOrders = await orderCollection.countDocuments({
      ...filter,
      $or: [
        { orderStatus: { $in: ["cancelled", "canceled"] } },
        { status: { $in: ["cancelled", "canceled"] } },
      ],
    });

    return res.status(200).json({
      success: true,
      data: {
        totalOrders,
        pendingOrders,
        completedOrders,
        cancelledOrders,
      },
      meta: {
        requestId: (req.headers["x-request-id"] as string) || "",
        timestamp: new Date().toISOString(),
      },
    });
  } catch (error) {
    console.error("Error fetching order stats:", error);
    return res.status(500).json({
      success: false,
      error: { code: "INTERNAL_ERROR", message: "Failed to fetch order statistics" },
    });
  }
});

// GET /api/v1/orders/recent - Get recent orders for current customer
router.get("/recent", requireAuth, async (req, res) => {
  try {
    const userId = (req as any).user?.id;
    const limit = Number((req as any).query?.limit) || 5;

    if (!userId) {
      return res.status(401).json({
        success: false,
        error: { code: "UNAUTHORIZED", message: "User ID not found in session" },
      });
    }

    const filter: any = { customerUserId: userId };

    const recentOrders = await orderCollection
      .find(filter)
      .sort({ createdAt: -1 })
      .limit(limit)
      .toArray();

    const orderDocs = recentOrders.map((order) => ({
      orderId: order._id.toString(),
      orderNumber: order.orderNumber,
      date: order.createdAt instanceof Date ? order.createdAt.toISOString() : order.createdAt,
      total: order.pricing?.finalPayableAmount ?? order.pricing?.finalTotal ?? 0,
      status: order.orderStatus ?? order.status ?? "pending",
      paymentStatus: order.paymentStatus,
      itemsCount: (order.items ?? []).reduce(
        (total, item) => total + (item.quantity ?? 0),
        0
      ),
    }));

    return res.status(200).json({
      success: true,
      data: { orders: orderDocs },
      meta: {
        requestId: (req.headers["x-request-id"] as string) || "",
        timestamp: new Date().toISOString(),
      },
    });
  } catch (error) {
    console.error("Error fetching recent orders:", error);
    return res.status(500).json({
      success: false,
      error: { code: "INTERNAL_ERROR", message: "Failed to fetch recent orders" },
    });
  }
});

export default router;
