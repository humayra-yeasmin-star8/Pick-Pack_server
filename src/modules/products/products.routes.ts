import { Router } from 'express';
import productController from './products.controller.ts'; 

export const productsRouter = Router();

productsRouter.get('/', productController.getAllProducts);      
