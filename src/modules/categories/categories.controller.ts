import type { Request, Response } from "express";

const notImplemented = (_req: Request, res: Response) => {
  res.status(501).json({
    success: false,
    error: {
      code: "NOT_IMPLEMENTED",
      message: "Category operation is not implemented yet.",
    },
  });
};

const listCategories = async (req: Request, res: Response) => notImplemented(req, res);
const createCategory = async (req: Request, res: Response) => notImplemented(req, res);
const updateCategory = async (req: Request, res: Response) => notImplemented(req, res);
const updateCategoryStatus = async (req: Request, res: Response) => notImplemented(req, res);

export default {
  listCategories,
  createCategory,
  updateCategory,
  updateCategoryStatus,
};
