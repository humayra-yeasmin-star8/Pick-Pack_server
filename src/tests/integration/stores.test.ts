import test, { after, before, beforeEach, mock } from "node:test";
import assert from "node:assert/strict";
import { disconnectFromMongoDB } from "../../config/db.ts";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";

import app from "../../app.ts";
import { auth } from "../../modules/auth/auth.ts";
import { storeCollection } from "../../modules/stores/stores.interface.ts";

const PATH = "/api/v1/stores/registrations";
const OWNER = "6b2c2a1b671bde7e941233aa";
const validBody = {
  storeName: "Test Store",
  phone: "+8801711000009",
  address: { addressLine: "House 1", area: "Dhanmondi", city: "Dhaka" },
};

let server: Server;
let baseUrl = "";
let upsertedCount = 1;
let writes: Array<{ filter: any; update: any; options: any }> = [];

before(async () => {
  mock.method(auth.api, "getSession", async (context: unknown) => {
    const role = (context as { headers: Headers }).headers.get("x-test-role");
    return role
      ? ({ session: {}, user: { id: OWNER, email: "m@example.com", role } } as never)
      : null;
  });
  // Never reaches the real database.
  mock.method(storeCollection, "updateOne", (async (
    filter: unknown,
    update: unknown,
    options: unknown,
  ) => {
    writes.push({ filter, update, options });
    return { upsertedCount };
  }) as never);
  await new Promise<void>((resolve) => {
    server = app.listen(0, () => resolve());
  });
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

beforeEach(() => {
  writes = [];
  upsertedCount = 1;
});

after(async () => {
  server.close();
  await disconnectFromMongoDB();
  mock.restoreAll();
});

async function register(body: unknown, role?: string) {
  const response = await fetch(`${baseUrl}${PATH}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(role ? { "x-test-role": role } : {}),
    },
    body: JSON.stringify(body),
  });
  return { status: response.status, body: (await response.json()) as any };
}

test("rejects unauthenticated, customer and admin callers", async () => {
  assert.equal((await register(validBody)).status, 401);
  assert.equal((await register(validBody, "customer")).status, 403);
  assert.equal((await register(validBody, "admin")).status, 403);
  assert.equal(writes.length, 0);
});

test("creates a pending store owned by the session user", async () => {
  const response = await register(
    { ...validBody, status: "approved", isActive: true, ownerUserId: "someone-else" },
    "store_manager",
  );
  assert.equal(response.status, 201);
  assert.equal(response.body.data.status, "pending_approval");

  const inserted = writes[0].update.$setOnInsert;
  assert.equal(inserted.ownerUserId, OWNER);
  assert.equal(inserted.status, "pending_approval");
  assert.equal(inserted.isActive, false);
  assert.match(inserted.slug, /^test-store-[0-9a-f]{6}$/);
  assert.equal(writes[0].options.upsert, true);
});

test("returns 409 when the manager already has a store", async () => {
  upsertedCount = 0;
  const response = await register(validBody, "store_manager");
  assert.equal(response.status, 409);
  assert.equal(response.body.error.code, "STORE_ALREADY_EXISTS");
});

test("rejects invalid input without writing", async () => {
  for (const body of [
    {},
    { ...validBody, storeName: " " },
    { ...validBody, phone: "abc" },
    { ...validBody, email: "nope" },
    { ...validBody, address: { city: "Dhaka" } },
  ]) {
    const response = await register(body, "store_manager");
    assert.equal(response.status, 400);
    assert.equal(response.body.error.code, "VALIDATION_ERROR");
  }
  assert.equal(writes.length, 0);
});

test("accepts 6-character passwords", async () => {
  const context = await auth.$context;
  assert.equal(context.password.config.minPasswordLength, 6);
});
