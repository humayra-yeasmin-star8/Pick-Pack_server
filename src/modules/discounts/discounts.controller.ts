import type { Request, Response } from 'express';
import discountService from './discounts.service.ts';

const getAllDiscounts = async (req: Request, res: Response) => {
    const discounts = await discountService.loadAllDiscounts();
    res.send({ data: discounts });
}

const getActiveDiscounts = async (req: Request, res: Response) => {
    const discounts = await discountService.loadActiveDiscounts();
    res.send({ data: discounts });
}

export default {
    getAllDiscounts,
    getActiveDiscounts
}
