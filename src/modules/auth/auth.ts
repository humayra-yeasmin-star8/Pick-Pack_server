import "dotenv/config";
import { betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { APIError } from "better-auth/api";
import type { Filter } from "mongodb";
import { client, db } from "../../config/db.ts";
import { ACCOUNT_BLOCKED_MESSAGE, isBlockedAccount } from "../../lib/account.ts";
import { idCandidates } from "../../lib/ids.ts";
import { userCollection, type UserDocument } from "./auth.interface.ts";

const webOrigin = (process.env.WEB_ORIGIN ?? "http://localhost:3000").replace(
  /\/$/,
  "",
);
const authBaseURL = (
  process.env.BETTER_AUTH_URL ?? "http://localhost:5000"
).replace(/\/$/, "");
const allowedSignupRoles = new Set(["customer", "store_manager"]);

export const auth = betterAuth({
  baseURL: authBaseURL,
  basePath: "/api/v1/auth",
  secret:
    process.env.BETTER_AUTH_SECRET ??
    "pick-and-pack-dev-secret-change-me-32-chars",
  trustedOrigins: [webOrigin],
  onAPIError: {
    errorURL: `${webOrigin}/login`,
  },
  database: mongodbAdapter(db, { client }),
  emailAndPassword: {
    enabled: true,
    autoSignIn: false,
    minPasswordLength: 6,
  },
  socialProviders: {
        google: { 
            clientId: process.env.GOOGLE_CLIENT_ID as string, 
            clientSecret: process.env.GOOGLE_CLIENT_SECRET as string, 
        },
  },
  user: {
    additionalFields: {
      role: {
        type: "string",
        required: false,
        defaultValue: "customer",
        input: true,
      },
      // Account status is managed by admins through the admin API only.
      // Users without a status are treated as active (legacy documents).
      status: {
        type: "string",
        required: false,
        defaultValue: "active",
        input: false,
      },
    },
  },
  databaseHooks: {
    session: {
      create: {
        // Every login makes a session, so this covers email and Google. It runs
        // after the password check, so a stranger can't learn who is blocked.
        before: async (session) => {
          const user = await userCollection.findOne({
            _id: { $in: idCandidates(session.userId) },
          } as Filter<UserDocument>);
          if (isBlockedAccount(user)) {
            throw new APIError("FORBIDDEN", {
              code: "ACCOUNT_BLOCKED",
              message: ACCOUNT_BLOCKED_MESSAGE,
            });
          }
        },
      },
    },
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
