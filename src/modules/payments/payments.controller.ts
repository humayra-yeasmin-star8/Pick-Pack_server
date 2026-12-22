import type { Request, Response } from 'express';
import paymentService from './payments.service.ts';
const getAllPayments=async (req: Request, res: Response) => {
    const payments=await paymentService.loadAllPayments();
    res.json({
        data:payments
    });
}
export default{
    getAllPayments
}