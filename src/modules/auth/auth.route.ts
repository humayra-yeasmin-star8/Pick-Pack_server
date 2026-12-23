import { Router, type Request, type Response } from "express";
import { toNodeHandler } from "better-auth/node";
import { auth } from "./auth.ts";
import { db } from "../../config/db.ts";

export const authRouter = Router();

// Email-existence check used by the web login/register forms.
authRouter.get("/user-exists", async (req: Request, res: Response) => {
  const email = req.query.email;
  if (typeof email !== "string" || email.trim() === "") {
    res.status(400).json({ error: "email query param is required" });
    return;
  }
  const user = await db.collection("user").findOne({ email: email.trim() });
  res.json({ exists: Boolean(user) });
});

// Better Auth handles its own routing and body parsing.
authRouter.all("/{*any}", toNodeHandler(auth));
