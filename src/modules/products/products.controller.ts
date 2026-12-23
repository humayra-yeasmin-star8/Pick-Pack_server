import type { Request, Response } from 'express';
import productService from './products.service.ts';

const getAllProducts=async (req: Request, res: Response) => {
    const products = await productService.loadAllProducts();
    res.send({data:products});
}
const getProductById = async (req: Request, res: Response) => {
    res.status(501).json({ success: false, error: { code: "NOT_IMPLEMENTED", message: "Product detail is not implemented yet." } });
}
export default{
    getAllProducts,
    getProductById
}