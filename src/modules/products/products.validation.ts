import {
  parsePagination,
  parseSort,
  readQueryString,
  type QueryParams,
  type ValidationResult,
} from "../store-manager/store-manager.validation.ts";

export const PRODUCT_SORT_FIELDS = ["createdAt", "price", "name", "rating", "relevance"] as const;

export interface ProductQuery {
  search?: string;
  category?: string;
  storeId?: string;
  minPrice?: number;
  maxPrice?: number;
  inStock: boolean;
  onSale: boolean;
  sortBy: string;
  sortOrder: "asc" | "desc";
  page: number;
  pageSize: number;
  skip: number;
}

export function parseProductQuery(query: QueryParams): ValidationResult<ProductQuery> {
  const pagination = parsePagination(query);
  if (!pagination.ok) return pagination;
  const search = readQueryString(query, "q")?.slice(0, 100);
  const sort = parseSort(query, PRODUCT_SORT_FIELDS, search ? "relevance" : "createdAt", "desc");
  if (!sort.ok) return sort;

  const prices: { minPrice?: number; maxPrice?: number } = {};
  for (const key of ["minPrice", "maxPrice"] as const) {
    const raw = readQueryString(query, key);
    if (raw === undefined) continue;
    const value = Number(raw);
    if (!Number.isFinite(value) || value < 0) {
      return { ok: false, message: `${key} must be a non-negative number.` };
    }
    prices[key] = value;
  }
  if ((prices.minPrice ?? 0) > (prices.maxPrice ?? Infinity)) {
    return { ok: false, message: "minPrice must not be greater than maxPrice." };
  }

  return {
    ok: true,
    value: {
      ...prices,
      ...pagination.value,
      search,
      category: readQueryString(query, "category") ?? readQueryString(query, "categoryId"),
      storeId: readQueryString(query, "storeId"),
      inStock: readQueryString(query, "inStock") === "true",
      onSale: readQueryString(query, "onSale") === "true",
      sortBy: sort.value.by,
      sortOrder: sort.value.order,
    },
  };
}
