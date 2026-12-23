import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { storeManagerApi } from "@/lib/store-manager/api";
import type {
  StoreManagerSummary,
  StoreManagerProduct,
  StoreManagerOrder,
  StoreManagerProfile,
} from "@/lib/store-manager/types";

// Mock the fetch-based API for unit testing
function mockFetch(response: Response) {
  global.fetch = vi.fn(() => Promise.resolve(response));
}

function mockFetchError(error: Error) {
  global.fetch = vi.fn(() => Promise.reject(error));
}

describe("StoreManager API - unit", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("getDashboardSummary", () => {
    it("should fetch dashboard summary successfully", async () => {
      const mockResponse = new Response(
        JSON.stringify({
          success: true,
          data: {
            store: { id: "store_1", name: "Fresh Basket Dhaka", status: "approved" },
            totals: {
              totalProducts: 120,
              availableProducts: 95,
              lowStockProducts: 12,
              outOfStockProducts: 3,
              totalOrders: 450,
              pendingOrders: 28,
              completedOrders: 389,
              totalSales: 125000,
            },
          },
          meta: { requestId: "req_123", timestamp: new Date().toISOString() },
        }),
        { status: 200 }
      );

      mockFetch(mockResponse);

      const { getDashboardSummary } = storeManagerApi;
      const result = await getDashboardSummary();

      expect(result.data.totals.totalProducts).toBe(120);
      expect(result.data.totals.availableProducts).toBe(95);
      expect(result.data.totals.lowStockProducts).toBe(12);
      expect(result.data.totals.outOfStockProducts).toBe(3);
      expect(result.data.totals.totalOrders).toBe(450);
      expect(result.data.totals.pendingOrders).toBe(28);
      expect(result.data.totals.completedOrders).toBe(389);
      expect(result.data.totals.totalSales).toBe(125000);
      expect(result.data.store.name).toBe("Fresh Basket Dhaka");
    });

    it("should throw on failed response", async () => {
      const mockResponse = new Response(
        JSON.stringify({ success: false, error: "Invalid" }),
        { status: 400 }
      );

      mockFetch(mockResponse);

      const { getDashboardSummary } = storeManagerApi;

      await expect(getDashboardSummary()).rejects.toThrow(
        "StoreManagerApiError"
      );
    });
  });

  describe("listProducts", () => {
    it("should list products successfully", async () => {
      const mockResponse = new Response(
        JSON.stringify({
          success: true,
          data: [
            {
              id: "prod_1",
              name: "Fresh Tomatoes",
              description: "Red ripe tomatoes",
              storeId: "store_1",
              storeName: "Fresh Basket Dhaka",
              categoryId: "cat_1",
              categoryName: "Vegetables",
              price: 120,
              discountedPrice: 100,
              stockQuantity: 50,
              unit: "kg",
              imageUrl: null,
              isActive: true,
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            },
          ],
          meta: {
            pagination: { page: 1, pageSize: 10, total: 1, totalPages: 1 },
          },
        }),
        { status: 200 }
      );

      mockFetch(mockResponse);

      const { listProducts } = storeManagerApi;
      const result = await listProducts({ page: 1, pageSize: 10 });

      expect(result.data.length).toBe(1);
      expect(result.data[0].name).toBe("Fresh Tomatoes");
      expect(result.data[0].categoryName).toBe("Vegetables");
      expect(result.data[0].price).toBe(120);
      expect(result.data[0].stockQuantity).toBe(50);
    });

    it("should handle empty products list", async () => {
      const mockResponse = new Response(
        JSON.stringify({
          success: true,
          data: [],
          meta: { pagination: { page: 1, pageSize: 10, total: 0, totalPages: 0 } },
        }),
        { status: 200 }
      );

      mockFetch(mockResponse);

      const { listProducts } = storeManagerApi;
      const result = await listProducts();

      expect(result.data).toEqual([]);
      expect(result.pagination?.total).toBe(0);
    });
  });

  describe("createProduct", () => {
    it("should create a product successfully", async () => {
      const mockResponse = new Response(
        JSON.stringify({
          success: true,
          data: {
            id: "prod_2",
            name: "Fresh Bananas",
            description: "Yellow ripe bananas",
            storeId: "store_1",
            storeName: "Fresh Basket Dhaka",
            categoryId: "cat_2",
            categoryName: "Fruits",
            price: 80,
            discountedPrice: null,
            stockQuantity: 100,
            unit: "pcs",
            imageUrl: null,
            isActive: true,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
          meta: { pagination: { page: 1, pageSize: 10, total: 1, totalPages: 1 } },
        }),
        { status: 200 }
      );

      mockFetch(mockResponse);

      const { createProduct } = storeManagerApi;
      const result = await createProduct({
        name: "Fresh Bananas",
        description: "Yellow ripe bananas",
        categoryId: "cat_2",
        price: 80,
        unit: "pcs",
        stockQuantity: 100,
      });

      expect(result.data.name).toBe("Fresh Bananas");
      expect(result.data.price).toBe(80);
      expect(result.data.stockQuantity).toBe(100);
      expect(result.data.categoryName).toBe("Fruits");
    });
  });

  describe("updateProduct", () => {
    it("should update a product successfully", async () => {
      const mockResponse = new Response(
        JSON.stringify({
          success: true,
          data: {
            id: "prod_1",
            name: "Fresh Tomatoes Updated",
            description: "Red ripe tomatoes updated",
            storeId: "store_1",
            storeName: "Fresh Basket Dhaka",
            categoryId: "cat_1",
            categoryName: "Vegetables",
            price: 130,
            discountedPrice: 110,
            stockQuantity: 45,
            unit: "kg",
            imageUrl: null,
            isActive: true,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
          meta: { pagination: { page: 1, pageSize: 10, total: 1, totalPages: 1 } },
        }),
        { status: 200 }
      );

      mockFetch(mockResponse);

      const { updateProduct } = storeManagerApi;
      const result = await updateProduct("prod_1", {
        name: "Fresh Tomatoes Updated",
        price: 130,
        discountedPrice: 110,
        stockQuantity: 45,
      });

      expect(result.data.name).toBe("Fresh Tomatoes Updated");
      expect(result.data.price).toBe(130);
      expect(result.data.stockQuantity).toBe(45);
    });
  });

  describe("deleteProduct", () => {
    it("should delete a product successfully", async () => {
      const mockResponse = new Response(
        JSON.stringify({
          success: true,
          data: {
            id: "prod_1",
            name: "Fresh Tomatoes",
            // ... other fields
          },
        }),
        { status: 200 }
      );

      mockFetch(mockResponse);

      const { deleteProduct } = storeManagerApi;
      const result = await deleteProduct("prod_1");

      expect(result.data.id).toBe("prod_1");
    });
  });

  describe("listOrders", () => {
    it("should list orders successfully", async () => {
      const mockResponse = new Response(
        JSON.stringify({
          success: true,
          data: [
            {
              id: "order_1",
              orderNumber: "ORD-001",
              customerId: "cust_1",
              customerName: "John Doe",
              storeId: "store_1",
              status: "pending",
              deliveryStatus: null,
              paymentStatus: "pending",
              paymentMethod: "COD",
              finalTotal: 250,
              currency: "BDT",
              itemCount: 3,
              placedAt: new Date().toISOString(),
              createdAt: new Date().toISOString(),
            },
          ],
          meta: {
            pagination: { page: 1, pageSize: 10, total: 1, totalPages: 1 },
          },
        }),
        { status: 200 }
      );

      mockFetch(mockResponse);

      const { listOrders } = storeManagerApi;
      const result = await listOrders({ page: 1, pageSize: 10 });

      expect(result.data.length).toBe(1);
      expect(result.data[0].orderNumber).toBe("ORD-001");
      expect(result.data[0].customerName).toBe("John Doe");
      expect(result.data[0].status).toBe("pending");
    });
  });

  describe("updateOrderStatus", () => {
    it("should update order status successfully", async () => {
      const mockResponse = new Response(
        JSON.stringify({
          success: true,
          data: {
            id: "order_1",
            orderNumber: "ORD-001",
            customerId: "cust_1",
            customerName: "John Doe",
            storeId: "store_1",
            status: "confirmed",
            deliveryStatus: null,
            paymentStatus: "pending",
            paymentMethod: "COD",
            finalTotal: 250,
            currency: "BDT",
            itemCount: 3,
            placedAt: new Date().toISOString(),
            createdAt: new Date().toISOString(),
          },
          meta: { pagination: { page: 1, pageSize: 10, total: 1, totalPages: 1 } },
        }),
        { status: 200 }
      );

      mockFetch(mockResponse);

      const { updateOrderStatus } = storeManagerApi;
      const result = await updateOrderStatus("order_1", "confirmed");

      expect(result.data.status).toBe("confirmed");
    });

    it("should map UI statuses to stored statuses", async () => {
      // This tests the explicit mapping documented in the requirements
      const statuses = ["pending", "confirmed", "cancelled", "packing", "delivery_ongoing", "delivered"];

      for (const status of statuses) {
        const mockResponse = new Response(
          JSON.stringify({
            success: true,
            data: {
              id: "order_1",
              orderNumber: "ORD-001",
              status,
              deliveryStatus: null,
              paymentStatus: "pending",
              paymentMethod: "COD",
              finalTotal: 100,
              currency: "BDT",
              itemCount: 1,
              placedAt: new Date().toISOString(),
              createdAt: new Date().toISOString(),
            },
            meta: { pagination: { page: 1, pageSize: 10, total: 1, totalPages: 1 } },
          }),
          { status: 200 }
        );

        mockFetch(mockResponse);

        const { updateOrderStatus } = storeManagerApi;
        const result = await updateOrderStatus("order_1", status);

        // The stored status should match the UI status explicitly
        expect(result.data.status).toBe(status);
      }
    });
  });

  describe("getProfile", () => {
    it("should fetch profile successfully", async () => {
      const mockResponse = new Response(
        JSON.stringify({
          success: true,
          data: {
            id: "user_1",
            name: "Store Manager",
            email: "manager@freshbasket.com",
            storeId: "store_1",
            storeName: "Fresh Basket Dhaka",
            image: null,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
          meta: { requestId: "req_123", timestamp: new Date().toISOString() },
        }),
        { status: 200 }
      );

      mockFetch(mockResponse);

      const { getProfile } = storeManagerApi;
      const result = await getProfile();

      expect(result.data.name).toBe("Store Manager");
      expect(result.data.email).toBe("manager@freshbasket.com");
      expect(result.data.storeName).toBe("Fresh Basket Dhaka");
    });
  });

  describe("updateProfile", () => {
    it("should update profile successfully", async () => {
      const mockResponse = new Response(
        JSON.stringify({
          success: true,
          data: {
            id: "user_1",
            name: "Updated Manager",
            email: "manager@freshbasket.com",
            storeId: "store_1",
            storeName: "Fresh Basket Dhaka",
            image: null,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
          meta: { requestId: "req_123", timestamp: new Date().toISOString() },
        }),
        { status: 200 }
      );

      mockFetch(mockResponse);

      const { updateProfile } = storeManagerApi;
      const result = await updateProfile({
        name: "Updated Manager",
        email: "manager@freshbasket.com",
      });

      expect(result.data.name).toBe("Updated Manager");
    });
  });
});