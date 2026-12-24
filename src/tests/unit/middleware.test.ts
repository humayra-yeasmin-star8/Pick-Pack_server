import test, { after, afterEach, mock } from "node:test";
import assert from "node:assert/strict";
import { client, disconnectFromMongoDB, ensureConnected } from "../../config/db.ts";
import type { NextFunction, Request, Response } from "express";

import { auth } from "../../modules/auth/auth.ts";
import {
  requireAdminResourceAccess,
  requireAuth,
  requireCustomerOwnership,
  requireCustomerResourceOwnership,
  requireRole,
  requireStoreManagerResourceOwnership,
} from "../../middlewares/index.ts";

type TestRole = "customer" | "store_manager" | "admin";

type TestSessionUser = {
  id: string;
  email: string;
  role: TestRole;
  storeIds?: string[];
  status?: "active" | "blocked";
};

type MockRequestOptions = {
  user?: Express.User;
  headers?: Record<string, string>;
  params?: Record<string, string>;
  query?: Record<string, string>;
  body?: Record<string, unknown>;
};

type Middleware = (
  req: Request,
  res: Response,
  next: NextFunction
) => unknown;

function mockSession(user: TestSessionUser | null) {
  return mock.method(auth.api, "getSession", async () => {
    if (!user) return null;
    return {
      session: {
        id: "session-1",
        userId: user.id,
        token: "test-session",
        expiresAt: new Date(Date.now() + 3_600_000),
        createdAt: new Date(),
        updatedAt: new Date(),
        ipAddress: "",
        userAgent: "",
      },
      user: {
        id: user.id,
        email: user.email,
        emailVerified: true,
        name: "Test User",
        image: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        role: user.role,
        storeIds: user.storeIds,
        status: user.status,
      },
    } as never;
  });
}

function createRequest(options: MockRequestOptions = {}): Request {
  return {
    headers: options.headers ?? {},
    params: options.params ?? {},
    query: options.query ?? {},
    body: options.body ?? {},
    user: options.user,
  } as unknown as Request;
}

function createResponse() {
  let statusCode = 200;
  let body: unknown;

  const res = {
    status(code: number) {
      statusCode = code;
      return res;
    },
    json(payload: unknown) {
      body = payload;
      return res;
    },
  } as unknown as Response;

  return {
    res,
    get statusCode() {
      return statusCode;
    },
    get body() {
      return body;
    },
  };
}

async function runMiddleware(
  middleware: Middleware,
  req: Request,
  res: Response
) {
  let nextCalled = false;
  let nextError: unknown;

  await middleware(
    req,
    res,
    ((error?: unknown) => {
      nextCalled = true;
      nextError = error;
    }) as NextFunction
  );

  return { nextCalled, nextError };
}

after(disconnectFromMongoDB);

afterEach(() => {
  mock.restoreAll();
});

test("1. Authentication: unauthenticated requests are rejected", async (t) => {
  await t.test("requireAuth returns 401 when there is no session", async () => {
    mockSession(null);
    const req = createRequest();
    const response = createResponse();

    const result = await runMiddleware(requireAuth, req, response.res);

    assert.equal(response.statusCode, 401);
    assert.equal(
      (response.body as { error?: { code?: string } }).error?.code,
      "UNAUTHORIZED"
    );
    assert.equal(result.nextCalled, false);
  });

  await t.test("requireRole returns 401 when req.user is missing", async () => {
    const req = createRequest();
    const response = createResponse();

    const result = await runMiddleware(
      requireRole(["admin"]),
      req,
      response.res
    );

    assert.equal(response.statusCode, 401);
    assert.equal(result.nextCalled, false);
  });

  await t.test("requireAuth rejects a blocked account even with a valid session", async () => {
    mockSession({
      id: "manager-1",
      email: "manager@example.com",
      role: "store_manager",
      storeIds: ["store-1"],
      status: "blocked",
    });
    const req = createRequest();
    const response = createResponse();

    const result = await runMiddleware(requireAuth, req, response.res);

    assert.equal(response.statusCode, 403);
    assert.equal(
      (response.body as { error?: { code?: string } }).error?.code,
      "ACCOUNT_BLOCKED"
    );
    assert.equal(result.nextCalled, false);
  });

  await t.test("requireAuth attaches the normalized user for a valid session", async () => {
    mockSession({
      id: "customer-1",
      email: "customer@example.com",
      role: "customer",
    });
    const req = createRequest();
    const response = createResponse();

    const result = await runMiddleware(requireAuth, req, response.res);

    assert.equal(result.nextCalled, true);
    assert.deepEqual(req.user, {
      id: "customer-1",
      email: "customer@example.com",
      role: "customer",
      storeIds: undefined,
    });
  });
});

test("2. Role authorization: customers cannot access admin or store-manager routes", async (t) => {
  await t.test("requireRole rejects a customer from an admin-only role list", async () => {
    const req = createRequest({
      user: {
        id: "customer-1",
        email: "customer@example.com",
        role: "customer",
      },
    });
    const response = createResponse();

    const result = await runMiddleware(
      requireRole(["admin"]),
      req,
      response.res
    );

    assert.equal(response.statusCode, 403);
    assert.equal(
      (response.body as { error?: { code?: string } }).error?.code,
      "FORBIDDEN"
    );
    assert.equal(result.nextCalled, false);
  });

  await t.test("requireRole rejects a customer from a store-manager-only role list", async () => {
    const req = createRequest({
      user: {
        id: "customer-1",
        email: "customer@example.com",
        role: "customer",
      },
    });
    const response = createResponse();

    const result = await runMiddleware(
      requireRole(["store_manager"]),
      req,
      response.res
    );

    assert.equal(response.statusCode, 403);
    assert.equal(result.nextCalled, false);
  });

  await t.test("requireAdminResourceAccess rejects a store manager", async () => {
    mockSession({
      id: "manager-1",
      email: "manager@example.com",
      role: "store_manager",
      storeIds: ["store-1"],
    });
    const req = createRequest();
    const response = createResponse();

    const result = await runMiddleware(
      requireAdminResourceAccess(),
      req,
      response.res
    );

    assert.equal(response.statusCode, 403);
    assert.equal(result.nextCalled, false);
  });

  await t.test("requireRole allows a valid role", async () => {
    const req = createRequest({
      user: {
        id: "admin-1",
        email: "admin@example.com",
        role: "admin",
      },
    });
    const response = createResponse();

    const result = await runMiddleware(
      requireRole(["customer", "store_manager", "admin"]),
      req,
      response.res
    );

    assert.equal(result.nextCalled, true);
  });
});

test("3. Store ownership: a store manager cannot access another manager's store", async (t) => {
  await t.test("rejects a store manager accessing a different store", async () => {
    mockSession({
      id: "manager-1",
      email: "manager@example.com",
      role: "store_manager",
      storeIds: ["store-1"],
    });
    const req = createRequest({ params: { storeId: "store-2" } });
    const response = createResponse();

    const result = await runMiddleware(
      requireStoreManagerResourceOwnership(),
      req,
      response.res
    );

    assert.equal(response.statusCode, 403);
    assert.equal(
      (response.body as { error?: { message?: string } }).error?.message,
      "Store Manager can access only own store's resources."
    );
    assert.equal(result.nextCalled, false);
  });

  await t.test("allows a store manager accessing their own store", async () => {
    mockSession({
      id: "manager-1",
      email: "manager@example.com",
      role: "store_manager",
      storeIds: ["store-1"],
    });
    const req = createRequest({ params: { storeId: "store-1" } });
    const response = createResponse();

    const result = await runMiddleware(
      requireStoreManagerResourceOwnership(),
      req,
      response.res
    );

    assert.equal(result.nextCalled, true);
    assert.equal(req.verifiedStoreId, "store-1");
  });

  await t.test("rejects a customer on store-manager routes", async () => {
    mockSession({
      id: "customer-1",
      email: "customer@example.com",
      role: "customer",
    });
    const req = createRequest({ params: { storeId: "store-1" } });
    const response = createResponse();

    const result = await runMiddleware(
      requireStoreManagerResourceOwnership(),
      req,
      response.res
    );

    assert.equal(response.statusCode, 403);
    assert.equal(result.nextCalled, false);
  });
});

test("4. Customer ownership: a customer cannot access another customer's resources", async (t) => {
  await t.test("rejects a customer requesting another customerId", async () => {
    const req = createRequest({
      user: {
        id: "customer-1",
        email: "customer@example.com",
        role: "customer",
      },
      params: { customerId: "customer-2" },
    });
    const response = createResponse();

    const result = await runMiddleware(
      requireCustomerOwnership("customerId"),
      req,
      response.res
    );

    assert.equal(response.statusCode, 403);
    assert.equal(
      (response.body as { error?: { message?: string } }).error?.message,
      "You cannot access another customer's resources."
    );
    assert.equal(result.nextCalled, false);
  });

  await t.test("allows a customer requesting their own customerId", async () => {
    const req = createRequest({
      user: {
        id: "customer-1",
        email: "customer@example.com",
        role: "customer",
      },
      params: { customerId: "customer-1" },
    });
    const response = createResponse();

    const result = await runMiddleware(
      requireCustomerOwnership("customerId"),
      req,
      response.res
    );

    assert.equal(result.nextCalled, true);
  });

  await t.test("requireCustomerResourceOwnership allows customers and rejects other roles", async () => {
    mockSession({
      id: "customer-1",
      email: "customer@example.com",
      role: "customer",
    });
    const customerReq = createRequest();
    const customerResponse = createResponse();
    const customerResult = await runMiddleware(
      requireCustomerResourceOwnership(),
      customerReq,
      customerResponse.res
    );
    assert.equal(customerResult.nextCalled, true);

    mock.restoreAll();
    mockSession({
      id: "manager-1",
      email: "manager@example.com",
      role: "store_manager",
      storeIds: ["store-1"],
    });
    const managerReq = createRequest();
    const managerResponse = createResponse();
    const managerResult = await runMiddleware(
      requireCustomerResourceOwnership(),
      managerReq,
      managerResponse.res
    );

    assert.equal(managerResponse.statusCode, 403);
    assert.equal(managerResult.nextCalled, false);
  });
});

test("5. Admin access: admins can access protected admin routes", async (t) => {
  await t.test("requireAdminResourceAccess allows an admin", async () => {
    mockSession({
      id: "admin-1",
      email: "admin@example.com",
      role: "admin",
    });
    const req = createRequest();
    const response = createResponse();

    const result = await runMiddleware(
      requireAdminResourceAccess(),
      req,
      response.res
    );

    assert.equal(result.nextCalled, true);
  });

  await t.test("requireRole allows an admin on a mixed-role route", async () => {
    const req = createRequest({
      user: {
        id: "admin-1",
        email: "admin@example.com",
        role: "admin",
      },
    });
    const response = createResponse();

    const result = await runMiddleware(
      requireRole(["customer", "store_manager", "admin"]),
      req,
      response.res
    );

    assert.equal(result.nextCalled, true);
  });
});

test("a broken database connection is opened again, once", async () => {
  let attempts = 0;
  const connect = mock.method(client, "connect", async () => {
    attempts += 1;
    if (attempts === 1) throw new Error("paused while connecting");
    return client;
  });
  await ensureConnected();
  assert.equal(attempts, 2);

  connect.mock.mockImplementation(async () => {
    throw new Error("database is down");
  });
  await assert.rejects(ensureConnected(), /database is down/);
});
