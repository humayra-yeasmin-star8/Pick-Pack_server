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
const address = { fullName: "Rahim Uddin", phone: "01712345678", addressLine: "House 1", area: "Banani", city: "Dhaka" };

let server: Server;
let baseUrl = "";

before(async () => {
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
  const now = new Date();
  db.load("user", Object.entries(ROLES).map(([userId, role]) => ({
    _id: new ObjectId(userId), name: `User ${userId.slice(-1)}`, email: `${userId}@example.com`, role, createdAt: now,
  })));
  db.load("session", [{ _id: "x", userId: new ObjectId(OTHER_MANAGER) }]);
  db.load("stores", [
    { _id: "s1", name: "Green Store", ownerUserId: MANAGER, status: "approved", isActive: true },
  ]);
  db.load("categories", [{ _id: "c1", name: "Pantry", slug: "pantry", isActive: true }]);
  db.load("products", [
    { _id: HONEY, name: "Honey", storeId: "s1", categoryId: "c1", price: 350, discountedPrice: 280, stockQuantity: 3, unit: "jar", isActive: true, createdAt: now },
    { _id: "p2", name: "Rice", storeId: "s1", categoryId: "c1", price: 100, stockQuantity: 10, unit: "kg", isActive: true, createdAt: now.toISOString() },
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
  db.load("cart", [{
    _id: CUSTOMER, customerUserId: CUSTOMER, storeId: "s1", updatedAt: new Date(),
    items: [
      { productId: HONEY.toHexString(), name: "Honey", quantity: honey },
      { productId: "p2", name: "Rice", quantity: rice },
    ],
  }]);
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

let keys = 0;
const orderBody = (changes: object = {}) => ({
  deliveryAddress: address, paymentMethod: "cod", idempotencyKey: `checkout-${(keys += 1)}`, expectedTotal: 720, ...changes,
});
const place = (changes?: object) => call("POST", "/checkout/place-order", CUSTOMER, orderBody(changes));
const setStatus = (orderId: string, status: string, user = MANAGER) =>
  call("PATCH", `/store-manager/orders/${orderId}/status`, user, { status });
const stock = () => db.docs("products").map((product) => product.stockQuantity);

test("checkout and orders are for signed-in customers only", async () => {
  const routes: Array<[string, string]> = [
    ["POST", "/checkout/preview"], ["POST", "/checkout/place-order"], ["GET", "/orders"],
    ["GET", "/orders/stats"], ["GET", "/orders/x"],
  ];
  for (const [method, path] of routes) {
    assert.equal((await call(method, path)).status, 401, path);
    assert.equal((await call(method, path, MANAGER)).status, 403, path);
    assert.equal((await call(method, path, ADMIN)).status, 403, path);
  }
});

test("preview adds the delivery charge to the discounted total", async () => {
  const { data } = await call("POST", "/checkout/preview", CUSTOMER);
  assert.deepEqual(data.pricing, { subtotal: 800, discountTotal: 140, deliveryCharge: 60, finalTotal: 720, currency: "BDT" });
});

test("placing an order reduces stock, saves an unpaid payment and empties the cart", async () => {
  const { status, data } = await place({ price: 1, customerUserId: OTHER_CUSTOMER });
  assert.equal(status, 201);
  assert.equal(data.pricing.finalTotal, 720);
  assert.equal(data.status, "pending");
  assert.equal(data.paymentStatus, "unpaid");
  assert.equal(data.deliveryAddress.phone, "+8801712345678");
  assert.deepEqual(stock(), [1, 9]);
  assert.equal(db.docs("cart").length, 0);
  assert.equal(db.docs("orders")[0]!.customerUserId, CUSTOMER);
  const [payment] = db.docs("payments");
  assert.deepEqual(
    [payment!.status, payment!.gateway, payment!.amount, payment!.orderId],
    ["UNPAID", "cod", 720, data.id],
  );
});

test("submitting the same checkout twice creates one order", async () => {
  const body = { idempotencyKey: "same-checkout-key" };
  const results = await Promise.all([place(body), place(body), place(body)]);
  results.push(await place(body));
  assert.deepEqual(results.map((result) => result.status), [201, 201, 201, 201]);
  assert.equal(new Set(results.map((result) => result.data.id)).size, 1);
  assert.equal(db.docs("orders").length, 1);
  assert.equal(db.docs("payments").length, 1);
  assert.deepEqual(stock(), [1, 9]);
});

test("two different submits of one cart still create one order", async () => {
  const results = await Promise.all([place(), place()]);
  assert.deepEqual(results.map((result) => result.status).sort(), [201, 409]);
  assert.equal(db.docs("orders").length, 1);
});

test("a problem with any item leaves everything unchanged", async () => {
  // Rice sells out after the cart was priced, once honey is already reserved.
  const original = productCollection.updateOne;
  mock.method(productCollection, "updateOne", (async (filter: any, ...rest: any[]) => {
    if (filter._id.$in[0] === "p2") return { modifiedCount: 0 };
    return (original as any)(filter, ...rest);
  }) as never);
  try {
    assert.equal((await place()).code, "INSUFFICIENT_STOCK");
  } finally {
    mock.method(productCollection, "updateOne", original as never);
  }
  assert.deepEqual(stock(), [3, 10]);
  assert.equal(db.docs("cart").length, 1);
  assert.equal(db.docs("orders").length + db.docs("payments").length, 0);
});

test("checkout rejects bad input, low stock, changed prices and empty carts", async () => {
  for (const changes of [
    { deliveryAddress: undefined }, { deliveryAddress: { ...address, phone: "12345" } },
    { deliveryAddress: { ...address, area: " " } }, { deliveryAddress: { ...address, city: { $ne: 1 } } },
    { paymentMethod: "sslcommerz" }, { idempotencyKey: "" }, { idempotencyKey: { $ne: "" } }, { expectedTotal: "720" },
    { customerNote: "x".repeat(501) },
  ]) {
    assert.equal((await place(changes)).status, 400, JSON.stringify(changes));
  }
  assert.equal((await place({ expectedTotal: 1 })).code, "PRICE_CHANGED");
  fillCart(4);
  assert.equal((await place()).code, "INSUFFICIENT_STOCK");
  db.docs("products")[0]!.isActive = false;
  assert.equal((await place()).code, "PRODUCT_UNAVAILABLE");
  db.load("cart", []);
  assert.equal((await place()).code, "CART_EMPTY");
  assert.equal(db.docs("orders").length, 0);
});

test("customers see only their own orders", async () => {
  const { data: order } = await place();
  assert.equal((await call("GET", `/orders/${order.id}`, CUSTOMER)).data.storeName, "Green Store");
  assert.equal((await call("GET", "/orders", CUSTOMER)).data.length, 1);
  assert.equal((await call("GET", "/orders", OTHER_CUSTOMER)).data.length, 0);
  assert.equal((await call("GET", `/orders/${order.id}`, OTHER_CUSTOMER)).status, 404);
  assert.equal((await call("GET", "/orders?status=wrong", CUSTOMER)).status, 400);
  assert.equal((await call("GET", "/orders?page=0", CUSTOMER)).status, 400);
});

test("a store cancelling returns the stock once and closes the payment", async () => {
  const { data: order } = await place();
  const results = await Promise.all([1, 2].map(() => setStatus(order.id, "cancelled")));
  assert.deepEqual(results.map((result) => result.status).sort(), [200, 409]);
  assert.deepEqual(stock(), [3, 10]);
  assert.equal(db.docs("payments")[0]!.status, "CANCELLED");
  assert.equal(db.docs("orders")[0]!.paymentStatus, "cancelled");
  assert.equal((await call("GET", "/orders?status=cancelled", CUSTOMER)).data.length, 1);
});

test("customers cannot cancel an order", async () => {
  const { data: order } = await place();
  // No such route, so the answer is not JSON.
  const response = await fetch(`${baseUrl}/orders/${order.id}/cancel`, {
    method: "POST", headers: { "x-test-user": CUSTOMER },
  });
  assert.equal(response.status, 404);
  assert.equal((await setStatus(order.id, "cancelled", CUSTOMER)).status, 403);
  assert.equal(db.docs("orders")[0]!.status, "pending");
  assert.deepEqual(stock(), [1, 9]);
});

test("the store moves an order through separate statuses and delivery marks it paid", async () => {
  const { data: order } = await place();
  assert.equal((await setStatus(order.id, "delivered")).code, "ORDER_STATUS_CONFLICT");
  assert.equal((await setStatus(order.id, "nonsense")).status, 400);
  assert.equal((await setStatus(order.id, "constructor")).status, 400);
  for (const [next, saved] of [
    ["confirm", "confirmed"], ["processing", "packing"], ["ready_for_delivery", "ready_for_delivery"],
    ["out_for_delivery", "delivery_ongoing"], ["delivered", "delivered"],
  ] as const) {
    if (next === "delivered") assert.equal(db.docs("payments")[0]!.status, "UNPAID");
    const result = await setStatus(order.id, next);
    assert.equal(result.status, 200, next);
    assert.equal(result.data.status, saved);
  }
  const [payment] = db.docs("payments");
  assert.equal(payment!.status, "PAID");
  assert.ok(payment!.paidAt instanceof Date);
  assert.equal(db.docs("orders")[0]!.paymentStatus, "paid");
  assert.equal((await setStatus(order.id, "cancelled")).code, "ORDER_STATUS_CONFLICT");

  const summary = (await call("GET", "/admin/dashboard/summary", ADMIN)).data.totals;
  assert.deepEqual([summary.revenue, summary.paidTransactions, summary.deliveredOrders], [720, 1, 1]);
  const [transaction] = (await call("GET", "/admin/transactions", ADMIN)).data;
  assert.deepEqual([transaction.gateway, transaction.status, transaction.orderNumber], ["cod", "PAID", order.orderNumber]);
});

test("only the store that owns an order can change it", async () => {
  const { data: order } = await place();
  assert.equal((await setStatus(order.id, "confirmed", OTHER_MANAGER)).status, 404);
  assert.equal((await setStatus(order.id, "confirmed", CUSTOMER)).status, 403);
  db.load("stores", [...db.docs("stores"), { _id: "s2", name: "Other", ownerUserId: OTHER_MANAGER, status: "approved" }]);
  assert.equal((await setStatus(order.id, "confirmed", OTHER_MANAGER)).status, 404);
  assert.equal((await call("GET", `/store-manager/orders/${order.id}`, OTHER_MANAGER)).status, 404);
  assert.equal(db.docs("orders")[0]!.status, "pending");
});

test("older orders without a payment record get one when delivered, and never change stock", async () => {
  const old = (changes: object) => ({
    orderNumber: "PP-1", customerUserId: CUSTOMER, storeId: "s1", items: [{ productId: "p2", quantity: 5 }],
    pricing: { finalTotal: 240 }, createdAt: new Date().toISOString(), ...changes,
  });
  db.load("orders", [
    old({ _id: "o1", paymentMethod: "cod", paymentStatus: "cod_pending", orderStatus: "delivery_ongoing" }),
    old({ _id: "o2", paymentMethod: "cod", paymentStatus: "cod_pending", orderStatus: "pending" }),
    old({ _id: "o3", paymentMethod: "sslcommerz", paymentStatus: "paid", orderStatus: "packing" }),
  ]);
  assert.equal((await setStatus("o1", "delivered")).status, 200);
  assert.equal((await setStatus("o2", "cancelled")).status, 200);
  assert.equal((await setStatus("o3", "cancelled")).code, "ORDER_STATUS_CONFLICT");
  assert.deepEqual(db.docs("payments").map((p) => [p.orderId, p.status, p.amount]), [["o1", "PAID", 240], ["o2", "CANCELLED", 240]]);
  assert.deepEqual(stock(), [3, 10]);
});

test("customer spending counts only paid orders", async () => {
  const { data: first } = await place();
  fillCart(1, 1);
  const { data: second } = await place({ expectedTotal: 440 });
  await setStatus(second.id, "cancelled");
  const { data: unpaid } = await call("GET", "/orders/stats", CUSTOMER);
  assert.deepEqual([unpaid.totalOrders, unpaid.pendingOrders, unpaid.cancelledOrders, unpaid.totalSpent], [2, 1, 1, 0]);
  assert.deepEqual([unpaid.monthly[5].orders, unpaid.monthly[5].spent], [0, 0]);

  for (const next of ["confirmed", "packing", "ready_for_delivery", "delivery_ongoing", "delivered"]) {
    assert.equal((await setStatus(first.id, next)).status, 200);
  }
  // An order whose online payment failed is still listed, but no money was spent on it.
  db.load("orders", [...db.docs("orders"), {
    _id: "failed", orderNumber: "PP-F", customerUserId: CUSTOMER, storeId: "s1", items: [], pricing: { finalTotal: 240 },
    paymentMethod: "sslcommerz", paymentStatus: "failed", orderStatus: "pending", createdAt: new Date().toISOString(),
  }]);
  const { data } = await call("GET", "/orders/stats", CUSTOMER);
  assert.deepEqual([data.pendingOrders, data.completedOrders, data.totalSpent], [1, 1, 720]);
  assert.equal(data.monthly.length, 6);
  assert.deepEqual([data.monthly[5].orders, data.monthly[5].spent], [1, 720]);
  const totals = (await call("GET", "/store-manager/dashboard/summary", MANAGER)).data.totals;
  assert.equal(totals.totalSales, 960);
});

test("a profile update saves only the caller's allowed fields", async () => {
  assert.equal((await call("GET", "/users/me")).status, 401);
  const { status, data } = await call("PATCH", "/users/me", CUSTOMER, {
    name: " Karim ", phone: "+880 1812-345678", deliveryAddress: address, role: "admin", status: "blocked", email: "x@y.z",
  });
  assert.equal(status, 200);
  assert.deepEqual([data.name, data.phone, data.deliveryAddress.city], ["Karim", "+8801812345678", "Dhaka"]);
  const saved = db.docs("user").find((user) => String(user._id) === CUSTOMER)!;
  assert.deepEqual([saved.role, saved.status, saved.email], ["customer", undefined, `${CUSTOMER}@example.com`]);
  for (const body of [{}, { role: "admin" }, { name: "" }, { phone: "abc" }, { deliveryAddress: {} }]) {
    assert.equal((await call("PATCH", "/users/me", CUSTOMER, body)).status, 400);
  }
});

test("admins can switch off products with either kind of id", async () => {
  for (const productId of [HONEY.toHexString(), "p2"]) {
    const { status, data } = await call("PATCH", `/admin/products/${productId}/status`, ADMIN, { isActive: false });
    assert.equal(status, 200);
    assert.deepEqual([data.isActive, data.storeName, data.categoryName], [false, "Green Store", "Pantry"]);
  }
  assert.ok(db.docs("products").every((product) => product.isActive === false));
  assert.equal((await call("PATCH", "/admin/products/none/status", ADMIN, { isActive: true })).status, 404);
  assert.equal((await call("PATCH", "/admin/products/p2/status", MANAGER, { isActive: true })).status, 403);
});

test("admins manage categories; everyone else can only read active ones", async () => {
  for (const user of [CUSTOMER, MANAGER]) {
    assert.equal((await call("POST", "/admin/categories", user, { name: "Snacks" })).status, 403);
    assert.equal((await call("DELETE", "/admin/categories/c1", user)).status, 403);
  }
  const created = await call("POST", "/admin/categories", ADMIN, { name: "Snacks & Sweets", description: "Treats" });
  assert.equal(created.status, 201);
  assert.equal(created.data.slug, "snacks-sweets");
  assert.equal((await call("POST", "/admin/categories", ADMIN, { name: "snacks sweets" })).code, "CATEGORY_EXISTS");
  assert.equal((await call("POST", "/admin/categories", ADMIN, { name: "x" })).status, 400);

  const path = `/admin/categories/${created.data.id}`;
  assert.equal((await call("PATCH", path, ADMIN, { name: "Snacks" })).data.slug, "snacks-sweets");
  assert.equal((await call("PATCH", `${path}/status`, ADMIN, { isActive: false })).data.isActive, false);
  assert.deepEqual((await call("GET", "/categories")).data.map((category: any) => category.name), ["Pantry"]);
  assert.equal((await call("GET", "/admin/categories", ADMIN)).data.length, 2);

  assert.equal((await call("DELETE", "/admin/categories/c1", ADMIN)).code, "CATEGORY_IN_USE");
  assert.equal((await call("DELETE", path, ADMIN)).status, 200);
  assert.equal((await call("DELETE", path, ADMIN)).status, 404);
});

test("managers cannot put a product in an inactive category", async () => {
  db.load("categories", [{ _id: "c1", name: "Pantry", isActive: false }]);
  const product = { name: "Salt", description: "", categoryId: "c1", price: 40, unit: "kg", stockQuantity: 5 };
  assert.equal((await call("POST", "/store-manager/products", MANAGER, product)).status, 400);
});

test("a product keeps its switched-off category on update but cannot move into one", async () => {
  db.load("categories", [
    { _id: "c1", name: "Pantry", slug: "pantry", isActive: false },
    { _id: "c2", name: "Old", slug: "old", isActive: false },
  ]);
  assert.equal((await call("PATCH", "/store-manager/products/p2", MANAGER, { categoryId: "c1", price: 110 })).status, 200);
  assert.equal((await call("PATCH", "/store-manager/products/p2", MANAGER, { categoryId: "c2" })).status, 400);
});

test("a product photo must be a web address", async () => {
  const save = (imageUrl: string) => call("PATCH", "/store-manager/products/p2", MANAGER, { imageUrl });
  assert.equal((await save("javascript:alert(1)")).status, 400);
  assert.equal((await save("https://example.com/rice.jpg")).status, 200);
});

test("admins change roles, but never of admins, themselves or store owners", async () => {
  const change = (userId: string, role: unknown, user = ADMIN) =>
    call("PATCH", `/admin/users/${userId}/role`, user, { role });
  assert.equal((await change(CUSTOMER, "store_manager", CUSTOMER)).status, 403);
  assert.equal((await change(ADMIN, "customer")).status, 400);
  assert.equal((await change(CUSTOMER, "admin")).status, 400);
  assert.equal((await change(MANAGER, "customer")).code, "USER_OWNS_STORE");
  assert.equal((await change(OTHER_MANAGER, "customer")).data.role, "customer");
  assert.equal(db.docs("session").length, 0);
  assert.equal((await change(id("9"), "customer")).status, 404);
});
