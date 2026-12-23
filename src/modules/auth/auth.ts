import "dotenv/config";
import { betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { APIError } from "better-auth/api";
import { client, db } from "../../config/db.ts";

const webOrigin = process.env.WEB_ORIGIN ?? "http://localhost:3000";
const allowedSignupRoles = new Set(["customer", "store_manager"]);

export const auth = betterAuth({
  baseURL: process.env.BETTER_AUTH_URL ?? "http://localhost:5000",
  basePath: "/api/v1/auth",
  secret:
    process.env.BETTER_AUTH_SECRET ??
    "pick-and-pack-dev-secret-change-me-32-chars",
  trustedOrigins: [webOrigin],
  database: mongodbAdapter(db, { client }),
  emailAndPassword: {
    enabled: true,
    autoSignIn: false,
  },
  user: {
    additionalFields: {
      role: {
        type: "string",
        required: false,
        defaultValue: "customer",
        input: true,
      },
    },
  },
  databaseHooks: {
    user: {
      create: {
        before: async (user) => {
          const role =
            typeof user.role === "string" && allowedSignupRoles.has(user.role)
              ? user.role
              : "customer";
          return {
            data: {
              ...user,
              role,
            },
          };
        },
      },
    },
  },
});
