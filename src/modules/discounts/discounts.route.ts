import { Router } from 'express';
import discountController from './discounts.controller.ts'; 

export const discountsRouter = Router();

discountsRouter.get('/', discountController.getAllDiscounts);      
