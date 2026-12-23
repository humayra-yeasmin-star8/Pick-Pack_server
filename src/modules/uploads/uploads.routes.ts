import { Router } from "express";
import uploadController from "./uploads.controller.ts";
import {
  requireAuth,
  requireRole,
  requireStoreManagerStoreOwnership,
} from "../../middlewares/index.ts";

export const uploadsRouter = Router();

// --- Image upload ---
// POST /api/v1/uploads/images - Upload product/store image
// Store Manager can upload only for own store/product contexts
// Admin can upload for any store
uploadsRouter.post(
  "/images",
  requireAuth,
  requireRole(["store_manager", "admin"]),
  uploadController.uploadImage
);

// POST /api/v1/uploads/signature - Get presigned/direct upload signature
// Store Manager/Admin
uploadsRouter.post(
  "/signature",
  requireAuth,
  requireRole(["store_manager", "admin"]),
  uploadController.getUploadSignature
);