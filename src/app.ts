import cors from "cors";
import express, { type Express, type Request, type Response } from "express";
import router from "./modules/routes/index.ts";
import { authRouter } from "./modules/auth/auth.route.ts";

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

app.use(express.json());
app.use("/api/v1", router);

app.get("/", (req: Request, res: Response) => {
  res.send("Hello tumpa World!");
});

export default app;
