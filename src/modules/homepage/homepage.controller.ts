import type { Request, Response } from "express";
import homepageService from "./homepage.service.ts";

const getHeroBanners = async (_req: Request, res: Response) => {
  const data = await homepageService.getHeroBanners();
  res.send({ data });
};

const getCollections = async (_req: Request, res: Response) => {
  const data = await homepageService.getCollections();
  res.send({ data });
};

const getPopularProducts = async (_req: Request, res: Response) => {
  const data = await homepageService.getPopularProducts();
  res.send({ data });
};

const getFreshPicks = async (_req: Request, res: Response) => {
  const data = await homepageService.getFreshPicks();
  res.send({ data });
};

const getBestDeals = async (_req: Request, res: Response) => {
  const data = await homepageService.getBestDeals();
  res.send({ data });
};

const getStores = async (_req: Request, res: Response) => {
  const data = await homepageService.getStores();
  res.send({ data });
};

const getNewArrivals = async (_req: Request, res: Response) => {
  const data = await homepageService.getNewArrivals();
  res.send({ data });
};

const getWhyPickPack = async (_req: Request, res: Response) => {
  const data = await homepageService.getWhyPickPack();
  res.send({ data });
};

export default {
  getHeroBanners,
  getCollections,
  getPopularProducts,
  getFreshPicks,
  getBestDeals,
  getStores,
  getNewArrivals,
  getWhyPickPack,
};
