import { HttpError } from "../../lib/http.ts";
import type { CatalogProduct } from "../products/products.interface.ts";
import { findVisibleProducts } from "../products/products.service.ts";
import { cartCollection, type CartLine, type CartView } from "./cart.interface.ts";

function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function isDuplicateKey(error: unknown): boolean {
  return (error as { code?: unknown } | null)?.code === 11000;
}

function outOfStock(product: CatalogProduct): HttpError {
  return product.inStock
    ? new HttpError(
        422,
        "INSUFFICIENT_STOCK",
        `Only ${product.stockQuantity} of ${product.name} left in stock.`,
      )
    : new HttpError(422, "OUT_OF_STOCK", `${product.name} is out of stock.`);
}

async function requireProduct(productId: string): Promise<CatalogProduct> {
  const [product] = await findVisibleProducts([productId]);
  if (!product) throw new HttpError(404, "PRODUCT_NOT_FOUND", "This product is not available.");
  return product;
}

export async function getCart(userId: string): Promise<CartView> {
  const cart = await cartCollection.findOne({ _id: userId });
  const saved = cart?.items ?? [];
  const products = new Map(
    (await findVisibleProducts(saved.map((item) => item.productId))).map((p) => [p.id, p]),
  );

  const items = saved.map((item): CartLine => {
    const product = products.get(item.productId);
    const unitPrice = product?.price ?? 0;
    return {
      id: item.productId,
      productId: item.productId,
      name: product?.name ?? item.name,
      storeId: product?.storeId ?? cart?.storeId ?? "",
      storeName: product?.storeName ?? "",
      imageUrl: product?.imageUrl ?? "",
      unit: product?.unit ?? "",
      quantity: item.quantity,
      stockQuantity: product?.stockQuantity ?? 0,
      unitPrice,
      originalPrice: product?.originalPrice ?? unitPrice,
      lineTotal: roundMoney(unitPrice * item.quantity),
      available: product !== undefined,
    };
  });

  const subtotal = roundMoney(
    items.reduce((sum, item) => sum + item.originalPrice * item.quantity, 0),
  );
  const total = roundMoney(items.reduce((sum, item) => sum + item.lineTotal, 0));
  return {
    items,
    itemCount: items.reduce((sum, item) => sum + item.quantity, 0),
    subtotal,
    discountTotal: roundMoney(subtotal - total),
    total,
  };
}

export async function addItem(
  userId: string,
  productId: string,
  quantity: number,
): Promise<CartView> {
  const product = await requireProduct(productId);
  if (quantity > product.stockQuantity) throw outOfStock(product);

  // Two passes: a simultaneous request may add the same product in between.
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const now = new Date();
    const increased = await cartCollection.updateOne(
      {
        _id: userId,
        items: {
          $elemMatch: {
            productId: product.id,
            quantity: { $lte: product.stockQuantity - quantity },
          },
        },
      },
      { $inc: { "items.$.quantity": quantity }, $set: { updatedAt: now } },
    );
    if (increased.matchedCount > 0) return getCart(userId);

    try {
      // Matches a cart that is empty or from the same store (BR-001). When a
      // cart exists but does not match, the insert fails on its unique _id.
      await cartCollection.updateOne(
        {
          _id: userId,
          "items.productId": { $ne: product.id },
          $or: [{ storeId: product.storeId }, { items: { $size: 0 } }],
        },
        {
          $push: { items: { productId: product.id, name: product.name, quantity } },
          $set: { storeId: product.storeId, updatedAt: now },
          $setOnInsert: { customerUserId: userId, createdAt: now },
        },
        { upsert: true },
      );
      return getCart(userId);
    } catch (error) {
      if (!isDuplicateKey(error)) throw error;
    }

    const cart = await cartCollection.findOne({ _id: userId });
    if (cart && cart.items.length > 0 && cart.storeId !== product.storeId) {
      throw new HttpError(
        409,
        "CART_STORE_CONFLICT",
        "Your cart has items from another store. Clear your cart to shop from this one.",
      );
    }
    const existing = cart?.items.find((item) => item.productId === product.id);
    if (existing && existing.quantity + quantity > product.stockQuantity) {
      throw outOfStock(product);
    }
  }
  throw new HttpError(409, "CART_CONFLICT", "Your cart just changed. Please try again.");
}

export async function updateItem(
  userId: string,
  productId: string,
  quantity: number,
): Promise<CartView> {
  const product = await requireProduct(productId);
  if (quantity > product.stockQuantity) throw outOfStock(product);

  const result = await cartCollection.updateOne(
    { _id: userId, "items.productId": product.id },
    { $set: { "items.$.quantity": quantity, updatedAt: new Date() } },
  );
  if (result.matchedCount === 0) {
    throw new HttpError(404, "CART_ITEM_NOT_FOUND", "This product is not in your cart.");
  }
  return getCart(userId);
}

export async function removeItem(userId: string, productId: string): Promise<CartView> {
  await cartCollection.updateOne(
    { _id: userId },
    { $pull: { items: { productId } }, $set: { updatedAt: new Date() } },
  );
  return getCart(userId);
}

export async function clearCart(userId: string): Promise<CartView> {
  await cartCollection.deleteOne({ _id: userId });
  return getCart(userId);
}
