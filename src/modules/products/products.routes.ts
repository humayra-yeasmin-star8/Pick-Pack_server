import { Router } from 'express';
import { getAllProducts } from './products.management.ts';

export const productsRouter = Router();

productsRouter.get('/',(req,res)=>{
    res.send({data:[1,2,3,4]});
});       
