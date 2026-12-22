import { Router } from 'express';
import { availabilityRouter } from '../availability/availability.route.ts';
import { productsRouter } from '../products/products.routes.ts';
import { paymentsRouter } from '../payments/payments.route.ts';

const router = Router();

router.use('/availability', availabilityRouter);
router.use('/products', productsRouter);
router.use('/payments',paymentsRouter);

export default router;