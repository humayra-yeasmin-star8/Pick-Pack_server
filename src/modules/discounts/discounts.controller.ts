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

const listDiscountRules = async (_req: Request, res: Response) => {
    res.status(501).json({ success: false, error: { code: "NOT_IMPLEMENTED", message: "Discount rules are not implemented yet." } });
}

const createDiscountRule = async (_req: Request, res: Response) => {
    res.status(501).json({ success: false, error: { code: "NOT_IMPLEMENTED", message: "Discount rules are not implemented yet." } });
}

const updateDiscountRule = async (_req: Request, res: Response) => {
    res.status(501).json({ success: false, error: { code: "NOT_IMPLEMENTED", message: "Discount rules are not implemented yet." } });
}

const updateDiscountRuleStatus = async (_req: Request, res: Response) => {
    res.status(501).json({ success: false, error: { code: "NOT_IMPLEMENTED", message: "Discount rules are not implemented yet." } });
}

export default {
    getAllDiscounts,
    getActiveDiscounts,
    listDiscountRules,
    createDiscountRule,
    updateDiscountRule,
    updateDiscountRuleStatus,
}
