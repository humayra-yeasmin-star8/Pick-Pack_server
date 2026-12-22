import type { IProduct } from './products.interface.ts';
import { productCollection } from './products.interface.ts';

const loadAllProducts = async (): Promise<IProduct[]> => {
    const cursor = productCollection.find({});
  return productCollection.find({}).toArray();
};

export default {
  loadAllProducts
};
