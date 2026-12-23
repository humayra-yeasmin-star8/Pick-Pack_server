import type { IDiscount } from './discounts.interface.ts'
import { discountCollection } from './discounts.interface.ts'

const loadAllDiscounts = async (): Promise<IDiscount[]> => {
  return discountCollection.find({}).toArray();
}

const loadActiveDiscounts = async (): Promise<IDiscount[]> => {
  return discountCollection.find({ isActive: true }).toArray();
}

export default {
  loadAllDiscounts,
  loadActiveDiscounts,
};
    