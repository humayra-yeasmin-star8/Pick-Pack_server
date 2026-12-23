import type { Request, Response } from "express";
import type { Filter } from "mongodb";

import { categoryCollection, type ICategory } from "./categories.interface.ts";

function envelope<T>(req: Request, data: T) {
  return {
    success: true,
    data,
    meta: {
      requestId: (req.headers["x-request-id"] as string) || "",
      timestamp: new Date().toISOString(),
    },
  };
}

function errorEnvelope(req: Request, code: string, message: string) {
  return {
    success: false,
    error: {
      code,
      message,
      requestId: (req.headers["x-request-id"] as string) || "",
      timestamp: new Date().toISOString(),
    },
  };
}

const listCategories = async (req: Request, res: Response) => {
  try {
    const docs = await categoryCollection
      .find({ isActive: { $ne: false } } as Filter<ICategory>)
      .sort({ name: 1 })
      .toArray();

    res.status(200).json(
      envelope(
        req,
        docs.map((doc) => ({
          id: typeof doc._id === "string" ? doc._id : doc._id.toHexString(),
          name: doc.name ?? "",
          slug: doc.slug ?? "",
        })),
      ),
    );
  } catch (error) {
    console.error("Categories API error:", error);
    res
      .status(500)
      .json(
        errorEnvelope(req, "INTERNAL_ERROR", "An unexpected error occurred."),
      );
  }
};

const notImplemented = (req: Request, res: Response) => {
  res.status(501).json({
    success: false,
    error: {
      code: "NOT_IMPLEMENTED",
      message: "Category management is not implemented yet.",
      requestId: (req.headers["x-request-id"] as string) || "",
      timestamp: new Date().toISOString(),
    },
  });
};

const createCategory = async (req: Request, res: Response) => notImplemented(req, res);
const updateCategory = async (req: Request, res: Response) => notImplemented(req, res);
const updateCategoryStatus = async (req: Request, res: Response) => notImplemented(req, res);

export default {
  listCategories,
  createCategory,
  updateCategory,
  updateCategoryStatus,
};
