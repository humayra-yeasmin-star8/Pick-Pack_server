import { Router } from 'express';
import { availabilityRouter } from '../availability/availability.route.ts';
import { productsRouter } from '../products/products.routes.ts';
const router = Router();

router.use('/availability', availabilityRouter);
router.use('/products', productsRouter);

export default router;