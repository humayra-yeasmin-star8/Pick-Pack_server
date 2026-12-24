import cors from "cors";
import express, { type Express, type NextFunction, type Request, type Response } from "express";
import { ensureConnected } from "./config/db.ts";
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

// On Vercel, server.ts is not used, so the connection is opened here.
if (process.env.VERCEL) {
  app.use(async (_req: Request, res: Response, next: NextFunction) => {
    try {
      await ensureConnected();
    } catch (error) {
      console.error("Could not connect to MongoDB", error);
      res.status(503).json({
        success: false,
        error: {
          code: "DATABASE_UNAVAILABLE",
          message: "The service is not available right now. Please try again.",
        },
      });
      return;
    }
    next();
  });
}

// Mount Better Auth BEFORE express.json() so its handler can read the raw body.
app.use("/api/v1/auth", authRouter);

app.use(express.json());
app.use("/api/v1", router);

app.get("/", (req: Request, res: Response) => {
  res.send("Hello tumpa World!");
});

export default app;
