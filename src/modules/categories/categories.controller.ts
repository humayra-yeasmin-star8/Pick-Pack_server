import type { Request } from "express";

import { handle, sendSuccess } from "../../lib/http.ts";
import * as categoriesService from "./categories.service.ts";

const body = (req: Request) => (req.body ?? {}) as Record<string, unknown>;
const id = (req: Request) => req.params.categoryId as string;

const listCategories = handle(async (req, res) => {
  sendSuccess(req, res, await categoriesService.listActiveCategories());
});

const listAllCategories = handle(async (req, res) => {
  sendSuccess(req, res, await categoriesService.listAllCategories());
});

const createCategory = handle(async (req, res) => {
  const category = await categoriesService.createCategory(body(req), req.user!.id);
  res.status(201);
  sendSuccess(req, res, category);
});

const updateCategory = handle(async (req, res) => {
  sendSuccess(req, res, await categoriesService.updateCategory(id(req), body(req)));
});

const deleteCategory = handle(async (req, res) => {
  sendSuccess(req, res, await categoriesService.deleteCategory(id(req)));
});

export default {
  listCategories,
  listAllCategories,
  createCategory,
  updateCategory,
  deleteCategory,
};
