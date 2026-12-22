import {Router} from 'express';
import paymentsController from './payments.controller.ts';

const paymentsRouter = Router();    

paymentsRouter.get('/',paymentsController.getAllPayments);

export {paymentsRouter};