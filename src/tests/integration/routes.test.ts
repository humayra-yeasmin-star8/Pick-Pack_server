import test, { after, before, mock } from "node:test";
import assert from "node:assert/strict";
import { disconnectFromMongoDB } from "../../config/db.ts";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";

import app from "../../app.ts";
import { auth } from "../../modules/auth/auth.ts";

type TestUser = {
  id: string;
  role: "customer" | "store_manager" | "admin";
  storeIds?: string[];
  status?: "active" | "blocked";
};

let server: Server;
let baseUrl = "";

before(async () => {
  mock.method(auth.api, "getSession", async (context: unknown) => {
    const headers = (context as { headers?: Headers }).headers;
    const id = headers?.get("x-test-user-id");
    if (!id) return null;

    const role = headers?.get("x-test-role") ?? "customer";
    const storeIds =
      headers
        ?.get("x-test-store-ids")
        ?.split(",")
        .map((storeId) => storeId.trim())
        .filter(Boolean) ?? [];

    return {
      session: {
        id: "session-1",
        userId: id,
        token: "test-session",
        expiresAt: new Date(Date.now() + 3_600_000),
        createdAt: new Date(),
        updatedAt: new Date(),
        ipAddress: "",
        userAgent: "",
      },
      user: {
        id,
        email: `${id}@example.com`,
        emailVerified: true,
        name: "Test User",
        image: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        role,
        storeIds,
        status: headers?.get("x-test-status") ?? "active",
      },
    } as never;
  });

  await new Promise<void>((resolve) => {
    server = app.listen(0, () => resolve());
  });
  const address = server.address() as AddressInfo;
  baseUrl = `http://127.0.0.1:${address.port}`;
});

after(async () => {
  await new Promise<void>((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
  await disconnectFromMongoDB();
  mock.restoreAll();
});

async function request(
  path: string,
  options: { method?: string; user?: TestUser } = {}
) {
  const headers: Record<string, string> = {};
  if (options.user) {
    headers["x-test-user-id"] = options.user.id;
    headers["x-test-role"] = options.user.role;
    if (options.user.storeIds?.length) {
      headers["x-test-store-ids"] = options.user.storeIds.join(",");
    }
    if (options.user.status) {
      headers["x-test-status"] = options.user.status;
    }
  }

  const response = await fetch(`${baseUrl}${path}`, {
    method: options.method ?? "GET",
    headers,
  });
  const text = await response.text();

  let body: unknown = null;
  if (text) {
    try {
      body = JSON.parse(text);
    } catch {
      body = text;
    }
  }

  return { status: response.status, body };
}

function errorCode(body: unknown): string | undefined {
  return (body as { error?: { code?: string } } | null)?.error?.code;
}

test("1. Authentication: protected API routes reject unauthenticated requests", async (t) => {
  const protectedRoutes: Array<{ method: string; path: string }> = [
    { method: "GET", path: "/api/v1/cart" },
    { method: "POST", path: "/api/v1/cart/items" },
    { method: "GET", path: "/api/v1/discounts" },
    {
      method: "POST",
      path: "/api/v1/payments/sslcommerz/initiate",
    },
    {
      method: "GET",
      path: "/api/v1/payments/admin/payments/transactions",
    },
    { method: "GET", path: "/api/v1/admin/dashboard/summary" },
    { method: "GET", path: "/api/v1/admin/users" },
    { method: "GET", path: "/api/v1/admin/profile" },
  ];

  for (const route of protectedRoutes) {
    await t.test(`${route.method} ${route.path} returns 401`, async () => {
      const response = await request(route.path, { method: route.method });
      assert.equal(response.status, 401);
      assert.equal(errorCode(response.body), "UNAUTHORIZED");
    });
  }
});

test("1b. Public active discounts feed is accessible without authentication", async () => {
  const response = await request("/api/v1/discounts/active");
  assert.equal(response.status, 200);
  const body = response.body as { data?: unknown };
  assert.equal(Array.isArray(body.data), true);
});

test("2. Role authorization: customers cannot access admin or store-manager routes", async (t) => {
  const customer: TestUser = { id: "customer-1", role: "customer" };

  await t.test("customer is rejected from admin payments route", async () => {
    const response = await request(
      "/api/v1/payments/admin/payments/transactions",
      { user: customer }
    );
    assert.equal(response.status, 403);
    assert.equal(errorCode(response.body), "FORBIDDEN");
  });

  await t.test("customer is rejected from admin management routes", async () => {
    const response = await request("/api/v1/admin/users", { user: customer });
    assert.equal(response.status, 403);
    assert.equal(errorCode(response.body), "FORBIDDEN");
  });

  await t.test("customer is rejected from store-manager payments route", async () => {
    const response = await request(
      "/api/v1/payments/stores/store-1/payments/transactions",
      { user: customer }
    );
    assert.equal(response.status, 403);
    assert.equal(errorCode(response.body), "FORBIDDEN");
  });

  await t.test("store manager is rejected from admin payments route", async () => {
    const response = await request(
      "/api/v1/payments/admin/payments/transactions",
      {
        user: {
          id: "manager-1",
          role: "store_manager",
          storeIds: ["store-1"],
        },
      }
    );
    assert.equal(response.status, 403);
    assert.equal(errorCode(response.body), "FORBIDDEN");
  });
});

test("3. Store ownership: a store manager cannot access another manager's store", async (t) => {
  const manager: TestUser = {
    id: "manager-1",
    role: "store_manager",
    storeIds: ["store-1"],
  };

  await t.test("other store is rejected with 403", async () => {
    const response = await request(
      "/api/v1/payments/stores/store-2/payments/transactions",
      { user: manager }
    );
    assert.equal(response.status, 403);
    assert.equal(
      (
        response.body as {
          error?: { message?: string };
        }
      ).error?.message,
      "Store Manager can access only own store's resources."
    );
  });

  await t.test("own store passes middleware", async () => {
    const response = await request(
      "/api/v1/payments/stores/store-1/payments/transactions",
      { user: manager }
    );
    assert.equal(response.status, 501);
  });
});

test("4. Customer ownership: customer scope is enforced", async (t) => {
  await t.test("customer passes customer-only payment initiation middleware", async () => {
    const response = await request("/api/v1/payments/sslcommerz/initiate", {
      method: "POST",
      user: { id: "customer-1", role: "customer" },
    });
    assert.equal(response.status, 400);
  });

  await t.test("store manager is rejected from customer-only payment initiation", async () => {
    const response = await request("/api/v1/payments/sslcommerz/initiate", {
      method: "POST",
      user: {
        id: "manager-1",
        role: "store_manager",
        storeIds: ["store-1"],
      },
    });
    assert.equal(response.status, 403);
    assert.equal(errorCode(response.body), "FORBIDDEN");
  });
});

test("5. Admin access: admins can access intended protected routes", async (t) => {
  const admin: TestUser = { id: "admin-1", role: "admin" };

  await t.test("admin can list all discounts", async () => {
    const response = await request("/api/v1/discounts", { user: admin });
    assert.equal(response.status, 200);
  });

  await t.test("admin passes admin payments middleware", async () => {
    const response = await request(
      "/api/v1/payments/admin/payments/transactions",
      { user: admin }
    );
    assert.equal(response.status, 501);
  });

  await t.test("admin passes payment reconciliation middleware", async () => {
    const response = await request("/api/v1/payments/tx-1/reconcile", {
      method: "PATCH",
      user: admin,
    });
    assert.equal(response.status, 501);
  });

  await t.test("customer is rejected from payment reconciliation", async () => {
    const response = await request("/api/v1/payments/tx-1/reconcile", {
      method: "PATCH",
      user: { id: "customer-1", role: "customer" },
    });
    assert.equal(response.status, 403);
    assert.equal(errorCode(response.body), "FORBIDDEN");
  });
});

test("6. Account status: blocked accounts lose access to protected routes", async (t) => {
  await t.test("blocked store manager is rejected from manager routes", async () => {
    const response = await request(
      "/api/v1/payments/stores/store-1/payments/transactions",
      {
        user: {
          id: "manager-1",
          role: "store_manager",
          storeIds: ["store-1"],
          status: "blocked",
        },
      }
    );
    assert.equal(response.status, 403);
    assert.equal(errorCode(response.body), "ACCOUNT_BLOCKED");
  });

  await t.test("blocked customer is rejected from customer routes", async () => {
    const response = await request("/api/v1/payments/sslcommerz/initiate", {
      method: "POST",
      user: { id: "customer-1", role: "customer", status: "blocked" },
    });
    assert.equal(response.status, 403);
    assert.equal(errorCode(response.body), "ACCOUNT_BLOCKED");
  });

  await t.test("active manager still passes manager middleware", async () => {
    const response = await request(
      "/api/v1/payments/stores/store-1/payments/transactions",
      {
        user: {
          id: "manager-1",
          role: "store_manager",
          storeIds: ["store-1"],
          status: "active",
        },
      }
    );
    assert.equal(response.status, 501);
  });
});
