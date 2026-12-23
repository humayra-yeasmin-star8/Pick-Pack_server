import { Router } from "express";
import { toNodeHandler } from "better-auth/node";
import { auth } from "./auth.ts";

export const authRouter = Router();

// Better Auth handles its own routing and body parsing.
authRouter.all("/{*any}", toNodeHandler(auth));
