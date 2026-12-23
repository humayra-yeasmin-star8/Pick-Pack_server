import { Router } from "express";
import homepageController from "./homepage.controller.ts";

export const homepageRouter = Router();

homepageRouter.get("/hero-banners", homepageController.getHeroBanners);
homepageRouter.get("/collections", homepageController.getCollections);
homepageRouter.get("/popular-products", homepageController.getPopularProducts);
homepageRouter.get("/fresh-picks", homepageController.getFreshPicks);
homepageRouter.get("/best-deals", homepageController.getBestDeals);
homepageRouter.get("/stores", homepageController.getStores);
homepageRouter.get("/new-arrivals", homepageController.getNewArrivals);
homepageRouter.get("/why-pick-pack", homepageController.getWhyPickPack);
