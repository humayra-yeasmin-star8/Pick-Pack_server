import test, { after, before, beforeEach, mock } from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { ObjectId } from "mongodb";

import app from "../../app.ts";
import { disconnectFromMongoDB } from "../../config/db.ts";
import { sessionCollection, userCollection } from "../../modules/auth/auth.interface.ts";
import { auth } from "../../modules/auth/auth.ts";
import { cartCollection } from "../../modules/cart/cart.interface.ts";
import { categoryCollection } from "../../modules/categories/categories.interface.ts";
import { orderCollection } from "../../modules/orders/orders.interface.ts";
import { paymentCollection } from "../../modules/payments/payments.interface.ts";
import { productCollection } from "../../modules/products/products.interface.ts";
import { storeCollection } from "../../modules/stores/stores.interface.ts";
import { MemoryDb } from "../helpers/memory-db.ts";

const db = new MemoryDb();
const id = (last: string) => last.padStart(24, "a");
const CUSTOMER = id("1");
const OTHER_CUSTOMER = id("2");
const MANAGER = id("3");
const OTHER_MANAGER = id("4");
const ADMIN = id("5");
const ROLES: Record<string, string> = {
  [CUSTOMER]: "customer",
  [OTHER_CUSTOMER]: "customer",
  [MANAGER]: "store_manager",
  [OTHER_MANAGER]: "store_manager",
  [ADMIN]: "admin",
};
// One product was added through the app (ObjectId), the other was seeded (text).
const HONEY = new ObjectId(id("b1"));
const address = {
  fullName: "Rahim Uddin",
  phone: "01712345678",
  addressLine: "House 1",
  area: "Banani",
  city: "Dhaka",
};

let server: Server;
let baseUrl = "";

let gateway: { url: string; body: URLSearchParams }[] = [];
let validation: Record<string, unknown> = {};
let session: Record<string, unknown> = {};
before(async () => {
  process.env.SSLCOMMERZ_STORE_ID = "demo";
  process.env.SSLCOMMERZ_STORE_PASSWORD = "secret";
  const real = globalThis.fetch;
  mock.method(globalThis, "fetch", (async (url: string, init: any) => {
    if (!String(url).startsWith("https://")) return real(url, init);
    gateway.push({ url: String(url), body: init?.body });
    return Response.json(String(url).includes("gwprocess") ? session : validation);
  }) as never);
  mock.method(auth.api, "getSession", async (context: unknown) => {
    const userId = (context as { headers: Headers }).headers.get("x-test-user");
    return userId
      ? ({ session: {}, user: { id: userId, email: `${userId}@example.com`, role: ROLES[userId] } } as never)
      : null;
  });
  for (const collection of [
    userCollection,
    sessionCollection,
    cartCollection,
    categoryCollection,
    orderCollection,
    paymentCollection,
    productCollection,
    storeCollection,
  ]) {
    db.attach(collection as never);
  }
  db.attachTransactions();
  await new Promise<void>((resolve) => {
    server = app.listen(0, () => resolve());
  });
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1`;
});

beforeEach(() => {
  gateway = [];
  session = { status: "SUCCESS", sessionkey: "K", GatewayPageURL: "https://sandbox.sslcommerz.com/pay" };
  const now = new Date();
  db.load(
    "user",
    Object.entries(ROLES).map(([userId, role]) => ({
      _id: new ObjectId(userId),
      name: `User ${userId.slice(-1)}`,
      email: `${userId}@example.com`,
      role,
      createdAt: now,
    })),
  );
  db.load("session", [{ _id: "x", userId: new ObjectId(OTHER_MANAGER) }]);
  db.load("stores", [
    { _id: "s1", name: "Green Store", ownerUserId: MANAGER, status: "approved", isActive: true },
  ]);
  db.load("categories", [{ _id: "c1", name: "Pantry", slug: "pantry", isActive: true }]);
  db.load("products", [
    {
      _id: HONEY,
      name: "Honey",
      storeId: "s1",
      categoryId: "c1",
      price: 350,
      discountedPrice: 280,
      stockQuantity: 3,
      unit: "jar",
      isActive: true,
      createdAt: now,
    },
    {
      _id: "p2",
      name: "Rice",
      storeId: "s1",
      categoryId: "c1",
      price: 100,
      stockQuantity: 10,
      unit: "kg",
      isActive: true,
      createdAt: now.toISOString(),
    },
  ]);
  db.load("orders", []);
  db.load("payments", []);
  fillCart();
});

after(async () => {
  server.close();
  await disconnectFromMongoDB();
  mock.restoreAll();
});

function fillCart(honey = 2, rice = 1) {
  db.load("cart", [
    {
      _id: CUSTOMER,
      customerUserId: CUSTOMER,
      storeId: "s1",
      updatedAt: new Date(),
      items: [
        { productId: HONEY.toHexString(), name: "Honey", quantity: honey },
        { productId: "p2", name: "Rice", quantity: rice },
      ],
    },
  ]);
}

async function call(method: string, path: string, user?: string, body?: unknown) {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: { "Content-Type": "application/json", ...(user ? { "x-test-user": user } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = (await response.json()) as any;
  return { status: response.status, data: json.data, code: json.error?.code, meta: json.meta };
}

const place = (paymentMethod = "sslcommerz") =>
  call("POST", "/checkout/place-order", CUSTOMER, {
    deliveryAddress: address,
    paymentMethod,
    idempotencyKey: "key-12345678",
    expectedTotal: 720,
  });
const start = (orderId: unknown, user?: string) =>
  call("POST", "/payments/sslcommerz/initiate", user, { orderId });
async function back(kind: string, fields: Record<string, string>) {
  const r = await fetch(`${baseUrl}/payments/sslcommerz/${kind}`, {
    method: "POST",
    redirect: "manual",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(fields).toString(),
  });
  return { status: r.status, to: r.headers.get("location") };
}
const status = (orderId: string, next: string) =>
  call("PATCH", `/store-manager/orders/${orderId}/status`, MANAGER, { status: next });
async function begin() {
  const { data: order } = await place();
  const started = await start(order.id, CUSTOMER);
  const tran = db.docs("payments").at(-1)!.transactionId as string;
  validation = {
    status: "VALID",
    tran_id: tran,
    amount: "720.00",
    currency: "BDT",
    currency_type: "BDT",
    bank_tran_id: "B1",
    card_type: "VISA",
  };
  return { order, tran, started };
}

test("an online order is paid once, and only then can the store work on it", async () => {
  const { order, tran, started } = await begin();
  assert.deepEqual([started.status, started.data.redirectUrl], [200, "https://sandbox.sslcommerz.com/pay"]);
  assert.ok(tran.length <= 30);
  assert.equal(gateway[0]!.body.get("total_amount"), "720.00");
  assert.equal((await status(order.id, "confirmed")).status, 409);
  const done = await back("success", { tran_id: tran, val_id: "V1", status: "VALID" });
  assert.equal(done.status, 303);
  assert.match(done.to!, new RegExp(`/orders/${order.id}\\?payment=success$`));
  assert.deepEqual([db.docs("orders")[0]!.paymentStatus, db.docs("payments")[0]!.status], ["paid", "PAID"]);
  const calls = gateway.length;
  assert.equal((await back("ipn", { tran_id: tran, val_id: "V1", status: "VALID" })).status, 200);
  await back("fail", { tran_id: tran });
  await back("cancel", { tran_id: tran });
  assert.equal(gateway.length, calls);
  assert.equal(db.docs("payments")[0]!.status, "PAID");
  assert.equal((await start(order.id, CUSTOMER)).status, 409);
  assert.equal((await status(order.id, "cancelled")).status, 409);
  assert.equal((await status(order.id, "confirmed")).status, 200);
});
test("forged, wrong or cancelled results never mark an order as paid", async () => {
  const { order, tran } = await begin();
  for (const bad of [
    { status: "INVALID_TRANSACTION" },
    { amount: "1.00" },
    { currency_type: "USD" },
    { tran_id: "other" },
    { amount: undefined },
  ]) {
    const ok = validation;
    validation = { ...ok, ...bad };
    assert.match((await back("success", { tran_id: tran, val_id: "V" })).to!, /payment=failed$/);
    await back("ipn", { tran_id: tran, val_id: "V", status: "VALID" });
    assert.equal(db.docs("orders")[0]!.paymentStatus, "pending");
    validation = ok;
  }
  assert.match((await back("success", { tran_id: tran })).to!, /failed$/);
  assert.match((await back("success", { tran_id: "nope", val_id: "V" })).to!, /\/orders$/);
  // A database query sent instead of a reference matches nothing.
  await fetch(`${baseUrl}/payments/sslcommerz/fail`, {
    method: "POST",
    redirect: "manual",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ tran_id: { $ne: "" } }),
  });
  assert.equal(db.docs("payments")[0]!.status, "INITIATED");
  await back("cancel", { tran_id: tran });
  assert.equal(db.docs("payments")[0]!.status, "CANCELLED");
  assert.equal((await start(order.id, CUSTOMER)).status, 200);
  assert.equal(new Set(db.docs("payments").map((p) => p.transactionId)).size, 2);
});
test("only the customer can pay, and cancelling an unpaid order returns the stock", async () => {
  const { order } = await begin();
  assert.equal((await start(order.id)).status, 401);
  assert.equal((await start(order.id, MANAGER)).status, 403);
  assert.equal((await start(order.id, OTHER_CUSTOMER)).status, 404);
  assert.equal((await start({ $ne: "" }, CUSTOMER)).status, 400);
  session = { status: "FAILED", failedreason: "Store Credential Error", GatewayPageURL: "" };
  assert.equal((await start(order.id, CUSTOMER)).status, 502);
  assert.equal((await status(order.id, "cancelled")).status, 200);
  assert.deepEqual(
    db.docs("products").map((p) => p.stockQuantity),
    [3, 10],
  );
  assert.equal((await start(order.id, CUSTOMER)).status, 409);
});
test("a blocked manager's store is hidden and refuses orders until they are back", async () => {
  const { data: order } = await place();
  const setStatus = (status: string) =>
    call("PATCH", `/admin/users/${MANAGER}/status`, ADMIN, { status });
  const [product] = (await call("GET", "/products")).data;
  await call("POST", "/cart/items", CUSTOMER, { productId: product.id, quantity: 1 });
  assert.equal((await call("GET", "/stores")).data.length, 1);

  assert.equal((await setStatus("blocked")).status, 200);
  assert.equal((await call("GET", "/stores")).data.length, 0);
  assert.equal((await call("GET", "/products")).data.length, 0);
  assert.equal((await call("POST", "/cart/items", CUSTOMER, { productId: product.id, quantity: 1 })).status, 404);
  assert.equal((await call("GET", "/cart", CUSTOMER)).data.items[0].available, false);
  assert.equal((await call("POST", "/checkout/preview", CUSTOMER)).status, 422);
  for (const paymentMethod of ["cod", "sslcommerz"]) {
    const refused = await call("POST", "/checkout/place-order", CUSTOMER, {
      deliveryAddress: address,
      paymentMethod,
      idempotencyKey: `blocked-${paymentMethod}`,
      expectedTotal: 720,
    });
    assert.equal(refused.status, 422);
  }
  assert.equal(db.docs("orders").length, 1);
  const paying = await start(order.id, CUSTOMER);
  assert.deepEqual([paying.status, paying.code], [409, "STORE_CLOSED"]);
  assert.equal(gateway.length, 0);

  assert.equal((await setStatus("active")).status, 200);
  assert.equal((await call("GET", "/stores")).data.length, 1);
  assert.equal((await call("POST", "/checkout/preview", CUSTOMER)).status, 200);
  assert.equal((await start(order.id, CUSTOMER)).status, 200);
});
test("cash on delivery orders can't be paid online", async () => {
  const { data } = await place("cod");
  assert.equal((await start(data.id, CUSTOMER)).status, 409);
  assert.equal((await status(data.id, "confirmed")).status, 200);
  assert.equal((await place("card")).status, 400);
});
