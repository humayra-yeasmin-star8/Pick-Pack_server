import { Router } from "express";
import productController from "./products.controller.ts";

export const productsRouter = Router();

// Public catalog: active products from approved stores only (API Design §7.2).
productsRouter.get("/", productController.getAllProducts);
productsRouter.get("/:productId", productController.getProductById);
