import { loadVisibleProducts } from "../products/products.service.ts";
import type { IDiscount } from './discounts.interface.ts'
import { discountCollection } from './discounts.interface.ts'

const MAX_ACTIVE_OFFERS = 10;

const loadAllDiscounts = async (): Promise<IDiscount[]> => {
  return discountCollection.find({}).toArray();
}

/**
 * Offers for the sale ticker. Real product discounts set by store managers come
 * first; the saved marketing messages are used only when nothing is on sale.
 */
const loadActiveDiscounts = async (): Promise<IDiscount[]> => {
  const products = await loadVisibleProducts();
  const offers = products
    .filter((product) => product.discountPercent !== undefined && product.inStock)
    .slice(0, MAX_ACTIVE_OFFERS)
    .map((product) => ({
      id: product.id,
      product: product.name,
      offer: `${product.discountPercent}% off`,
      isActive: true,
    }));
  if (offers.length > 0) return offers;
  return discountCollection.find({ isActive: true }).toArray();
}

export default {
  loadAllDiscounts,
  loadActiveDiscounts,
};
