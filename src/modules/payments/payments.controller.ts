import type { Request, Response } from 'express';
import paymentService from './payments.service.ts';
const getAllPayments=async (req: Request, res: Response) => {
    const payments=await paymentService.loadAllPayments();
    res.json({
        data:payments
    });
}

const notImplemented = (_req: Request, res: Response) => {
    res.status(501).json({ success: false, error: { code: "NOT_IMPLEMENTED", message: "Payment operation is not implemented yet." } });
}

const initiatePayment = async (req: Request, res: Response) => notImplemented(req, res);
const getPaymentSummary = async (req: Request, res: Response) => notImplemented(req, res);
const listTransactions = async (req: Request, res: Response) => notImplemented(req, res);
const listStoreTransactions = async (req: Request, res: Response) => notImplemented(req, res);
const reconcileTransaction = async (req: Request, res: Response) => notImplemented(req, res);

export default{
    getAllPayments,
    initiatePayment,
    getPaymentSummary,
    listTransactions,
    listStoreTransactions,
    reconcileTransaction
}