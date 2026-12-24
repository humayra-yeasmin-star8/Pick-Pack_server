import assert from "node:assert/strict";
import test, { after, mock } from "node:test";
import { betterAuth } from "better-auth";
import { memoryAdapter } from "better-auth/adapters/memory";

import { disconnectFromMongoDB } from "../../config/db.ts";
import { userCollection } from "../../modules/auth/auth.interface.ts";
import { auth } from "../../modules/auth/auth.ts";

// The real login settings, on a pretend database.
const store: Record<string, any[]> = { user: [], session: [], account: [], verification: [] };
const testAuth = betterAuth({ ...auth.options, database: memoryAdapter(store) });
const login = { email: "manager@example.com", password: "test-password-1" };

after(async () => {
  mock.restoreAll();
  await disconnectFromMongoDB();
});

async function signIn(password = login.password) {
  const response = await testAuth.handler(
    new Request("http://localhost:5000/api/v1/auth/sign-in/email", {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: "http://localhost:3000" },
      body: JSON.stringify({ ...login, password }),
    }),
  );
  return { status: response.status, code: ((await response.json()) as any).code, cookie: response.headers.get("set-cookie") };
}

test("a blocked account can't log in, and can again after it is reactivated", async () => {
  mock.method(userCollection, "findOne", (async (filter: any) =>
    store.user!.find((user) => filter._id.$in.includes(user.id)) ?? null) as never);
  await testAuth.api.signUpEmail({ body: { ...login, name: "Mina" } });
  assert.equal((await signIn()).status, 200);
  assert.equal(store.session!.length, 1);

  store.user![0].status = "blocked";
  const refused = await signIn();
  assert.deepEqual([refused.status, refused.code, refused.cookie], [403, "ACCOUNT_BLOCKED", null]);
  assert.equal(store.session!.length, 1);
  // A wrong password gives away nothing about the account.
  assert.equal((await signIn("wrong-password")).status, 401);

  store.user![0].status = "active";
  assert.equal((await signIn()).status, 200);
});
