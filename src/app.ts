import cors from "cors";
import express, { type Express, type Request, type Response } from "express";
import router from "./modules/routes/index.ts";
import { authRouter } from "./modules/auth/auth.route.ts";
import { getUploadDirectory } from "./modules/uploads/uploads.storage.ts";

const app: Express = express();

const webOrigin = process.env.WEB_ORIGIN ?? "http://localhost:3000";
app.use(
  cors({
    origin: webOrigin,
    credentials: true,
  }),
);

// Mount Better Auth BEFORE express.json() so its handler can read the raw body.
app.use("/api/v1/auth", authRouter);

// Image uploads are sent as base64 data URLs; raise the limit above the 100kb default.
app.use(express.json({ limit: "5mb" }));
app.use("/uploads", express.static(getUploadDirectory()));
app.use("/api/v1", router);

app.get("/", (req: Request, res: Response) => {
  res.send("Hello tumpa World!");
});

export default app;
