import type { Request, Response } from 'express';
import productService from './products.service.ts';

const getAllProducts=async (req: Request, res: Response) => {
    const products = await productService.loadAllProducts();
    res.send({data:products});
}
export default{
    getAllProducts
}