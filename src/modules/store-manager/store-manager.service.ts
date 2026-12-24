import { ObjectId, type Filter, type Sort } from "mongodb";

import { db } from "../../config/db.ts";
import { categoryCollection, type ICategory } from "../categories/categories.interface.ts";
import { orderCollection, type IOrder } from "../orders/orders.interface.ts";
import { productCollection, type IProduct } from "../products/products.interface.ts";
import { storeCollection, type IStore } from "../stores/stores.interface.ts";

import type {
  PagedResult,
  PaginationMeta,
  StoreManagerOrder,
  StoreManagerProduct,
  StoreManagerProfile,
  StoreManagerSummary,
} from "./store-manager.interface.ts";
import {
  MAX_PAGE_SIZE,
  normalizeOrderAction,
  parsePagination,
  parseSort,
  readQueryString,
  validateProductInput,
  validateProfileInput,
  type ProductInput,
  type QueryParams,
} from "./store-manager.validation.ts";

type UserDocument = {
  _id: ObjectId | string;
  name?: string;
  email?: string;
  role?: string;
  status?: string;
  image?: string | null;
  createdAt?: Date | string;
  updatedAt?: Date | string;
};

const userCollection = db.collection<UserDocument>("user");

export class StoreManagerError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function validationError(message: string): never {
  throw new StoreManagerError(400, "VALIDATION_ERROR", message);
}

function notFound(message: string): never {
  throw new StoreManagerError(404, "NOT_FOUND", message);
}

function forbidden(message: string): never {
  throw new StoreManagerError(403, "FORBIDDEN", message);
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function idCandidates(id: string): Array<ObjectId | string> {
  const values: Array<ObjectId | string> = [];
  if (ObjectId.isValid(id)) values.push(new ObjectId(id));
  values.push(id);
  return values;
}

function idToString(value: unknown): string {
  if (value instanceof ObjectId) return value.toHexString();
  if (typeof value === "string") return value;
  if (value && typeof value === "object" && "toString" in value) return String(value);
  return "";
}

function toNumber(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function toIso(value: unknown): string | null {
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "string") {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? (value || null) : parsed.toISOString();
  }
  return null;
}

function buildPaginationMeta(
  page: number,
  pageSize: number,
  totalItems: number,
): PaginationMeta {
  const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / pageSize);
  return {
    page,
    pageSize,
    totalItems,
    totalPages,
    hasNextPage: totalPages > 0 && page < totalPages,
    hasPrevPage: page > 1,
  };
}

function normalizeAccountStatus(status: unknown): "active" | "blocked" {
  return status === "blocked" ? "blocked" : "active";
}

function asSort(value: Record<string, 1 | -1>): Sort {
  return value as unknown as Sort;
}

async function findOwnedStores(userId: string, fallbackStoreIds: string[] = []): Promise<IStore[]> {
  const or: Filter<IStore>[] = [{ ownerUserId: { $in: idCandidates(userId) } as any }];
  const storeIdCandidates: Array<ObjectId | string> = [];
  for (const id of fallbackStoreIds) {
    for (const candidate of idCandidates(id)) storeIdCandidates.push(candidate);
  }
  if (storeIdCandidates.length > 0) {
    or.push({ _id: { $in: storeIdCandidates } as any });
  }
  return storeCollection.find({ $or: or } as Filter<IStore>).toArray();
}

async function requireOwnedStore(
  userId: string,
  fallbackStoreIds: string[] = [],
): Promise<IStore> {
  const stores = await findOwnedStores(userId, fallbackStoreIds);
  if (stores.length === 0) {
    throw new StoreManagerError(
      404,
      "STORE_NOT_FOUND",
      "No store is set up for this account yet. Create one from the My Store page.",
    );
  }
  // Prefer approved/active store when multiple exist (seed has 2 stores for same owner).
  return (
    stores.find((s) => s.status === "approved" && s.isActive !== false) ??
    stores[0]
  );
}

function storeIdFilter(storeId: unknown): Filter<IProduct> {
  const id = idToString(storeId);
  return { storeId: { $in: idCandidates(id) } } as Filter<IProduct>;
}

function storeIdFilterForOrder(storeId: unknown): Filter<IOrder> {
  const id = idToString(storeId);
  return { storeId: { $in: idCandidates(id) } } as Filter<IOrder>;
}

function isLowStock(stockQuantity: number): boolean {
  return stockQuantity > 0 && stockQuantity <= 5;
}

function isOutOfStock(stockQuantity: number): boolean {
  return stockQuantity <= 0;
}

function orderStatusValue(order: IOrder): string {
  return String(order.orderStatus ?? order.status ?? "pending");
}

function orderFinalTotal(order: IOrder): number {
  return roundCurrency(toNumber(order.pricing?.finalTotal ?? order.pricing?.finalPayableAmount ?? 0));
}

function orderItemCount(order: IOrder): number {
  return (order.items ?? []).reduce((total, item) => total + Math.max(1, toNumber(item.quantity) || 1), 0);
}

async function loadCategoryNames(ids: string[]): Promise<Map<string, string>> {
  const candidates: Array<ObjectId | string> = [];
  for (const id of ids) for (const c of idCandidates(id)) candidates.push(c);
  const map = new Map<string, string>();
  if (candidates.length === 0) return map;
  const docs = await categoryCollection
    .find({ _id: { $in: candidates } } as Filter<ICategory>)
    .toArray();
  for (const doc of docs) map.set(idToString(doc._id), doc.name ?? "");
  return map;
}

async function loadUserNames(ids: string[]): Promise<Map<string, string>> {
  const candidates: Array<ObjectId | string> = [];
  for (const id of ids) for (const c of idCandidates(id)) candidates.push(c);
  const map = new Map<string, string>();
  if (candidates.length === 0) return map;
  const docs = await userCollection
    .find({ _id: { $in: candidates } } as Filter<UserDocument>)
    .project({ _id: 1, name: 1 })
    .toArray();
  for (const doc of docs as UserDocument[]) map.set(idToString(doc._id), doc.name ?? "");
  return map;
}

function mapProduct(
  product: IProduct,
  storeName: string,
  categoryName: string | null,
): StoreManagerProduct {
  return {
    id: idToString(product._id),
    name: product.name ?? "",
    description: product.description ?? "",
    storeId: idToString(product.storeId),
    storeName,
    categoryId: idToString(product.categoryId),
    categoryName,
    price: roundCurrency(toNumber(product.price)),
    discountedPrice:
      product.discountedPrice === undefined || product.discountedPrice === null
        ? null
        : roundCurrency(toNumber(product.discountedPrice)),
    stockQuantity: Math.max(0, Math.trunc(toNumber(product.stockQuantity))),
    unit: product.unit ?? "",
    imageUrl: product.imageUrl ?? (product.imageUrls?.[0] ?? null),
    isActive: product.isActive !== false,
    createdAt: toIso(product.createdAt),
    updatedAt: toIso(product.updatedAt),
  };
}

function mapOrder(order: IOrder, customerName: string | null): StoreManagerOrder {
  return {
    id: idToString(order._id),
    orderNumber: order.orderNumber ?? idToString(order._id),
    customerId: idToString(order.customerUserId),
    customerName,
    storeId: idToString(order.storeId),
    status: orderStatusValue(order),
    deliveryStatus: (order as any).deliveryStatus ?? (order as any).delivery?.status ?? null,
    paymentStatus: order.paymentStatus ?? "pending",
    paymentMethod: order.paymentMethod ?? "",
    finalTotal: orderFinalTotal(order),
    currency: order.pricing?.currency ?? "BDT",
    itemCount: orderItemCount(order),
    placedAt: toIso(order.placedAt),
    createdAt: toIso(order.createdAt),
  };
}

function mapProfile(doc: UserDocument): StoreManagerProfile {
  return {
    id: idToString(doc._id),
    name: doc.name ?? "",
    email: doc.email ?? "",
    role: "store_manager",
    status: normalizeAccountStatus(doc.status),
    image: typeof doc.image === "string" ? doc.image : null,
    createdAt: toIso(doc.createdAt),
    updatedAt: toIso(doc.updatedAt),
  };
}

async function getOwnedProductOrThrow(storeId: unknown, productId: string): Promise<IProduct> {
  const doc = await productCollection.findOne({
    _id: { $in: idCandidates(productId) },
    ...storeIdFilter(storeId),
  } as Filter<IProduct>);
  if (!doc) notFound("Product was not found in your store.");
  return doc;
}

async function getOwnedOrderOrThrow(storeId: unknown, orderId: string): Promise<IOrder> {
  const doc = await orderCollection.findOne({
    _id: { $in: idCandidates(orderId) },
    ...storeIdFilterForOrder(storeId),
  } as Filter<IOrder>);
  if (!doc) notFound("Order was not found for your store.");
  return doc;
}
export async function getDashboardSummary(
  userId: string,
  storeIds: string[] = [],
): Promise<StoreManagerSummary> {
  const store = await requireOwnedStore(userId, storeIds);
  const filter = storeIdFilter(store._id);

  const [totalProducts, availableProducts, lowStockProducts, outOfStockProducts] =
    await Promise.all([
      productCollection.countDocuments(filter),
      productCollection.countDocuments({
        ...filter,
        isActive: { $ne: false },
        stockQuantity: { $gt: 0 },
      } as Filter<IProduct>),
      productCollection.countDocuments({
        ...filter,
        stockQuantity: { $gt: 0, $lte: 5 },
      } as Filter<IProduct>),
      productCollection.countDocuments({
        ...filter,
        stockQuantity: { $lte: 0 },
      } as Filter<IProduct>),
    ]);

  const orderFilter = storeIdFilterForOrder(store._id);
  const [totalOrders, pendingOrders, completedOrders, salesAgg] = await Promise.all([
    orderCollection.countDocuments(orderFilter),
    orderCollection.countDocuments({
      ...orderFilter,
      $or: [{ orderStatus: "pending" }, { status: "pending" }],
    } as Filter<IOrder>),
    orderCollection.countDocuments({
      ...orderFilter,
      $or: [
        { orderStatus: { $in: ["delivered", "completed"] } },
        { status: { $in: ["delivered", "completed"] } },
      ],
    } as Filter<IOrder>),
    orderCollection
      .aggregate([
        { $match: orderFilter as unknown as Record<string, unknown> },
        {
          $match: {
            $or: [
              { orderStatus: { $nin: ["cancelled", "canceled"] } },
              { status: { $nin: ["cancelled", "canceled"] } },
              { orderStatus: { $exists: false }, status: { $exists: false } },
            ],
          },
        },
        {
          $group: {
            _id: null,
            total: {
              $sum: {
                $ifNull: [
                  "$pricing.finalTotal",
                  { $ifNull: ["$pricing.finalPayableAmount", 0] },
                ],
              },
            },
          },
        },
      ])
      .toArray(),
  ]);

  const totalSales = roundCurrency(toNumber((salesAgg[0] as { total?: unknown } | undefined)?.total));

  return {
    store: {
      id: idToString(store._id),
      name: store.name ?? "",
      status: store.status ?? "",
    },
    totals: {
      totalProducts,
      availableProducts,
      lowStockProducts,
      outOfStockProducts,
      totalOrders,
      pendingOrders,
      completedOrders,
      totalSales,
    },
  };
}

const PRODUCT_SORT_FIELDS = ["createdAt", "updatedAt", "name", "price", "stockQuantity"] as const;

export async function listProducts(
  userId: string,
  query: QueryParams,
  storeIds: string[] = [],
): Promise<PagedResult<StoreManagerProduct>> {
  const store = await requireOwnedStore(userId, storeIds);
  const pagination = parsePagination(query);
  if (!pagination.ok) validationError(pagination.message);
  const sort = parseSort(query, PRODUCT_SORT_FIELDS, "createdAt", "desc");
  if (!sort.ok) validationError(sort.message);

  const filter: Filter<IProduct> = { ...storeIdFilter(store._id) };
  const search = readQueryString(query, "search");
  if (search) {
    const pattern = new RegExp(escapeRegex(search), "i");
    filter.$or = [{ name: pattern }, { description: pattern }, { unit: pattern }];
  }
  const isActive = readQueryString(query, "isActive");
  if (isActive === "true") filter.isActive = { $ne: false } as any;
  if (isActive === "false") filter.isActive = false as any;

  const stock = readQueryString(query, "stock");
  if (stock === "out") filter.stockQuantity = { $lte: 0 } as any;
  if (stock === "low") filter.stockQuantity = { $gt: 0, $lte: 5 } as any;
  if (stock === "available") filter.stockQuantity = { $gt: 0 } as any;

  const sortDoc = asSort({ [sort.value.by]: sort.value.order === "asc" ? 1 : -1 });

  const [docs, totalItems] = await Promise.all([
    productCollection
      .find(filter)
      .sort(sortDoc)
      .skip(pagination.value.skip)
      .limit(pagination.value.pageSize)
      .toArray(),
    productCollection.countDocuments(filter),
  ]);

  const categoryNames = await loadCategoryNames(docs.map((d) => idToString(d.categoryId)));
  return {
    items: docs.map((doc) =>
      mapProduct(doc, store.name ?? "", categoryNames.get(idToString(doc.categoryId)) ?? null),
    ),
    pagination: buildPaginationMeta(pagination.value.page, pagination.value.pageSize, totalItems),
  };
}

export async function getProduct(
  userId: string,
  productId: string,
  storeIds: string[] = [],
): Promise<StoreManagerProduct> {
  const store = await requireOwnedStore(userId, storeIds);
  const doc = await getOwnedProductOrThrow(store._id, productId);
  const categoryNames = await loadCategoryNames([idToString(doc.categoryId)]);
  return mapProduct(doc, store.name ?? "", categoryNames.get(idToString(doc.categoryId)) ?? null);
}

export async function createProduct(
  userId: string,
  body: Record<string, unknown>,
  storeIds: string[] = [],
): Promise<StoreManagerProduct> {
  const store = await requireOwnedStore(userId, storeIds);
  if (store.status !== "approved") {
    throw new StoreManagerError(403, "STORE_NOT_APPROVED", "Your store must be approved before adding products.");
  }
  const parsed = validateProductInput(body, "create");
  if (!parsed.ok) validationError(parsed.message);
  const input = parsed.value as ProductInput;

  // Validate category exists (best-effort; categories are active in public list)
  const category = await categoryCollection.findOne({
    _id: { $in: idCandidates(input.categoryId) },
  } as Filter<ICategory>);
  if (!category) validationError("categoryId does not reference an existing category.");

  const now = new Date();
  const doc: Omit<IProduct, "_id"> = {
    name: input.name,
    description: input.description,
    storeId: idToString(store._id),
    categoryId: idToString(category._id),
    price: input.price,
    discountedPrice: input.discountedPrice,
    stockQuantity: input.stockQuantity,
    unit: input.unit,
    imageUrl: input.imageUrl,
    imageUrls: input.imageUrl ? [input.imageUrl] : [],
    isActive: input.isActive,
    createdAt: now,
    updatedAt: now,
  };

  const result = await productCollection.insertOne(doc as any);
  const created = await productCollection.findOne({ _id: result.insertedId } as Filter<IProduct>);
  if (!created) throw new StoreManagerError(500, "INTERNAL_ERROR", "Product was created but could not be reloaded.");
  return mapProduct(created, store.name ?? "", category.name ?? null);
}

export async function updateProduct(
  userId: string,
  productId: string,
  body: Record<string, unknown>,
  storeIds: string[] = [],
): Promise<StoreManagerProduct> {
  const store = await requireOwnedStore(userId, storeIds);
  const existing = await getOwnedProductOrThrow(store._id, productId);
  const parsed = validateProductInput(body, "update");
  if (!parsed.ok) validationError(parsed.message);
  const input = parsed.value;

  // If price/discountedPrice only partially provided, validate the merged result.
  const nextPrice = input.price ?? toNumber(existing.price);
  const nextDiscount =
    input.discountedPrice !== undefined ? input.discountedPrice : (existing.discountedPrice ?? null);
  if (nextDiscount !== null && nextDiscount >= nextPrice) {
    validationError("discountedPrice must be lower than price.");
  }

  let categoryName: string | null = null;
  const update: Record<string, unknown> = { updatedAt: new Date() };
  if (input.name !== undefined) update.name = input.name;
  if (input.description !== undefined) update.description = input.description;
  if (input.categoryId !== undefined) {
    const category = await categoryCollection.findOne({
      _id: { $in: idCandidates(input.categoryId) },
    } as Filter<ICategory>);
    if (!category) validationError("categoryId does not reference an existing category.");
    update.categoryId = idToString(category._id);
    categoryName = category.name ?? null;
  }
  if (input.price !== undefined) update.price = input.price;
  if (input.discountedPrice !== undefined) update.discountedPrice = input.discountedPrice;
  if (input.stockQuantity !== undefined) update.stockQuantity = input.stockQuantity;
  if (input.unit !== undefined) update.unit = input.unit;
  if (input.imageUrl !== undefined) {
    update.imageUrl = input.imageUrl;
    update.imageUrls = input.imageUrl ? [input.imageUrl] : [];
  }
  if (input.isActive !== undefined) update.isActive = input.isActive;

  await productCollection.updateOne({ _id: existing._id } as Filter<IProduct>, { $set: update });
  const updated = await getOwnedProductOrThrow(store._id, productId);
  if (categoryName === null) {
    const names = await loadCategoryNames([idToString(updated.categoryId)]);
    categoryName = names.get(idToString(updated.categoryId)) ?? null;
  }
  return mapProduct(updated, store.name ?? "", categoryName);
}

export async function deleteProduct(
  userId: string,
  productId: string,
  storeIds: string[] = [],
): Promise<{ id: string; deleted: boolean }> {
  const store = await requireOwnedStore(userId, storeIds);
  const existing = await getOwnedProductOrThrow(store._id, productId);
  await productCollection.deleteOne({ _id: existing._id } as Filter<IProduct>);
  return { id: idToString(existing._id), deleted: true };
}

const ORDER_SORT_FIELDS = ["createdAt", "placedAt", "status", "finalTotal"] as const;

export async function listOrders(
  userId: string,
  query: QueryParams,
  storeIds: string[] = [],
): Promise<PagedResult<StoreManagerOrder>> {
  const store = await requireOwnedStore(userId, storeIds);
  const pagination = parsePagination(query);
  if (!pagination.ok) validationError(pagination.message);
  const sort = parseSort(query, ORDER_SORT_FIELDS, "createdAt", "desc");
  if (!sort.ok) validationError(sort.message);

  const filter: Filter<IOrder> = { ...storeIdFilterForOrder(store._id) };
  const status = readQueryString(query, "status");
  if (status) {
    // Support filtering by canonical stored values and common aliases.
    const normalized = status.trim().toLowerCase();
    const statusMap: Record<string, string[]> = {
      pending: ["pending"],
      confirmed: ["confirmed"],
      cancelled: ["cancelled", "canceled"],
      canceled: ["cancelled", "canceled"],
      packing: ["packing", "ready_for_delivery", "processing"],
      ready_for_delivery: ["packing", "ready_for_delivery"],
      delivery_ongoing: ["delivery_ongoing", "out_for_delivery"],
      out_for_delivery: ["delivery_ongoing", "out_for_delivery"],
      delivered: ["delivered", "completed"],
      completed: ["delivered", "completed"],
    };
    const values = statusMap[normalized] ?? [normalized];
    filter.$or = [{ orderStatus: { $in: values } }, { status: { $in: values } }] as any;
  }

  // search by orderNumber (safe regex) or customer name resolved post-query is expensive;
  // support orderNumber prefix/contains search at DB level.
  const search = readQueryString(query, "search");
  if (search) {
    const pattern = new RegExp(escapeRegex(search), "i");
    const searchOr: any[] = [{ orderNumber: pattern }];
    // also allow exact-ish _id match
    if (ObjectId.isValid(search)) searchOr.push({ _id: new ObjectId(search) });
    filter.$and = [...(filter.$and ?? []), { $or: searchOr }] as any;
  }

  const sortField = sort.value.by === "finalTotal" ? "pricing.finalTotal" : sort.value.by === "status" ? "orderStatus" : sort.value.by;
  const sortDoc = asSort({ [sortField]: sort.value.order === "asc" ? 1 : -1 });

  const [docs, totalItems] = await Promise.all([
    orderCollection
      .find(filter)
      .sort(sortDoc)
      .skip(pagination.value.skip)
      .limit(pagination.value.pageSize)
      .toArray(),
    orderCollection.countDocuments(filter),
  ]);

  const userNames = await loadUserNames(docs.map((d) => idToString(d.customerUserId)));
  return {
    items: docs.map((doc) => mapOrder(doc, userNames.get(idToString(doc.customerUserId)) ?? null)),
    pagination: buildPaginationMeta(pagination.value.page, pagination.value.pageSize, totalItems),
  };
}

export async function updateOrderStatus(
  userId: string,
  orderId: string,
  body: Record<string, unknown>,
  storeIds: string[] = [],
): Promise<StoreManagerOrder> {
  const store = await requireOwnedStore(userId, storeIds);
  const existing = await getOwnedOrderOrThrow(store._id, orderId);

  const normalized = normalizeOrderAction(body.status ?? body.action);
  if (!normalized.ok) validationError(normalized.message);

  const now = new Date();
  const update: Record<string, unknown> = {
    orderStatus: normalized.value.orderStatus,
    status: normalized.value.orderStatus,
    updatedAt: now,
  };
  if (normalized.value.deliveryStatus) {
    update.deliveryStatus = normalized.value.deliveryStatus;
    // Keep legacy delivery.status in sync for existing seed/docs shape.
    (update as any)["delivery.status"] = normalized.value.deliveryStatus;
  }
  if (normalized.value.orderStatus === "cancelled") {
    update.cancelledAt = now;
  }
  if (normalized.value.orderStatus === "delivered") {
    update.deliveredAt = now;
  }

  const historyEntry = {
    status: normalized.value.orderStatus,
    deliveryStatus: normalized.value.deliveryStatus ?? null,
    changedBy: userId,
    changedAt: now,
    note: `Status updated by store manager (${normalized.value.action}).`,
  };

  await orderCollection.updateOne(
    { _id: existing._id } as Filter<IOrder>,
    {
      $set: update,
      $push: { statusHistory: historyEntry } as any,
    },
  );

  const updated = await getOwnedOrderOrThrow(store._id, orderId);
  const userNames = await loadUserNames([idToString(updated.customerUserId)]);
  return mapOrder(updated, userNames.get(idToString(updated.customerUserId)) ?? null);
}

export async function getProfile(
  userId: string,
  storeIds: string[] = [],
): Promise<StoreManagerProfile & { store: { id: string; name: string; status: string } | null }> {
  const store = await findOwnedStores(userId, storeIds).then(
    (s) => s.find((x) => x.status === "approved") ?? s[0] ?? null,
  );
  const user = await userCollection.findOne({
    _id: { $in: idCandidates(userId) },
  } as Filter<UserDocument>);
  if (!user) notFound("Profile was not found.");

  // Guard: only allow own store-manager profile through this endpoint.
  if (user.role !== "store_manager") {
    throw new StoreManagerError(403, "FORBIDDEN", "Store manager access required.");
  }

  return {
    ...mapProfile(user),
    store: store
      ? { id: idToString(store._id), name: store.name ?? "", status: store.status ?? "" }
      : null,
  };
}

export async function updateProfile(
  userId: string,
  body: Record<string, unknown>,
): Promise<StoreManagerProfile> {
  const parsed = validateProfileInput(body);
  if (!parsed.ok) validationError(parsed.message);

  const existing = await userCollection.findOne({
    _id: { $in: idCandidates(userId) },
  } as Filter<UserDocument>);
  if (!existing) notFound("Profile was not found.");
  if (existing.role !== "store_manager") {
    throw new StoreManagerError(403, "FORBIDDEN", "Store manager access required.");
  }

  await userCollection.updateOne(
    { _id: existing._id } as Filter<UserDocument>,
    { $set: { ...parsed.value, updatedAt: new Date() } },
  );

  const updated = await userCollection.findOne({
    _id: { $in: idCandidates(userId) },
  } as Filter<UserDocument>);
  if (!updated) notFound("Profile was not found after update.");
  return mapProfile(updated);
}
