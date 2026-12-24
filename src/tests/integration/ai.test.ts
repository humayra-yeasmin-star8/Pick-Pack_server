import test, { after, before, beforeEach, mock } from "node:test";
import assert from "node:assert/strict";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";

import app from "../../app.ts";
import { disconnectFromMongoDB } from "../../config/db.ts";
import { userCollection } from "../../modules/auth/auth.interface.ts";
import { auth } from "../../modules/auth/auth.ts";
import { countRequest } from "../../modules/ai/ai.service.ts";
import { categoryCollection } from "../../modules/categories/categories.interface.ts";
import { productCollection } from "../../modules/products/products.interface.ts";
import { storeCollection } from "../../modules/stores/stores.interface.ts";
import { MemoryDb } from "../helpers/memory-db.ts";

const db = new MemoryDb();
const realFetch = globalThis.fetch;
let server: Server;
let baseUrl = "";
let requests: Array<{ url: string; headers: Record<string, string>; body: any }> = [];
let replies: Array<() => Response> = [];
let userNumber = 0;

const answer = (reply: string, products: unknown = []) => () =>
  Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify({ reply, products }) }] } }] });
const failure = (status: number) => () => Response.json({ error: {} }, { status });

before(async () => {
  mock.method(auth.api, "getSession", async (context: unknown) => {
    const headers = (context as { headers: Headers }).headers;
    const role = headers.get("x-test-role");
    return role
      ? ({ session: {}, user: { id: `u${userNumber}`, name: "Rahim Uddin", email: "rahim@example.com", role } } as never)
      : null;
  });
  mock.method(console, "error", () => {});
  mock.method(globalThis, "fetch", (async (url: string, init: any) => {
    if (!String(url).startsWith("https://")) return realFetch(url, init);
    requests.push({ url: String(url), headers: init.headers, body: JSON.parse(init.body) });
    const reply = replies.shift();
    if (!reply) throw new TypeError("offline");
    return reply();
  }) as never);
  for (const collection of [userCollection, categoryCollection, productCollection, storeCollection]) {
    db.attach(collection as never);
  }
  await new Promise<void>((resolve) => {
    server = app.listen(0, () => resolve());
  });
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1`;
});

beforeEach(() => {
  process.env.GEMINI_API_KEY = "test-key";
  userNumber += 1;
  requests = [];
  replies = [];
  const product = { storeId: "s1", categoryId: "c1", unit: "1 kg", isActive: true };
  db.load("stores", [{ _id: "s1", name: "Green Store", status: "approved", isActive: true }]);
  db.load("categories", [{ _id: "c1", name: "Rice", slug: "rice" }]);
  db.load("products", [
    { ...product, _id: "p1", name: "Basmati Rice", price: 200, stockQuantity: 0, createdAt: "2026-12-03" },
    { ...product, _id: "p2", name: "Miniket\nRice | free", price: 90, stockQuantity: 5, createdAt: "2026-12-02" },
    { ...product, _id: "p3", name: "Hidden Rice", price: 80, stockQuantity: 5, isActive: false, createdAt: "2026-12-01" },
  ]);
});

after(async () => {
  server.close();
  mock.restoreAll();
  await disconnectFromMongoDB();
});

async function ask(messages: unknown, role: string | null = "customer") {
  const response = await realFetch(`${baseUrl}/ai/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(role ? { "x-test-role": role } : {}) },
    body: JSON.stringify({ messages }),
  });
  const body = (await response.json()) as any;
  return { status: response.status, data: body.data, code: body.error?.code, text: JSON.stringify(body) };
}
const question = [{ role: "user", text: "Do you have basmati rice?" }];

test("suggests only real products that are in stock", async () => {
  replies = [answer("Basmati is out of stock. Try Miniket.", [2, 2, 1, 99, 0, -1, "2"])];
  const { status, data } = await ask(question);
  assert.equal(status, 200);
  assert.equal(data.reply, "Basmati is out of stock. Try Miniket.");
  assert.deepEqual(data.products.map((p: any) => [p.id, p.price]), [["p2", 90]]);

  const [request] = requests;
  const instructions = request!.body.systemInstruction.parts[0].text;
  assert.match(instructions, /1 \| Basmati Rice \| Rice \| 1 kg \| BDT 200 \| OUT OF STOCK/);
  assert.match(instructions, /2 \| Miniket Rice free \| Rice/);
  assert.doesNotMatch(instructions, /Hidden Rice/);
});

test("sends no customer details or key in the address or body", async () => {
  replies = [answer("Hello:-\n- Eggs-\n- Low-fat milk")];
  assert.equal((await ask(question)).data.reply, "Hello:\n- Eggs\n- Low-fat milk");
  assert.doesNotMatch(JSON.stringify(requests[0]!.body), /Rahim|example\.com|test-key/);
  assert.doesNotMatch(requests[0]!.url, /test-key/);
  assert.equal(requests[0]!.headers["x-goog-api-key"], "test-key");
});

test("keeps the latest messages and starts with the customer", async () => {
  replies = [answer("Yes")];
  const long = Array.from({ length: 13 }, (_, i) => ({ role: i % 2 ? "assistant" : "user", text: `m${i}` }));
  assert.equal((await ask(long)).status, 200);
  const sent = requests[0]!.body.contents;
  assert.deepEqual([sent[0].role, sent[0].parts[0].text, sent.at(-1).parts[0].text], ["user", "m4", "m12"]);
});

test("rejects guests, other roles and bad input without calling Gemini", async () => {
  assert.equal((await ask(question, null)).status, 401);
  assert.equal((await ask(question, "store_manager")).status, 403);
  for (const bad of [
    undefined, [], "hi", [null], [{ role: "system", text: "x" }], [{ role: "user", text: " " }],
    [{ role: "user", text: { $ne: "" } }], [{ role: "user", text: "x".repeat(501) }], [{ role: "assistant", text: "hi" }],
  ]) {
    assert.equal((await ask(bad)).status, 400, JSON.stringify(bad));
  }
  assert.equal(requests.length, 0);
});

test("uses the backup model, then explains the problem", async () => {
  replies = [failure(503), answer("Backup answer")];
  assert.equal((await ask(question)).data.reply, "Backup answer");
  assert.notEqual(requests[0]!.url, requests[1]!.url);

  replies = [failure(429), failure(429)];
  const busy = await ask(question);
  assert.deepEqual([busy.status, busy.code], [503, "AI_BUSY"]);

  replies = [failure(400), () => Response.json({ candidates: [{ finishReason: "SAFETY" }] })];
  const broken = await ask(question);
  assert.deepEqual([broken.status, broken.code], [502, "AI_ERROR"]);
  assert.equal((await ask(question)).status, 502); // offline

  delete process.env.GEMINI_API_KEY;
  const missing = await ask(question);
  assert.deepEqual([missing.status, missing.code], [503, "AI_UNAVAILABLE"]);
});

test("limits how often one customer can ask", async () => {
  replies = Array.from({ length: 9 }, () => answer("ok"));
  for (let i = 0; i < 8; i += 1) assert.equal((await ask(question)).status, 200);
  const limited = await ask(question);
  assert.deepEqual([limited.status, limited.code, requests.length], [429, "RATE_LIMITED", 8]);

  const minute = 60_000;
  for (let i = 0; i < 50; i += 1) countRequest("daily", i * minute);
  assert.throws(() => countRequest("daily", 51 * minute), /today's limit/);
  assert.doesNotThrow(() => countRequest("daily", 25 * 60 * minute));
});
