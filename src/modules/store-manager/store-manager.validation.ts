export type QueryParams = Record<string, unknown>;

export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;

export type ValidationResult<T> =
  | { ok: true; value: T }
  | { ok: false; message: string };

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
): ValidationResult<number> {
  if (raw === undefined) return { ok: true, value: fallback };
  if (!/^-?\d+$/.test(raw)) {
    return { ok: false, message: `${label} must be an integer.` };
  }
  return { ok: true, value: Number.parseInt(raw, 10) };
}

export function parsePagination(
  query: QueryParams,
): ValidationResult<{ page: number; pageSize: number; skip: number }> {
  const page = parseInteger(readString(query, "page"), 1, "page");
  if (!page.ok) return page;
  const pageSize = parseInteger(
    readString(query, "pageSize"),
    DEFAULT_PAGE_SIZE,
    "pageSize",
  );
  if (!pageSize.ok) return pageSize;
  if (page.value < 1) return { ok: false, message: "page must be at least 1." };
  if (pageSize.value < 1 || pageSize.value > MAX_PAGE_SIZE) {
    return {
      ok: false,
      message: `pageSize must be between 1 and ${MAX_PAGE_SIZE}.`,
    };
  }
  return {
    ok: true,
    value: {
      page: page.value,
      pageSize: pageSize.value,
      skip: (page.value - 1) * pageSize.value,
    },
  };
}

export function parseSort(
  query: QueryParams,
  allowedFields: readonly string[],
  fallbackBy: string,
  fallbackOrder: "asc" | "desc",
): ValidationResult<{ by: string; order: "asc" | "desc" }> {
  const by = readString(query, "sortBy") ?? fallbackBy;
  if (!allowedFields.includes(by)) {
    return {
      ok: false,
      message: `sortBy must be one of: ${allowedFields.join(", ")}.`,
    };
  }
  const order = (readString(query, "sortOrder") ?? fallbackOrder).toLowerCase();
  if (order !== "asc" && order !== "desc") {
    return { ok: false, message: "sortOrder must be asc or desc." };
  }
  return { ok: true, value: { by, order } };
}

export function readQueryString(
  query: QueryParams,
  key: string,
): string | undefined {
  return readString(query, key);
}

export interface ProductInput {
  name: string;
  description: string;
  categoryId: string;
  price: number;
  discountedPrice: number | null;
  stockQuantity: number;
  unit: string;
  imageUrl: string | null;
  isActive: boolean;
}

function asTrimmedString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  return value.trim();
}

function asOptionalTrimmedString(value: unknown): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

function asFiniteNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

function asBoolean(value: unknown): boolean | null {
  if (typeof value === "boolean") return value;
  return null;
}

export function validateProductInput(
  body: Record<string, unknown>,
  mode: "create" | "update",
): ValidationResult<Partial<ProductInput>> {
  const out: Partial<ProductInput> = {};

  if (mode === "create" || "name" in body) {
    const name = asTrimmedString(body.name);
    if (!name) return { ok: false, message: "name is required." };
    if (name.length > 120) {
      return { ok: false, message: "name must be at most 120 characters." };
    }
    out.name = name;
  }

  if (mode === "create" || "description" in body) {
    const description = asOptionalTrimmedString(body.description);
    if (description === undefined && mode === "create") {
      out.description = "";
    } else if (description === undefined && "description" in body) {
      return { ok: false, message: "description must be a string." };
    } else {
      const value = description ?? "";
      if (value.length > 1000) {
        return {
          ok: false,
          message: "description must be at most 1000 characters.",
        };
      }
      out.description = value;
    }
  }

  if (mode === "create" || "categoryId" in body) {
    const categoryId = asTrimmedString(body.categoryId);
    if (!categoryId) return { ok: false, message: "categoryId is required." };
    out.categoryId = categoryId;
  }

  if (mode === "create" || "price" in body) {
    const price = asFiniteNumber(body.price);
    if (price === null || price < 0) {
      return { ok: false, message: "price must be a non-negative number." };
    }
    out.price = Math.round(price * 100) / 100;
  }

  if ("discountedPrice" in body) {
    if (body.discountedPrice === null || body.discountedPrice === "") {
      out.discountedPrice = null;
    } else {
      const discountedPrice = asFiniteNumber(body.discountedPrice);
      if (discountedPrice === null || discountedPrice < 0) {
        return {
          ok: false,
          message: "discountedPrice must be a non-negative number or null.",
        };
      }
      out.discountedPrice = Math.round(discountedPrice * 100) / 100;
    }
  } else if (mode === "create") {
    out.discountedPrice = null;
  }

  if (mode === "create" || "stockQuantity" in body) {
    const stock = asFiniteNumber(body.stockQuantity);
    if (stock === null || !Number.isInteger(stock) || stock < 0) {
      return {
        ok: false,
        message: "stockQuantity must be a non-negative integer.",
      };
    }
    out.stockQuantity = stock;
  }

  if (mode === "create" || "unit" in body) {
    const unit = asTrimmedString(body.unit);
    if (!unit) return { ok: false, message: "unit is required." };
    if (unit.length > 30) {
      return { ok: false, message: "unit must be at most 30 characters." };
    }
    out.unit = unit;
  }

  if (mode === "create" || "imageUrl" in body) {
    const imageUrl = asOptionalTrimmedString(body.imageUrl);
    if (imageUrl === undefined && "imageUrl" in body) {
      return { ok: false, message: "imageUrl must be a string or null." };
    }
    if (imageUrl && imageUrl.length > 2048) {
      return { ok: false, message: "imageUrl is too long." };
    }
    if (mode === "create" || "imageUrl" in body) {
      out.imageUrl = imageUrl ?? null;
    }
  }

  if ("isActive" in body) {
    const isActive = asBoolean(body.isActive);
    if (isActive === null) {
      return { ok: false, message: "isActive must be a boolean." };
    }
    out.isActive = isActive;
  } else if (mode === "create") {
    out.isActive = true;
  }

  const effectivePrice = out.price;
  const effectiveDiscount =
    out.discountedPrice === undefined ? undefined : out.discountedPrice;
  if (
    effectivePrice !== undefined &&
    effectiveDiscount !== undefined &&
    effectiveDiscount !== null &&
    effectiveDiscount >= effectivePrice
  ) {
    return {
      ok: false,
      message: "discountedPrice must be lower than price.",
    };
  }

  if (Object.keys(out).length === 0) {
    return { ok: false, message: "No supported product fields were provided." };
  }

  return { ok: true, value: out };
}

/**
 * Canonical order status mapping for the store-manager UI.
 * Requested UI labels are mapped to stored status values without claiming the
 * order-status enum is fully resolved (UQ-002 / B-002 remains pending).
 */
export type ManagerOrderAction =
  | "pending"
  | "confirm"
  | "cancel"
  | "processing"
  | "ready_for_delivery"
  | "out_for_delivery"
  | "delivered"
  | "completed";

const ORDER_ACTIONS: Record<
  ManagerOrderAction,
  { orderStatus: string; deliveryStatus?: string }
> = {
  pending: { orderStatus: "pending" },
  confirm: { orderStatus: "confirmed" },
  cancel: { orderStatus: "cancelled" },
  processing: { orderStatus: "packing", deliveryStatus: "packing" },
  ready_for_delivery: { orderStatus: "packing", deliveryStatus: "packing" },
  out_for_delivery: {
    orderStatus: "delivery_ongoing",
    deliveryStatus: "delivery_ongoing",
  },
  delivered: { orderStatus: "delivered", deliveryStatus: "delivered" },
  completed: { orderStatus: "delivered", deliveryStatus: "delivered" },
};

export function normalizeOrderAction(
  value: unknown,
): ValidationResult<{ action: ManagerOrderAction; orderStatus: string; deliveryStatus?: string }> {
  if (typeof value !== "string" || value.trim().length === 0) {
    return { ok: false, message: "status is required." };
  }
  const normalized = value
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");

  const aliases: Record<string, ManagerOrderAction> = {
    pending: "pending",
    confirm: "confirm",
    confirmed: "confirm",
    cancel: "cancel",
    cancelled: "cancel",
    canceled: "cancel",
    processing: "processing",
    ready_for_delivery: "ready_for_delivery",
    out_for_delivery: "out_for_delivery",
    delivered: "delivered",
    completed: "completed",
    packing: "processing",
    delivery_ongoing: "out_for_delivery",
  };

  const action = aliases[normalized];
  if (!action) {
    return {
      ok: false,
      message:
        "status must be one of: pending, confirm, cancel, Ready for Delivery, Out for Delivery, delivered.",
    };
  }

  return { ok: true, value: { action, ...ORDER_ACTIONS[action] } };
}

export function validateProfileInput(
  body: Record<string, unknown>,
): ValidationResult<{ name?: string; image?: string | null }> {
  const forbidden = ["role", "status", "email", "emailVerified", "password"];
  const attempted = forbidden.find((field) => field in body);
  if (attempted) {
    return {
      ok: false,
      message: `${attempted} cannot be changed from this endpoint.`,
    };
  }

  const update: { name?: string; image?: string | null } = {};
  if ("name" in body) {
    if (typeof body.name !== "string" || body.name.trim().length === 0) {
      return { ok: false, message: "name must be a non-empty string." };
    }
    if (body.name.trim().length > 100) {
      return { ok: false, message: "name must be at most 100 characters." };
    }
    update.name = body.name.trim();
  }
  if ("image" in body) {
    if (body.image !== null && typeof body.image !== "string") {
      return { ok: false, message: "image must be a string URL or null." };
    }
    if (typeof body.image === "string" && body.image.length > 2048) {
      return { ok: false, message: "image must be at most 2048 characters." };
    }
    update.image =
      typeof body.image === "string" ? body.image.trim() || null : null;
  }

  if (Object.keys(update).length === 0) {
    return { ok: false, message: "No supported profile fields were provided." };
  }
  return { ok: true, value: update };
}
