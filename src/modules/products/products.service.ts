import { ObjectId, type Document } from "mongodb";

import { PRODUCT_PLACEHOLDER_IMAGE, resolveImage, slugify } from "../../lib/catalog-media.ts";
import { categoryCollection } from "../categories/categories.interface.ts";
import { storeCollection } from "../stores/stores.interface.ts";
import {
  productCollection,
  type CatalogProduct,
  type IProduct,
} from "./products.interface.ts";
import { searchProducts } from "./products.search.ts";
import type { ProductQuery } from "./products.validation.ts";

interface Category {
  id: string;
  name: string;
  slug: string;
}

interface CatalogContext {
  /** Approved, active stores by id. Only their products are public (BR-003). */
  stores: Map<string, string>;
  categories: Map<string, Category>;
}

/** Existing documents store references as either strings or ObjectIds. */
function idCandidates(ids: Iterable<string>): Array<ObjectId | string> {
  return [...ids].flatMap((id) =>
    ObjectId.isValid(id) ? [id, new ObjectId(id)] : [id],
  );
}

/**
 * True when every word of the category slug appears in the requested slug, so
 * "fruits-vegetables" covers both "fruits" and "vegetables".
 */
export function categoryMatches(categorySlug: string, requested: string): boolean {
  const words = requested.toLowerCase().split("-");
  return categorySlug !== "" && categorySlug.split("-").every((word) => words.includes(word));
}

async function loadContext(): Promise<CatalogContext> {
  const [stores, categories] = await Promise.all([
    storeCollection.find({ status: "approved", isActive: { $ne: false } }).toArray(),
    categoryCollection.find({}).toArray(),
  ]);
  return {
    stores: new Map(stores.map((store) => [String(store._id), store.name ?? ""])),
    categories: new Map(
      categories.map((category) => {
        const id = String(category._id);
        const name = category.name ?? "";
        return [id, { id, name, slug: category.slug || slugify(name) }];
      }),
    ),
  };
}

/** Selects visible products and adds the price the customer actually pays. */
function visibleProductStages(context: CatalogContext): Document[] {
  return [
    {
      $match: {
        storeId: { $in: idCandidates(context.stores.keys()) },
        isActive: { $ne: false },
      },
    },
    {
      $addFields: {
        salePrice: {
          $cond: [
            {
              $and: [
                { $gt: ["$discountedPrice", 0] },
                { $lt: ["$discountedPrice", "$price"] },
              ],
            },
            "$discountedPrice",
            "$price",
          ],
        },
        // Seed data holds ISO strings while the API writes dates.
        listedAt: {
          $convert: { input: "$createdAt", to: "date", onError: null, onNull: null },
        },
      },
    },
  ];
}

const NEWEST_FIRST = { $sort: { listedAt: -1, _id: 1 } };

function toCatalogProduct(
  doc: IProduct & { salePrice: number },
  context: CatalogContext,
): CatalogProduct {
  const storeId = String(doc.storeId);
  const category = context.categories.get(String(doc.categoryId));
  const slug = doc.slug || slugify(doc.name);
  const stockQuantity = Math.max(0, Math.trunc(Number(doc.stockQuantity) || 0));
  const onSale = doc.salePrice < doc.price;

  return {
    id: String(doc._id),
    slug,
    name: doc.name,
    description: doc.description ?? "",
    categoryId: String(doc.categoryId ?? ""),
    categoryName: category?.name ?? "Grocery",
    categorySlug: category?.slug ?? "",
    storeId,
    storeName: context.stores.get(storeId) ?? "",
    price: doc.salePrice,
    ...(onSale
      ? {
          originalPrice: doc.price,
          discountPercent: Math.max(1, Math.round((1 - doc.salePrice / doc.price) * 100)),
        }
      : {}),
    unit: doc.unit ?? "",
    imageUrl: resolveImage(doc.imageUrl ?? doc.imageUrls?.[0], slug, [PRODUCT_PLACEHOLDER_IMAGE]),
    rating: doc.rating ?? 0,
    reviewCount: doc.reviewCount ?? 0,
    stockQuantity,
    inStock: stockQuantity > 0,
    ...(doc.tag ? { tag: doc.tag } : {}),
  };
}

/** All products a shopper may see, newest first. */
export async function loadVisibleProducts(): Promise<CatalogProduct[]> {
  const context = await loadContext();
  const docs = await productCollection
    .aggregate<IProduct & { salePrice: number }>([
      ...visibleProductStages(context),
      NEWEST_FIRST,
    ])
    .toArray();
  return docs.map((doc) => toCatalogProduct(doc, context));
}

/** Looks up specific products; ones a shopper may not see are left out. */
export async function findVisibleProducts(ids: string[]): Promise<CatalogProduct[]> {
  if (ids.length === 0) return [];
  const context = await loadContext();
  const docs = await productCollection
    .aggregate<IProduct & { salePrice: number }>([
      { $match: { _id: { $in: idCandidates(ids) } } },
      ...visibleProductStages(context),
    ])
    .toArray();
  return docs.map((doc) => toCatalogProduct(doc, context));
}

export async function listProducts(
  query: ProductQuery,
): Promise<{ items: CatalogProduct[]; totalItems: number; exactMatch: boolean }> {
  const context = await loadContext();
  const categories = [...context.categories.values()];
  const and: Document[] = [];

  if (query.storeId) and.push({ storeId: { $in: idCandidates([query.storeId]) } });
  if (query.category) {
    const requested = query.category;
    const ids = categories
      .filter((c) => c.id === requested || categoryMatches(c.slug, requested))
      .map((c) => c.id);
    and.push({ categoryId: { $in: idCandidates(ids) } });
  }
  if (query.minPrice !== undefined) and.push({ salePrice: { $gte: query.minPrice } });
  if (query.maxPrice !== undefined) and.push({ salePrice: { $lte: query.maxPrice } });
  if (query.inStock) and.push({ stockQuantity: { $gt: 0 } });
  if (query.onSale) and.push({ $expr: { $lt: ["$salePrice", "$price"] } });

  const byRelevance = query.sortBy === "relevance";
  const sortField = { price: "salePrice", name: "name", rating: "rating" }[query.sortBy] ?? "listedAt";
  const sort = { $sort: { [sortField]: query.sortOrder === "asc" && !byRelevance ? 1 : -1, _id: 1 } };
  const matching = [
    ...visibleProductStages(context),
    ...(and.length > 0 ? [{ $match: { $and: and } }] : []),
  ];
  // Sort names alphabetically regardless of letter case.
  const options = { collation: { locale: "en", strength: 2 } };

  if (query.search) {
    // Spelling mistakes can't be matched by the database, so rank them here.
    const docs = await productCollection
      .aggregate<IProduct & { salePrice: number }>([...matching, sort], options)
      .toArray();
    const products = docs.map((doc) => toCatalogProduct(doc, context));
    const found = searchProducts(products, query.search);
    const wanted = new Set(found.items);
    const items = byRelevance ? found.items : products.filter((product) => wanted.has(product));
    return {
      items: items.slice(query.skip, query.skip + query.pageSize),
      totalItems: items.length,
      exactMatch: found.exact,
    };
  }

  const [result] = await productCollection
    .aggregate<{
      items: Array<IProduct & { salePrice: number }>;
      total: Array<{ count: number }>;
    }>(
      [
        ...matching,
        {
          $facet: {
            items: [
              sort,
              { $skip: query.skip },
              { $limit: query.pageSize },
            ],
            total: [{ $count: "count" }],
          },
        },
      ],
      options,
    )
    .toArray();

  return {
    items: (result?.items ?? []).map((doc) => toCatalogProduct(doc, context)),
    totalItems: result?.total[0]?.count ?? 0,
    exactMatch: true,
  };
}
