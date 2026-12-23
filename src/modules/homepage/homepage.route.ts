import { Router } from "express";
import homepageController from "./homepage.controller.ts";
import {
  optionalAuth,
  requireRole,
} from "../../middlewares/index.ts";

export const homepageRouter = Router();

// --- Public endpoints (no authentication required) ---
// These are genuinely public homepage/frontend resources
homepageRouter.get(
  "/hero-banners",
  optionalAuth,
  requireRole(["customer", "store_manager", "admin"], { optional: true }),
  homepageController.getHeroBanners
);
homepageRouter.get(
  "/collections",
  optionalAuth,
  requireRole(["customer", "store_manager", "admin"], { optional: true }),
  homepageController.getCollections
);
homepageRouter.get(
  "/popular-products",
  optionalAuth,
  requireRole(["customer", "store_manager", "admin"], { optional: true }),
  homepageController.getPopularProducts
);
homepageRouter.get(
  "/fresh-picks",
  optionalAuth,
  requireRole(["customer", "store_manager", "admin"], { optional: true }),
  homepageController.getFreshPicks
);
homepageRouter.get(
  "/best-deals",
  optionalAuth,
  requireRole(["customer", "store_manager", "admin"], { optional: true }),
  homepageController.getBestDeals
);
homepageRouter.get(
  "/stores",
  optionalAuth,
  requireRole(["customer", "store_manager", "admin"], { optional: true }),
  homepageController.getStores
);
homepageRouter.get(
  "/new-arrivals",
  optionalAuth,
  requireRole(["customer", "store_manager", "admin"], { optional: true }),
  homepageController.getNewArrivals
);
homepageRouter.get(
  "/why-pick-pack",
  optionalAuth,
  requireRole(["customer", "store_manager", "admin"], { optional: true }),
  homepageController.getWhyPickPack
);