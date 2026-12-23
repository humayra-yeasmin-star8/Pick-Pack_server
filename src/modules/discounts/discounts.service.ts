import type { IDiscount } from './discounts.interface.ts'
import { discountCollection } from './discounts.interface.ts'

const loadAllDiscounts = async (): Promise<IDiscount[]> => {
  const cursor = discountCollection.find({});
  return discountCollection.find({}).toArray();
}

export default {
  loadAllDiscounts
};
    