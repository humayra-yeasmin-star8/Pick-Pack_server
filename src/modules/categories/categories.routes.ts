import { Router } from "express";

import categoryController from "./categories.controller.ts";

export const categoriesRouter = Router();

// Active categories are public (API Design §3.4). Admin changes are under /admin.
categoriesRouter.get("/", categoryController.listCategories);
