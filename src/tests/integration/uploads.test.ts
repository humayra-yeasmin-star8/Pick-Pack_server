import test, { after, before, beforeEach, mock } from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";

import app from "../../app.ts";
import { disconnectFromMongoDB } from "../../config/db.ts";
import { auth } from "../../modules/auth/auth.ts";
import { readCloudinarySettings } from "../../modules/uploads/uploads.cloudinary.ts";

const PIXEL = "data:image/png;base64,iVBORw0KGgo=";
const SECRET = "test-secret";
const PHOTO_URL = "https://res.cloudinary.com/demo/image/upload/pickandpack/fish.png";

let server: Server;
let baseUrl = "";
let sent: Array<{ url: string; init: RequestInit }> = [];
let reply = () => Response.json({ secure_url: PHOTO_URL });

before(async () => {
  // Set here so real keys in .env are never used.
  process.env.CLOUDINARY_CLOUD_NAME = "demo";
  process.env.CLOUDINARY_API_KEY = "key";
  process.env.CLOUDINARY_API_SECRET = SECRET;
  mock.method(auth.api, "getSession", async (context: unknown) => {
    const role = (context as { headers: Headers }).headers.get("x-test-role");
    return role ? ({ session: {}, user: { id: "u1", email: "u@example.com", role } } as never) : null;
  });
  const realFetch = globalThis.fetch;
  mock.method(globalThis, "fetch", (async (input: string, init: RequestInit) => {
    if (!String(input).startsWith("https://")) return realFetch(input, init);
    sent.push({ url: String(input), init });
    return reply();
  }) as never);
  await new Promise<void>((resolve) => {
    server = app.listen(0, () => resolve());
  });
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1`;
});

beforeEach(() => {
  sent = [];
  reply = () => Response.json({ secure_url: PHOTO_URL });
});

after(async () => {
  server.close();
  await disconnectFromMongoDB();
  mock.restoreAll();
});

async function upload(role: string | null, dataUrl: unknown = PIXEL) {
  const response = await fetch(`${baseUrl}/uploads/images`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(role ? { "x-test-role": role } : {}) },
    body: JSON.stringify({ dataUrl }),
  });
  return { status: response.status, body: (await response.json()) as any };
}

test("a store manager's photo is stored online", async () => {
  const { status, body } = await upload("store_manager");
  assert.deepEqual([status, body.data.url], [200, PHOTO_URL]);
  assert.equal(sent[0]!.url, "https://api.cloudinary.com/v1_1/demo/image/upload");
  const form = sent[0]!.init.body as FormData;
  assert.deepEqual([form.get("file"), form.get("folder")], [PIXEL, "pickandpack"]);
  const header = (sent[0]!.init.headers as Record<string, string>).Authorization!;
  assert.equal(Buffer.from(header.replace("Basic ", ""), "base64").toString(), `key:${SECRET}`);
});

test("guests, customers and bad files never reach the photo storage", async () => {
  assert.equal((await upload(null)).status, 401);
  assert.equal((await upload("customer")).status, 403);
  for (const file of ["", "hello", "data:image/svg+xml;base64,AAAA", "data:text/html;base64,AAAA"]) {
    assert.equal((await upload("store_manager", file)).status, 400, file);
  }
  assert.equal(sent.length, 0);
});

test("a refused photo gives an error without leaking details", async () => {
  const log = mock.method(console, "error", () => undefined);
  reply = () => Response.json({ error: { message: "Invalid api_key" } }, { status: 401 });
  const { status, body } = await upload("store_manager");
  assert.deepEqual([status, body.error.code], [500, "INTERNAL_ERROR"]);
  assert.doesNotMatch(JSON.stringify(body), /api_key|cloudinary/i);
  assert.doesNotMatch(String(log.mock.calls[0]!.arguments), new RegExp(SECRET));
  log.mock.restore();
});

test("Cloudinary is off without settings, and half-filled settings are an error", () => {
  assert.equal(readCloudinarySettings({}), null);
  assert.equal(readCloudinarySettings({ CLOUDINARY_CLOUD_NAME: " ", CLOUDINARY_API_KEY: "" }), null);
  assert.throws(() => readCloudinarySettings({ CLOUDINARY_CLOUD_NAME: "demo" }), /CLOUDINARY_API_SECRET/);
});
