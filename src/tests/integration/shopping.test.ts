import test, { after, before, beforeEach, mock } from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";

import app from "../../app.ts";
import { disconnectFromMongoDB } from "../../config/db.ts";
import { PRODUCT_PLACEHOLDER_IMAGE } from "../../lib/catalog-media.ts";
import { auth } from "../../modules/auth/auth.ts";
import { cartCollection } from "../../modules/cart/cart.interface.ts";
import { categoryCollection } from "../../modules/categories/categories.interface.ts";
import { productCollection } from "../../modules/products/products.interface.ts";
import { editDistance, searchProducts } from "../../modules/products/products.search.ts";
import { categoryMatches } from "../../modules/products/products.service.ts";
import { parseProductQuery } from "../../modules/products/products.validation.ts";
import { storeCollection } from "../../modules/stores/stores.interface.ts";

const CUSTOMER = "customer-1";
const honey = {
  _id: "p1",
  name: "Pure Honey",
  storeId: "s1",
  categoryId: "c1",
  price: 350,
  discountedPrice: 280,
  salePrice: 280,
  stockQuantity: 3,
  unit: "500g",
  isActive: true,
};

let server: Server;
let baseUrl = "";
let products: unknown[] = [];
let cart: Record<string, unknown> | null = null;
let pipelines: any[][] = [];
let cartFilters: any[] = [];
let updateCart: (filter: any, update: any) => { matchedCount: number } = () => ({
  matchedCount: 1,
});

const cursor = (docs: unknown[]) => ({ toArray: async () => docs });

before(async () => {
  mock.method(auth.api, "getSession", async (context: unknown) => {
    const role = (context as { headers: Headers }).headers.get("x-test-role");
    return role
      ? ({ session: {}, user: { id: CUSTOMER, email: "c@example.com", role } } as never)
      : null;
  });
  // Never reaches the real database.
  mock.method(storeCollection, "find", (() => cursor([{ _id: "s1", name: "Test Store" }])) as never);
  mock.method(categoryCollection, "find", (() =>
    cursor([{ _id: "c1", name: "Pantry", slug: "pantry" }])) as never);
  mock.method(productCollection, "aggregate", ((pipeline: any[]) => {
    pipelines.push(pipeline);
    return pipeline.some((stage) => stage.$facet)
      ? cursor([{ items: products, total: [{ count: 13 }] }])
      : cursor(products);
  }) as never);
  mock.method(cartCollection, "findOne", (async (filter: unknown) => {
    cartFilters.push(filter);
    return cart;
  }) as never);
  mock.method(cartCollection, "updateOne", (async (filter: unknown, update: unknown) => {
    cartFilters.push(filter);
    return updateCart(filter, update);
  }) as never);
  await new Promise<void>((resolve) => {
    server = app.listen(0, () => resolve());
  });
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1`;
});

beforeEach(() => {
  products = [honey];
  cart = { _id: CUSTOMER, storeId: "s1", items: [{ productId: "p1", name: "Pure Honey", quantity: 2 }] };
  pipelines = [];
  cartFilters = [];
  updateCart = () => ({ matchedCount: 1 });
});

after(async () => {
  server.close();
  await disconnectFromMongoDB();
  mock.restoreAll();
});

async function call(method: string, path: string, options: { role?: string; body?: unknown } = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(options.role ? { "x-test-role": options.role } : {}),
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  return { status: response.status, body: (await response.json()) as any };
}

test("guests can list products with the sale price and pagination", async () => {
  const response = await call("GET", "/products?page=2&pageSize=12");
  assert.equal(response.status, 200);
  const [product] = response.body.data;
  assert.equal(product.price, 280);
  assert.equal(product.originalPrice, 350);
  assert.equal(product.discountPercent, 20);
  assert.equal(product.storeName, "Test Store");
  assert.equal(product.imageUrl, PRODUCT_PLACEHOLDER_IMAGE);
  assert.deepEqual(response.body.meta.pagination, {
    page: 2,
    pageSize: 12,
    totalItems: 13,
    totalPages: 2,
    hasNextPage: false,
    hasPrevPage: true,
  });
  // Every catalog query starts by limiting to approved stores.
  assert.deepEqual(pipelines[0]![0].$match, {
    storeId: { $in: ["s1"] },
    isActive: { $ne: false },
  });
});

test("product details return 404 when the product is not visible", async () => {
  assert.equal((await call("GET", "/products/p1")).body.data.name, "Pure Honey");
  products = [];
  assert.equal((await call("GET", "/products/p1")).status, 404);
});

test("invalid product filters are rejected", async () => {
  for (const query of ["minPrice=-1", "maxPrice=abc", "minPrice=5&maxPrice=1", "sortBy=stock", "page=0"]) {
    assert.equal((await call("GET", `/products?${query}`)).status, 400, query);
  }
  assert.equal(parseProductQuery({ minPrice: "5", inStock: "true" }).ok, true);
});

const shelf = [
  ["Fresh Carrots", "Vegetables"], ["Juicy Red Tomatoes", "Vegetables"], ["Green Broccoli", "Vegetables"],
  ["Almond Milk", "Beverages"], ["Strawberry Yogurt", "Dairy"], ["Basmati Rice", "Grains & Rice"], ["Farm Fresh Eggs", "Dairy"],
].map(([name, categoryName]) => ({
  name, categoryName, storeName: "Fresh Basket Dhaka", description: `${name}, sold per kg. Checked for quality before packing.`,
})) as Parameters<typeof searchProducts>[0];

test("search finds products despite typos, extra words and word order", () => {
  const find = (text: string) => {
    const { items, exact } = searchProducts(shelf, text);
    return [items.map((item) => item.name).join(), exact];
  };
  const vegetables = "Fresh Carrots,Juicy Red Tomatoes,Green Broccoli";
  assert.deepEqual(find("vegetable"), [vegetables, true]);
  assert.deepEqual(find("Fresh vegetables!"), [vegetables, true]);
  for (const typo of ["vegitable", "vegtables", "vejitable", "vegit"]) assert.deepEqual(find(typo), [vegetables, false], typo);
  assert.deepEqual(find("milk almond"), ["Almond Milk", true]);
  assert.deepEqual(find("i want some milk please"), ["Almond Milk", true]);
  for (const [typo, name] of [["tomatto", "Juicy Red Tomatoes"], ["brocoli", "Green Broccoli"], ["mlik", "Almond Milk"], ["yoghurt", "Strawberry Yogurt"], ["egs", "Farm Fresh Eggs"], ["basmoti rise", "Basmati Rice"]]) {
    assert.deepEqual(find(typo!), [name, false], typo);
  }
  assert.deepEqual(find("chocolate milk"), ["Almond Milk", false]);
  for (const nothing of ["laptop", "zzzz", "!!!", "(.*"]) assert.equal(find(nothing)[0], "", nothing);
  assert.deepEqual([editDistance("milk", "mlik"), editDistance("", "abc"), editDistance("egg", "egg")], [1, 3, 0]);
});

test("the product list says whether a search was an exact match", async () => {
  const typo = (await call("GET", "/products?q=huney")).body;
  assert.deepEqual([typo.data[0].name, typo.meta.search.exactMatch, typo.meta.pagination.totalItems], ["Pure Honey", false, 1]);
  assert.equal((await call("GET", "/products?q=honey&sortBy=price")).body.meta.search.exactMatch, true);
  assert.deepEqual((await call("GET", "/products?q=laptop")).body.data, []);
  assert.deepEqual((await call("GET", "/products?q=honey&page=2")).body.data, []);
  // Searches also start by limiting to approved stores.
  assert.deepEqual(pipelines[0]![0].$match.storeId, { $in: ["s1"] });
});

test("a combined category covers each of its parts", () => {
  assert.equal(categoryMatches("fruits", "fruits-vegetables"), true);
  assert.equal(categoryMatches("dairy", "dairy-eggs"), true);
  assert.equal(categoryMatches("grains-rice", "rice"), false);
  assert.equal(categoryMatches("", "fruits"), false);
});

test("only customers can use the cart", async () => {
  const requests: Array<[string, string]> = [
    ["GET", "/cart"],
    ["DELETE", "/cart"],
    ["POST", "/cart/items"],
    ["PATCH", "/cart/items/p1"],
    ["DELETE", "/cart/items/p1"],
  ];
  for (const [method, path] of requests) {
    assert.equal((await call(method, path)).status, 401);
    assert.equal((await call(method, path, { role: "store_manager" })).status, 403);
    assert.equal((await call(method, path, { role: "admin" })).status, 403);
  }
  assert.equal(cartFilters.length, 0);
});

test("cart totals come from live product prices and only the caller's cart", async () => {
  const response = await call("GET", "/cart", { role: "customer" });
  const { items, ...totals } = response.body.data;
  assert.equal(items[0].lineTotal, 560);
  assert.deepEqual(totals, { itemCount: 2, subtotal: 700, discountTotal: 140, total: 560 });
  assert.deepEqual(cartFilters, [{ _id: CUSTOMER }]);
});

test("a product that is no longer sold stays listed but is not charged", async () => {
  products = [];
  const { data } = (await call("GET", "/cart", { role: "customer" })).body;
  assert.equal(data.items[0].available, false);
  assert.equal(data.items[0].name, "Pure Honey");
  assert.equal(data.total, 0);
});

test("adding ignores any price or owner sent by the client", async () => {
  const response = await call("POST", "/cart/items", {
    role: "customer",
    body: { productId: "p1", quantity: 1, unitPrice: 1, customerUserId: "someone-else" },
  });
  assert.equal(response.status, 200);
  assert.equal(response.body.data.items[0].unitPrice, 280);
  assert.ok(cartFilters.every((filter) => filter._id === CUSTOMER));
});

test("adding is rejected for bad input, missing products and low stock", async () => {
  const add = (body: unknown) => call("POST", "/cart/items", { role: "customer", body });
  for (const body of [{}, { productId: { $ne: "" } }, { productId: "p1", quantity: 0 }, { productId: "p1", quantity: 1.5 }]) {
    assert.equal((await add(body)).status, 400);
  }
  assert.equal((await add({ productId: "p1", quantity: 4 })).body.error.code, "INSUFFICIENT_STOCK");
  products = [{ ...honey, stockQuantity: 0 }];
  assert.equal((await add({ productId: "p1" })).body.error.code, "OUT_OF_STOCK");
  products = [];
  assert.equal((await add({ productId: "p1" })).status, 404);
});

test("adding from another store, or past the stock limit, is rejected", async () => {
  // Neither update matches, so the insert hits the existing cart's unique _id.
  updateCart = (_filter, update) => {
    if (update.$inc) return { matchedCount: 0 };
    throw Object.assign(new Error("duplicate key"), { code: 11000 });
  };
  const add = () => call("POST", "/cart/items", { role: "customer", body: { productId: "p1", quantity: 2 } });

  const overStock = await add();
  assert.equal(overStock.status, 422);
  assert.equal(overStock.body.error.code, "INSUFFICIENT_STOCK");

  cart = { _id: CUSTOMER, storeId: "s2", items: [{ productId: "p9", name: "Rice", quantity: 1 }] };
  const otherStore = await add();
  assert.equal(otherStore.status, 409);
  assert.equal(otherStore.body.error.code, "CART_STORE_CONFLICT");
});

test("changing quantity checks stock and that the item is in the cart", async () => {
  const patch = (quantity: unknown) =>
    call("PATCH", "/cart/items/p1", { role: "customer", body: { quantity } });
  assert.equal((await patch(3)).status, 200);
  assert.equal((await patch(0)).status, 400);
  assert.equal((await patch(4)).status, 422);
  updateCart = () => ({ matchedCount: 0 });
  assert.equal((await patch(1)).status, 404);
});

test("the public store list shows real stores without owner or contact details", async () => {
  mock.method(storeCollection, "find", ((filter: unknown) => {
    assert.deepEqual(filter, { status: "approved", isActive: { $ne: false } });
    return cursor([
      { _id: "s2", name: "Empty Shop", address: { city: "Sylhet" } },
      {
        _id: "s1", name: "Test Store", ownerUserId: "owner", phone: "+8801711000009", email: "s@example.com",
        logoImageUrl: "javascript:alert(1)", address: { addressLine: "House 1", area: "Banani", city: "Dhaka" },
      },
    ]);
  }) as never);
  const { status, body } = await call("GET", "/stores");
  assert.equal(status, 200);
  assert.deepEqual(body.data.map((store: any) => [store.name, store.productCount, store.location]), [
    ["Test Store", 1, "Banani, Dhaka"], ["Empty Shop", 0, "Sylhet"],
  ]);
  assert.deepEqual(Object.keys(body.data[0]).sort(), [
    "coverImageUrl", "description", "id", "location", "logoUrl", "name", "productCount",
  ]);
  assert.equal(body.data[0].logoUrl, "");
  assert.equal((await call("GET", "/stores?q=sylhet")).body.data.length, 1);
  assert.deepEqual((await call("GET", "/homepage/stores")).body.data, body.data);
});
