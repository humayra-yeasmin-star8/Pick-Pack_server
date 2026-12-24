import { ObjectId, type Filter } from "mongodb";

import { HttpError } from "../../lib/http.ts";
import { idCandidates } from "../../lib/ids.ts";
import { slugify } from "../../lib/catalog-media.ts";
import { productCollection } from "../products/products.interface.ts";
import { categoryCollection, type ICategory } from "./categories.interface.ts";

function readName(value: unknown): string {
  const name = typeof value === "string" ? value.trim() : "";
  if (name.length < 2 || name.length > 60) {
    throw new HttpError(400, "VALIDATION_ERROR", "Category name must be between 2 and 60 characters.");
  }
  if (!slugify(name)) {
    throw new HttpError(400, "VALIDATION_ERROR", "Category name must contain letters or numbers.");
  }
  return name;
}

function readDescription(value: unknown): string {
  if (typeof value !== "string" || value.trim().length > 300) {
    throw new HttpError(400, "VALIDATION_ERROR", "Description must be at most 300 characters.");
  }
  return value.trim();
}

function toAdminCategory(category: ICategory, productCount: number) {
  return {
    id: String(category._id),
    name: category.name ?? "",
    slug: category.slug || slugify(category.name ?? ""),
    description: category.description ?? "",
    isActive: category.isActive !== false,
    productCount,
  };
}

async function countProducts(id: string): Promise<number> {
  return productCollection.countDocuments({ categoryId: { $in: idCandidates(id) } });
}

async function findCategory(id: string): Promise<ICategory> {
  const category = await categoryCollection.findOne({ _id: { $in: idCandidates(id) } } as Filter<ICategory>);
  if (!category) throw new HttpError(404, "NOT_FOUND", "Category not found.");
  return category;
}

/** Slugs are compared so "Dairy & Eggs" and "dairy eggs" count as the same name. */
async function assertUnique(name: string, exceptId?: string): Promise<void> {
  const slug = slugify(name);
  const clash = (await categoryCollection.find({}).toArray()).some(
    (category) =>
      String(category._id) !== exceptId &&
      (category.slug === slug || slugify(category.name ?? "") === slug),
  );
  if (clash) throw new HttpError(409, "CATEGORY_EXISTS", "A category with this name already exists.");
}

export async function listActiveCategories() {
  const categories = await categoryCollection
    .find({ isActive: { $ne: false } })
    .sort({ name: 1 })
    .toArray();
  return categories.map((category) => ({
    id: String(category._id),
    name: category.name ?? "",
    slug: category.slug ?? "",
  }));
}

export async function listAllCategories() {
  const [categories, counts] = await Promise.all([
    categoryCollection.find({}).sort({ name: 1 }).toArray(),
    productCollection
      .aggregate<{ _id: string; count: number }>([
        { $group: { _id: { $toString: "$categoryId" }, count: { $sum: 1 } } },
      ])
      .toArray(),
  ]);
  const countById = new Map(counts.map((row) => [row._id, row.count]));
  return categories.map((category) => toAdminCategory(category, countById.get(String(category._id)) ?? 0));
}

export async function createCategory(body: Record<string, unknown>, adminId: string) {
  const name = readName(body.name);
  const description = readDescription(body.description ?? "");
  await assertUnique(name);
  const now = new Date();
  const category: ICategory = {
    // Text ids, like the existing categories.
    _id: new ObjectId().toHexString(),
    name,
    slug: slugify(name),
    description,
    isActive: true,
    createdBy: adminId,
    createdAt: now,
    updatedAt: now,
  };
  await categoryCollection.insertOne(category);
  return toAdminCategory(category, 0);
}

/** The slug never changes, so links to the category keep working. */
export async function updateCategory(id: string, body: Record<string, unknown>) {
  const category = await findCategory(id);
  const changes: Partial<ICategory> = {};
  if (body.name !== undefined) {
    changes.name = readName(body.name);
    await assertUnique(changes.name, String(category._id));
  }
  if (body.description !== undefined) changes.description = readDescription(body.description);
  if (body.isActive !== undefined) {
    if (typeof body.isActive !== "boolean") {
      throw new HttpError(400, "VALIDATION_ERROR", "isActive must be true or false.");
    }
    changes.isActive = body.isActive;
  }
  if (Object.keys(changes).length === 0) {
    throw new HttpError(400, "VALIDATION_ERROR", "Nothing to update.");
  }
  if (!category.slug) changes.slug = slugify(category.name);
  await categoryCollection.updateOne({ _id: category._id }, { $set: { ...changes, updatedAt: new Date() } });
  return toAdminCategory({ ...category, ...changes }, await countProducts(String(category._id)));
}

export async function deleteCategory(id: string) {
  const category = await findCategory(id);
  const products = await countProducts(String(category._id));
  if (products > 0) {
    throw new HttpError(
      409,
      "CATEGORY_IN_USE",
      `${category.name} still has ${products} product${products === 1 ? "" : "s"}. Move them first, or deactivate the category.`,
    );
  }
  await categoryCollection.deleteOne({ _id: category._id });
  return { id: String(category._id), deleted: true };
}
