import type { Request, RequestHandler, Response } from "express";

/** An expected failure that maps directly to an API error response. */
export class HttpError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function envelopeMeta(req: Request) {
  return {
    requestId: (req.headers["x-request-id"] as string) || "",
    timestamp: new Date().toISOString(),
  };
}

export function sendSuccess(
  req: Request,
  res: Response,
  data: unknown,
  meta: Record<string, unknown> = {},
) {
  res.status(200).json({ success: true, data, meta: { ...envelopeMeta(req), ...meta } });
}

/** Runs an async handler and turns thrown errors into the API error envelope. */
export function handle(
  handler: (req: Request, res: Response) => Promise<void>,
): RequestHandler {
  return async (req, res) => {
    try {
      await handler(req, res);
    } catch (error) {
      const known = error instanceof HttpError;
      if (!known) console.error("API error:", error);
      res.status(known ? error.status : 500).json({
        success: false,
        error: {
          code: known ? error.code : "INTERNAL_ERROR",
          message: known ? error.message : "An unexpected error occurred.",
          ...envelopeMeta(req),
        },
      });
    }
  };
}
