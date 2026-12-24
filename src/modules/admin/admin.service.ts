import { ObjectId, type Filter, type Sort } from "mongodb";

import { HttpError } from "../../lib/http.ts";
import { auth } from "../auth/auth.ts";
import { categoryCollection, type ICategory } from "../categories/categories.interface.ts";
import { currentStatus } from "../orders/orders.status.ts";
import {
  sessionCollection,
  userCollection,
  type SessionDocument,
  type UserDocument,
} from "../auth/auth.interface.ts";
import { orderCollection, type IOrder } from "../orders/orders.interface.ts";
import {
  paymentCollection,
  type Payment,
} from "../payments/payments.interface.ts";
import {
  productCollection,
  type IProduct,
} from "../products/products.interface.ts";
import { storeCollection, type IStore } from "../stores/stores.interface.ts";
import type {
  AccountStatus,
  AdminOrder,
  AdminOrderDetail,
  AdminProduct,
  AdminProfile,
  AdminRole,
  AdminStore,
  AdminTransaction,
  AdminUser,
  DashboardSummary,
  PagedResult,
  PaginationMeta,
} from "./admin.interface.ts";

export type QueryParams = Record<string, unknown>;
type SortOrder = "asc" | "desc";

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 100;

const USER_ROLES: readonly AdminRole[] = [
  "customer",
  "store_manager",
  "admin",
];
const STORE_STATUSES = [
  "pending_approval",
  "approved",
  "rejected",
  "inactive",
] as const;

const USER_SORT_FIELDS = ["createdAt", "name", "email", "role", "status"];
const STORE_SORT_FIELDS = ["createdAt", "name", "status"];
const PRODUCT_SORT_FIELDS = ["createdAt", "name", "price", "stockQuantity"];
const ORDER_SORT_FIELDS = ["createdAt", "placedAt", "orderNumber"];
const TRANSACTION_SORT_FIELDS = ["createdAt", "amount", "status"];

/**
 * Domain error carrying the HTTP status and API error code so controllers can
 * produce the documented error envelope without leaking internals.
 */
export class AdminError extends HttpError {}

function validationError(message: string): never {
  throw new AdminError(400, "VALIDATION_ERROR", message);
}

function readString(query: QueryParams, key: string): string | undefined {
  const value = query[key];
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed === "" ? undefined : trimmed;
  }
  if (Array.isArray(value) && typeof value[0] === "string") {
    const trimmed = value[0].trim();
    return trimmed === "" ? undefined : trimmed;
  }
  return undefined;
}

function parseInteger(
  raw: string | undefined,
  fallback: number,
  label: string,
): number {
  if (raw === undefined) return fallback;
  if (!/^-?\d+$/.test(raw)) validationError(`${label} must be an integer.`);
  return Number.parseInt(raw, 10);
}

export function parsePagination(query: QueryParams): {
  page: number;
  pageSize: number;
  skip: number;
} {
  const page = parseInteger(readString(query, "page"), 1, "page");
  const pageSize = parseInteger(
    readString(query, "pageSize"),
    DEFAULT_PAGE_SIZE,
    "pageSize",
  );

  if (page < 1) validationError("page must be at least 1.");
  if (pageSize < 1 || pageSize > MAX_PAGE_SIZE) {
    validationError(`pageSize must be between 1 and ${MAX_PAGE_SIZE}.`);
  }

  return { page, pageSize, skip: (page - 1) * pageSize };
}

function parseSort(
  query: QueryParams,
  allowedFields: readonly string[],
  fallbackBy: string,
  fallbackOrder: SortOrder,
): { sort: Sort; by: string; order: SortOrder } {
  const by = readString(query, "sortBy") ?? fallbackBy;
  if (!allowedFields.includes(by)) {
    validationError(`sortBy must be one of: ${allowedFields.join(", ")}.`);
  }

  const order = (readString(query, "sortOrder") ?? fallbackOrder).toLowerCase();
  if (order !== "asc" && order !== "desc") {
    validationError("sortOrder must be asc or desc.");
  }

  return { sort: { [by]: order === "asc" ? 1 : -1 }, by, order };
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
    hasNextPage: page < totalPages,
    hasPrevPage: page > 1,
  };
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function searchPattern(value: string): RegExp {
  return new RegExp(escapeRegex(value), "i");
}

function idCandidates(id: string): Array<ObjectId | string> {
  const candidates: Array<ObjectId | string> = [id];
  if (ObjectId.isValid(id)) {
    const objectId = new ObjectId(id);
    if (objectId.toHexString() === id.toLowerCase()) {
      candidates.unshift(objectId);
    }
  }
  return candidates;
}

function idToString(value: unknown): string {
  if (typeof value === "string") return value;
  if (value instanceof ObjectId) return value.toHexString();
  if (value === null || value === undefined) return "";
  return String(value);
}

function toNumber(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

function roundCurrency(value: number): number {
  return Math.round(value * 100) / 100;
}

function toIso(value: unknown): string | null {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value.toISOString();
  }
  if (typeof value === "string") {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? value || null : parsed.toISOString();
  }
  return null;
}

function toTime(value: unknown): number {
  if (value instanceof Date) return value.getTime();
  if (typeof value === "string") {
    const parsed = Date.parse(value);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  return 0;
}

function normalizeRole(role: unknown): AdminRole {
  const value = typeof role === "string" ? role.trim().toLowerCase() : "";
  if (value === "admin") return "admin";
  if (value === "store_manager") return "store_manager";
  return "customer";
}

function normalizeAccountStatus(status: unknown): AccountStatus {
  return typeof status === "string" && status.trim().toLowerCase() === "blocked"
    ? "blocked"
    : "active";
}

function mapUser(doc: UserDocument): AdminUser {
  return {
    id: idToString(doc._id),
    name: doc.name ?? "",
    email: doc.email ?? "",
    role: normalizeRole(doc.role),
    status: normalizeAccountStatus(doc.status),
    image: doc.image ?? null,
    emailVerified: Boolean(doc.emailVerified),
    createdAt: toIso(doc.createdAt),
    updatedAt: toIso(doc.updatedAt),
  };
}

function mapProfile(doc: UserDocument): AdminProfile {
  return {
    id: idToString(doc._id),
    name: doc.name ?? "",
    email: doc.email ?? "",
    role: normalizeRole(doc.role),
    status: normalizeAccountStatus(doc.status),
    image: doc.image ?? null,
    createdAt: toIso(doc.createdAt),
    updatedAt: toIso(doc.updatedAt),
  };
}

/**
 * Loads the users referenced by the given ids and returns a lookup keyed by the
 * id string. Accepts ObjectId and string ids because legacy documents mix both.
 */
async function loadUsersById(
  ids: Iterable<unknown>,
): Promise<Map<string, AdminUser>> {
  const candidates: Array<ObjectId | string> = [];
  for (const id of ids) {
    for (const candidate of idCandidates(idToString(id))) {
      candidates.push(candidate);
    }
  }

  const map = new Map<string, AdminUser>();
  if (candidates.length === 0) return map;

  const docs = await userCollection
    .find({ _id: { $in: candidates } } as Filter<UserDocument>)
    .toArray();

  for (const doc of docs) {
    map.set(idToString(doc._id), mapUser(doc));
  }
  return map;
}

function lookup<T>(map: Map<string, T>, id: unknown): T | null {
  return map.get(idToString(id)) ?? null;
}

// ---------------------------------------------------------------------------
// Dashboard
// ---------------------------------------------------------------------------

export async function getDashboardSummary(): Promise<DashboardSummary> {
  const pendingFilter: Filter<IOrder> = {
    $or: [
      { orderStatus: { $regex: "^pending", $options: "i" } },
      { status: { $regex: "^pending", $options: "i" } },
      {
        $and: [
          { orderStatus: { $exists: false } },
          { status: { $exists: false } },
        ],
      },
    ],
  };
  const deliveredFilter: Filter<IOrder> = {
    $or: [
      { deliveryStatus: { $regex: "^delivered$", $options: "i" } },
      { orderStatus: { $regex: "^delivered$", $options: "i" } },
      { status: { $regex: "^delivered$", $options: "i" } },
    ],
  };

  const [
    customers,
    managers,
    stores,
    products,
    orders,
    pendingOrders,
    deliveredOrders,
    paidAggregate,
    orderStatusRows,
    paidPayments,
    recentOrderDocs,
  ] = await Promise.all([
    userCollection.countDocuments({
      role: { $regex: "^customer$", $options: "i" },
    } as Filter<UserDocument>),
    userCollection.countDocuments({
      role: { $regex: "^store_manager$", $options: "i" },
    } as Filter<UserDocument>),
    storeCollection.countDocuments(),
    productCollection.countDocuments(),
    orderCollection.countDocuments(),
    orderCollection.countDocuments(pendingFilter),
    orderCollection.countDocuments(deliveredFilter),
    paymentCollection
      .aggregate<{ _id: null; revenue: number; count: number }>([
        { $match: { status: "PAID" } },
        {
          $group: {
            _id: null,
            revenue: { $sum: "$amount" },
            count: { $sum: 1 },
          },
        },
      ])
      .toArray(),
    orderCollection
      .aggregate<{ _id: string; count: number }>([
        {
          $group: {
            _id: {
              $toLower: {
                $ifNull: ["$orderStatus", { $ifNull: ["$status", "pending"] }],
              },
            },
            count: { $sum: 1 },
          },
        },
        { $sort: { count: -1 } },
      ])
      .toArray(),
    paymentCollection
      .find(
        { status: "PAID" },
        { projection: { amount: 1, paidAt: 1, createdAt: 1 } },
      )
      .toArray(),
    orderCollection.find().sort({ _id: -1 }).limit(5).toArray(),
  ]);

  const revenue = roundCurrency(toNumber(paidAggregate[0]?.revenue));
  const paidTransactions = toNumber(paidAggregate[0]?.count);

  return {
    totals: {
      customers,
      managers,
      stores,
      products,
      orders,
      pendingOrders,
      deliveredOrders,
      revenue,
      paidTransactions,
    },
    ordersByStatus: orderStatusRows.map((row) => ({
      status: row._id || "pending",
      count: row.count,
    })),
    revenueByMonth: groupRevenueByMonth(paidPayments),
    recentOrders: await mapOrders(recentOrderDocs),
  };
}

function groupRevenueByMonth(
  payments: Payment[],
): DashboardSummary["revenueByMonth"] {
  const now = new Date();
  const buckets = new Map<
    string,
    DashboardSummary["revenueByMonth"][number]
  >();

  for (let offset = 5; offset >= 0; offset -= 1) {
    const date = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - offset, 1),
    );
    const month = `${date.getUTCFullYear()}-${String(
      date.getUTCMonth() + 1,
    ).padStart(2, "0")}`;
    buckets.set(month, {
      month,
      label: date.toLocaleString("en-US", {
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      }),
      revenue: 0,
      orders: 0,
    });
  }

  for (const payment of payments) {
    const timestamp = toTime(payment.paidAt ?? payment.createdAt);
    if (timestamp === 0) continue;
    const date = new Date(timestamp);
    const month = `${date.getUTCFullYear()}-${String(
      date.getUTCMonth() + 1,
    ).padStart(2, "0")}`;
    const bucket = buckets.get(month);
    if (!bucket) continue;
    bucket.revenue = roundCurrency(bucket.revenue + toNumber(payment.amount));
    bucket.orders += 1;
  }

  return Array.from(buckets.values());
}

// ---------------------------------------------------------------------------
// Users (customers / store managers)
// ---------------------------------------------------------------------------

export async function listUsers(
  query: QueryParams,
): Promise<PagedResult<AdminUser>> {
  const { page, pageSize, skip } = parsePagination(query);
  const { sort, by, order } = parseSort(
    query,
    USER_SORT_FIELDS,
    "createdAt",
    "desc",
  );

  const filter: Filter<UserDocument> = {};
  const and: Filter<UserDocument>[] = [];

  const role = readString(query, "role");
  if (role) {
    if (!USER_ROLES.includes(role as AdminRole)) {
      validationError(`role must be one of: ${USER_ROLES.join(", ")}.`);
    }
    and.push({ role: { $regex: `^${escapeRegex(role)}$`, $options: "i" } });
  }

  const status = readString(query, "status");
  if (status === "active") {
    and.push({
      $or: [
        { status: "active" },
        { status: { $exists: false } },
        { status: null },
      ],
    });
  } else if (status === "blocked") {
    and.push({ status: "blocked" });
  } else if (status) {
    validationError("status must be active or blocked.");
  }

  const search = readString(query, "q");
  if (search) {
    const pattern = searchPattern(search);
    and.push({ $or: [{ name: pattern }, { email: pattern }] });
  }

  if (and.length > 0) filter.$and = and;

  const [docs, totalItems] = await Promise.all([
    userCollection
      .find(filter)
      .sort(sort)
      .skip(skip)
      .limit(pageSize)
      .toArray(),
    userCollection.countDocuments(filter),
  ]);

  return {
    items: docs.map(mapUser),
    pagination: buildPaginationMeta(page, pageSize, totalItems),
  };
}

export async function updateUserStatus(
  targetUserId: string,
  status: unknown,
  actorUserId: string,
): Promise<AdminUser> {
  if (status !== "active" && status !== "blocked") {
    validationError("status must be active or blocked.");
  }
  if (!targetUserId) validationError("userId is required.");
  if (targetUserId === actorUserId) {
    throw new AdminError(
      400,
      "VALIDATION_ERROR",
      "You cannot change your own account status.",
    );
  }

  const target = await userCollection.findOne({
    _id: { $in: idCandidates(targetUserId) },
  } as Filter<UserDocument>);

  if (!target) {
    throw new AdminError(404, "NOT_FOUND", "User not found.");
  }

  if (normalizeRole(target.role) === "admin") {
    throw new AdminError(
      400,
      "VALIDATION_ERROR",
      "Admin accounts cannot be deactivated from this endpoint.",
    );
  }

  if (normalizeAccountStatus(target.status) !== status) {
    await userCollection.updateOne(
      { _id: target._id },
      { $set: { status, updatedAt: new Date() } },
    );

    if (status === "blocked") {
      // Revoke every existing session so a blocked account loses access
      // immediately, even before the middleware status check runs.
      await sessionCollection.deleteMany({
        userId: { $in: idCandidates(targetUserId) },
      } as Filter<SessionDocument>);
    }
  }

  const updated = await userCollection.findOne({ _id: target._id });
  return mapUser(updated ?? { ...target, status });
}

/** Switches an account between customer and store manager. */
export async function updateUserRole(
  targetUserId: string,
  role: unknown,
  actorUserId: string,
): Promise<AdminUser> {
  if (role !== "customer" && role !== "store_manager") {
    validationError("role must be customer or store_manager.");
  }
  if (targetUserId === actorUserId) validationError("You cannot change your own role.");

  const target = await userCollection.findOne({
    _id: { $in: idCandidates(targetUserId) },
  } as Filter<UserDocument>);
  if (!target) throw new AdminError(404, "NOT_FOUND", "User not found.");

  const currentRole = normalizeRole(target.role);
  if (currentRole === "admin") validationError("Admin roles cannot be changed here.");
  if (currentRole === role) return mapUser(target);

  if (currentRole === "store_manager") {
    const store = await storeCollection.findOne({
      ownerUserId: { $in: idCandidates(targetUserId) },
    } as Filter<IStore>);
    if (store) {
      throw new AdminError(
        409,
        "USER_OWNS_STORE",
        `This manager owns ${store.name}, so the account must stay a store manager.`,
      );
    }
  }

  const updatedAt = new Date();
  await userCollection.updateOne({ _id: target._id }, { $set: { role, updatedAt } });
  // Signing the user out makes every open page pick up the new role.
  await sessionCollection.deleteMany({
    userId: { $in: idCandidates(targetUserId) },
  } as Filter<SessionDocument>);
  return mapUser({ ...target, role, updatedAt });
}

// ---------------------------------------------------------------------------
// Profile
// ---------------------------------------------------------------------------

export async function getProfile(userId: string): Promise<AdminProfile> {
  const doc = await userCollection.findOne({
    _id: { $in: idCandidates(userId) },
  } as Filter<UserDocument>);

  if (!doc) {
    throw new AdminError(404, "NOT_FOUND", "User not found.");
  }

  return mapProfile(doc);
}

/**
 * Applies only the profile fields the admin is allowed to edit. Role, status,
 * email and credentials are rejected explicitly instead of being ignored.
 */
export async function updateProfile(
  userId: string,
  body: Record<string, unknown>,
  headers: Headers,
): Promise<AdminProfile> {
  const forbidden = ["role", "status", "email", "emailVerified", "password"];
  const attempted = forbidden.find((field) => field in body);
  if (attempted) {
    validationError(`${attempted} cannot be changed from this endpoint.`);
  }

  const update: { name?: string; image?: string | null } = {};

  if ("name" in body) {
    if (typeof body.name !== "string" || body.name.trim().length === 0) {
      validationError("name must be a non-empty string.");
    }
    if (body.name.trim().length > 100) {
      validationError("name must be at most 100 characters.");
    }
    update.name = body.name.trim();
  }

  if ("image" in body) {
    if (body.image !== null && typeof body.image !== "string") {
      validationError("image must be a string URL or null.");
    }
    if (typeof body.image === "string" && body.image.length > 2048) {
      validationError("image must be at most 2048 characters.");
    }
    update.image =
      typeof body.image === "string" ? body.image.trim() || null : null;
  }

  if (Object.keys(update).length === 0) {
    validationError("No supported profile fields were provided.");
  }

  await auth.api.updateUser({ body: update, headers });
  return getProfile(userId);
}

// ---------------------------------------------------------------------------
// Stores
// ---------------------------------------------------------------------------

function mapStore(store: IStore, ownerName: string | null): AdminStore {
  return {
    id: idToString(store._id),
    ownerUserId: idToString(store.ownerUserId),
    ownerName,
    name: store.name ?? "",
    slug: store.slug ?? null,
    email: store.email ?? null,
    phone: store.phone ?? null,
    status: typeof store.status === "string" ? store.status : "pending_approval",
    isActive: store.isActive ?? store.status === "approved",
    createdAt: toIso(store.createdAt),
  };
}

export async function listStores(
  query: QueryParams,
): Promise<PagedResult<AdminStore>> {
  const { page, pageSize, skip } = parsePagination(query);
  const { sort } = parseSort(query, STORE_SORT_FIELDS, "createdAt", "desc");

  const filter: Filter<IStore> = {};
  const and: Filter<IStore>[] = [];

  const status = readString(query, "status");
  if (status) and.push({ status });

  const search = readString(query, "q");
  if (search) {
    const pattern = searchPattern(search);
    and.push({
      $or: [
        { name: pattern },
        { slug: pattern },
        { email: pattern },
        { phone: pattern },
      ],
    });
  }

  if (and.length > 0) filter.$and = and;

  const [stores, totalItems] = await Promise.all([
    storeCollection
      .find(filter)
      .sort(sort)
      .skip(skip)
      .limit(pageSize)
      .toArray(),
    storeCollection.countDocuments(filter),
  ]);

  const owners = await loadUsersById(stores.map((store) => store.ownerUserId));

  return {
    items: stores.map((store) =>
      mapStore(store, lookup(owners, store.ownerUserId)?.name ?? null),
    ),
    pagination: buildPaginationMeta(page, pageSize, totalItems),
  };
}

export async function updateStoreStatus(
  storeId: string,
  status: unknown,
  actorUserId: string,
): Promise<AdminStore> {
  if (
    typeof status !== "string" ||
    !STORE_STATUSES.includes(status as (typeof STORE_STATUSES)[number])
  ) {
    validationError(`status must be one of: ${STORE_STATUSES.join(", ")}.`);
  }

  const store = await storeCollection.findOne({
    _id: { $in: idCandidates(storeId) },
  } as Filter<IStore>);

  if (!store) {
    throw new AdminError(404, "NOT_FOUND", "Store not found.");
  }

  await storeCollection.updateOne(
    { _id: store._id },
    {
      $set: {
        status,
        isActive: status === "approved",
        updatedAt: new Date(),
        "approval.reviewedBy": actorUserId,
        "approval.reviewedAt": new Date(),
      },
    },
  );

  const updated = await storeCollection.findOne({ _id: store._id });
  const owner = await loadUsersById([store.ownerUserId]);

  return mapStore(
    updated ?? { ...store, status },
    lookup(owner, store.ownerUserId)?.name ?? null,
  );
}

// ---------------------------------------------------------------------------
// Products
// ---------------------------------------------------------------------------

async function mapProducts(products: IProduct[]): Promise<AdminProduct[]> {
  const references = (key: "storeId" | "categoryId") => ({
    _id: { $in: products.flatMap((product) => idCandidates(idToString(product[key]))) },
  });
  const [stores, categories] = await Promise.all([
    storeCollection.find(references("storeId") as Filter<IStore>).toArray(),
    categoryCollection.find(references("categoryId") as Filter<ICategory>).toArray(),
  ]);
  const names = new Map([...stores, ...categories].map((doc) => [idToString(doc._id), doc.name]));

  return products.map((product) => ({
    storeName: names.get(idToString(product.storeId)) ?? null,
    categoryName: names.get(idToString(product.categoryId)) ?? null,
    id: idToString(product._id),
    name: product.name ?? "",
    description: product.description ?? "",
    storeId: idToString(product.storeId),
    categoryId: idToString(product.categoryId),
    price: toNumber(product.price),
    stockQuantity: toNumber(product.stockQuantity),
    unit: product.unit ?? "",
    imageUrl: product.imageUrl ?? null,
    isActive: product.isActive !== false,
    createdAt: toIso(product.createdAt),
  }));
}

export async function listProducts(
  query: QueryParams,
): Promise<PagedResult<AdminProduct>> {
  const { page, pageSize, skip } = parsePagination(query);
  const { sort } = parseSort(
    query,
    PRODUCT_SORT_FIELDS,
    "createdAt",
    "desc",
  );

  const filter: Filter<IProduct> = {};
  const and: Filter<IProduct>[] = [];

  const storeId = readString(query, "storeId");
  if (storeId) and.push({ storeId: { $in: idCandidates(storeId) } });

  const status = readString(query, "status");
  if (status === "active") and.push({ isActive: { $ne: false } });
  else if (status === "inactive") and.push({ isActive: false });
  else if (status) validationError("status must be active or inactive.");

  const search = readString(query, "q");
  if (search) {
    const pattern = searchPattern(search);
    and.push({ $or: [{ name: pattern }, { description: pattern }] });
  }

  if (and.length > 0) filter.$and = and;

  const [products, totalItems] = await Promise.all([
    productCollection
      .find(filter)
      .sort(sort)
      .skip(skip)
      .limit(pageSize)
      .toArray(),
    productCollection.countDocuments(filter),
  ]);

  return {
    items: await mapProducts(products),
    pagination: buildPaginationMeta(page, pageSize, totalItems),
  };
}

export async function updateProductStatus(
  productId: string,
  isActive: unknown,
): Promise<AdminProduct> {
  if (typeof isActive !== "boolean") {
    validationError("isActive must be a boolean.");
  }

  // Products added by store managers have ObjectId ids; seeded ones have text.
  const product = await productCollection.findOne({
    _id: { $in: idCandidates(productId) },
  });

  if (!product) {
    throw new AdminError(404, "NOT_FOUND", "Product not found.");
  }

  await productCollection.updateOne(
    { _id: product._id },
    { $set: { isActive, updatedAt: new Date() } },
  );

  const [updated] = await mapProducts([{ ...product, isActive }]);
  return updated!;
}

// ---------------------------------------------------------------------------
// Orders
// ---------------------------------------------------------------------------

function orderFinalTotal(order: IOrder): number {
  return roundCurrency(
    toNumber(
      order.pricing?.finalTotal ?? order.pricing?.finalPayableAmount ?? 0,
    ),
  );
}

function orderItemCount(order: IOrder): number {
  return (order.items ?? []).reduce(
    (total, item) => total + Math.max(1, toNumber(item.quantity) || 1),
    0,
  );
}

async function mapOrders(orders: IOrder[]): Promise<AdminOrder[]> {
  const users = await loadUsersById(
    orders.map((order) => order.customerUserId),
  );

  const storeIds = orders.map((order) => order.storeId);
  const storeCandidates: Array<ObjectId | string> = [];
  for (const storeId of storeIds) {
    storeCandidates.push(...idCandidates(idToString(storeId)));
  }
  const storeNames = new Map<string, string>();
  if (storeCandidates.length > 0) {
    const stores = await storeCollection
      .find({ _id: { $in: storeCandidates } } as Filter<IStore>)
      .toArray();
    for (const store of stores) {
      storeNames.set(idToString(store._id), store.name ?? "");
    }
  }

  return orders.map((order) => {
    const customer = lookup(users, order.customerUserId);
    return {
      id: idToString(order._id),
      orderNumber: order.orderNumber ?? idToString(order._id),
      customerId: idToString(order.customerUserId),
      customerName: customer?.name ?? null,
      customerEmail: customer?.email ?? null,
      storeId: idToString(order.storeId),
      storeName: storeNames.get(idToString(order.storeId)) ?? null,
      status: currentStatus(order),
      paymentStatus: order.paymentStatus ?? "pending",
      paymentMethod: order.paymentMethod ?? "",
      finalTotal: orderFinalTotal(order),
      currency: order.pricing?.currency ?? "BDT",
      itemCount: orderItemCount(order),
      placedAt: toIso(order.placedAt),
      createdAt: toIso(order.createdAt),
    };
  });
}

function orderDateFilter(
  query: QueryParams,
): Filter<IOrder> | null {
  const from = readString(query, "from");
  const to = readString(query, "to");
  if (!from && !to) return null;

  const clauses: Filter<IOrder>[] = [];

  if (from) {
    const date = new Date(from);
    if (Number.isNaN(date.getTime())) validationError("from must be a date.");
    clauses.push({
      $or: [
        { createdAt: { $gte: date } },
        { createdAt: { $gte: date.toISOString() } },
      ],
    });
  }

  if (to) {
    const date = new Date(to);
    if (Number.isNaN(date.getTime())) validationError("to must be a date.");
    clauses.push({
      $or: [
        { createdAt: { $lte: date } },
        { createdAt: { $lte: date.toISOString() } },
      ],
    });
  }

  return { $and: clauses };
}

export async function listOrders(
  query: QueryParams,
): Promise<PagedResult<AdminOrder>> {
  const { page, pageSize, skip } = parsePagination(query);
  const { sort } = parseSort(
    query,
    ORDER_SORT_FIELDS,
    "createdAt",
    "desc",
  );

  const filter: Filter<IOrder> = {};
  const and: Filter<IOrder>[] = [];

  const storeId = readString(query, "storeId");
  if (storeId) {
    and.push({ storeId: { $in: idCandidates(storeId) } } as Filter<IOrder>);
  }

  const status = readString(query, "status");
  if (status) {
    const pattern = new RegExp(`^${escapeRegex(status)}$`, "i");
    and.push({ $or: [{ orderStatus: pattern }, { status: pattern }] });
  }

  const paymentStatus = readString(query, "paymentStatus");
  if (paymentStatus) {
    and.push({
      paymentStatus: new RegExp(`^${escapeRegex(paymentStatus)}$`, "i"),
    });
  }

  const search = readString(query, "q");
  if (search) {
    const pattern = searchPattern(search);
    and.push({
      $or: [
        { orderNumber: pattern },
        { _id: { $in: idCandidates(search) } } as Filter<IOrder>,
      ],
    });
  }

  const dateFilter = orderDateFilter(query);
  if (dateFilter) and.push(dateFilter);

  if (and.length > 0) filter.$and = and;

  const [orders, totalItems] = await Promise.all([
    orderCollection
      .find(filter)
      .sort(sort)
      .skip(skip)
      .limit(pageSize)
      .toArray(),
    orderCollection.countDocuments(filter),
  ]);

  return {
    items: await mapOrders(orders),
    pagination: buildPaginationMeta(page, pageSize, totalItems),
  };
}

export async function getOrderById(
  orderId: string,
): Promise<AdminOrderDetail> {
  const order = await orderCollection.findOne({
    $or: [
      { _id: { $in: idCandidates(orderId) } },
      { orderNumber: orderId },
    ],
  } as Filter<IOrder>);

  if (!order) {
    throw new AdminError(404, "NOT_FOUND", "Order not found.");
  }

  const [summary] = await mapOrders([order]);

  return {
    ...summary,
    items: (order.items ?? []).map((item) => {
      const unitPrice = toNumber(item.unitPrice ?? item.price);
      const quantity = Math.max(1, toNumber(item.quantity) || 1);
      return {
        productId: idToString(item.productId),
        name: item.name ?? "",
        unitPrice,
        quantity,
        lineTotal: roundCurrency(
          toNumber(item.lineTotal) || unitPrice * quantity,
        ),
      };
    }),
    pricing: {
      subtotal: roundCurrency(toNumber(order.pricing?.subtotal)),
      discountTotal: roundCurrency(toNumber(order.pricing?.discountTotal)),
      deliveryCharge: roundCurrency(
        toNumber(order.pricing?.deliveryCharge),
      ),
      finalTotal: orderFinalTotal(order),
      currency: order.pricing?.currency ?? "BDT",
    },
    deliveryAddress:
      order.deliveryAddress && typeof order.deliveryAddress === "object"
        ? (order.deliveryAddress as Record<string, unknown>)
        : null,
    statusHistory: (order.statusHistory ?? []).map((event) => ({
      status: event.status,
      at: toIso(event.at ?? event.changedAt),
      role: event.role ?? null,
      note: event.note ?? null,
    })),
  };
}

// ---------------------------------------------------------------------------
// Transactions
// ---------------------------------------------------------------------------

export async function listTransactions(
  query: QueryParams,
): Promise<PagedResult<AdminTransaction>> {
  const { page, pageSize, skip } = parsePagination(query);
  const { sort } = parseSort(
    query,
    TRANSACTION_SORT_FIELDS,
    "createdAt",
    "desc",
  );

  const filter: Filter<Payment> = {};
  const and: Filter<Payment>[] = [];

  const status = readString(query, "status") ?? readString(query, "paymentStatus");
  if (status) {
    and.push({ status: status.toUpperCase() as Payment["status"] });
  }

  const search = readString(query, "q");
  if (search) {
    const pattern = searchPattern(search);
    and.push({
      $or: [
        { transactionId: pattern },
        { gatewayTransactionId: pattern },
      ],
    });
  }

  if (and.length > 0) filter.$and = and;

  const [payments, totalItems] = await Promise.all([
    paymentCollection
      .find(filter)
      .sort(sort)
      .skip(skip)
      .limit(pageSize)
      .toArray(),
    paymentCollection.countDocuments(filter),
  ]);

  const users = await loadUsersById(
    payments.map((payment) => payment.customerId),
  );

  const orderCandidates: Array<ObjectId | string> = [];
  for (const payment of payments) {
    orderCandidates.push(...idCandidates(idToString(payment.orderId)));
  }
  const orderNumbers = new Map<string, string>();
  if (orderCandidates.length > 0) {
    const orders = await orderCollection
      .find({ _id: { $in: orderCandidates } } as Filter<IOrder>)
      .toArray();
    for (const order of orders) {
      orderNumbers.set(idToString(order._id), order.orderNumber ?? "");
    }
  }

  return {
    items: payments.map((payment) => {
      const customer = lookup(users, payment.customerId);
      return {
        id: idToString(payment._id),
        transactionId: payment.transactionId ?? "",
        orderId: idToString(payment.orderId),
        orderNumber: orderNumbers.get(idToString(payment.orderId)) ?? null,
        customerId: idToString(payment.customerId),
        customerName: customer?.name ?? null,
        customerEmail: customer?.email ?? null,
        amount: roundCurrency(toNumber(payment.amount)),
        currency: payment.currency ?? "BDT",
        status: typeof payment.status === "string" ? payment.status : "PENDING",
        gateway: payment.gateway ?? "sslcommerz",
        createdAt: toIso(payment.createdAt),
        paidAt: toIso(payment.paidAt),
      };
    }),
    pagination: buildPaginationMeta(page, pageSize, totalItems),
  };
}
