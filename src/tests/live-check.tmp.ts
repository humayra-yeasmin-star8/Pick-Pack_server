// Scratch check: real services on real MongoDB, inside transactions that always abort.
import fs from "node:fs";
import { client } from "../config/db.ts";
import { cartCollection } from "../modules/cart/cart.interface.ts";
import * as cart from "../modules/cart/cart.service.ts";
import { productCollection } from "../modules/products/products.interface.ts";
import { storeCollection } from "../modules/stores/stores.interface.ts";
import { categoryCollection } from "../modules/categories/categories.interface.ts";
import { listProducts } from "../modules/products/products.service.ts";
import { parseProductQuery } from "../modules/products/products.validation.ts";
import homepage from "../modules/homepage/homepage.service.ts";
import discounts from "../modules/discounts/discounts.service.ts";
const read = (n: string) => JSON.parse(fs.readFileSync(`C:/Projects/PickAndPack/tmp/seed/${n}.json`, "utf8"));
const prods = read("segment2-products"), cats = read("segment2-categories");
let session: any; const raw: any = {};
for (const [n, col] of Object.entries({ cart: cartCollection, products: productCollection }) as any) for (const m of ["findOne", "updateOne", "deleteOne"]) {
  const o = col[m].bind(col); raw[n + m] = o; col[m] = (a: any, b: any, c: any) => m === "updateOne" ? o(a, b, { ...c, session }) : o(a, { ...b, session }); }
// Read-only union so queries see the new JSON without inserting it.
const agg = productCollection.aggregate.bind(productCollection);
(productCollection as any).aggregate = (p: any[], o: any) => agg([{ $unionWith: { pipeline: [{ $documents: prods }] } }, ...p] as any, o);
const cf = categoryCollection.find.bind(categoryCollection);
(categoryCollection as any).find = (f: any) => ({ toArray: async () => [...(await cf(f).toArray()), ...cats] });
const list = async (q: any) => { const p = parseProductQuery(q); if (!p.ok) return p.message; const r = await listProducts(p.value); return `${r.totalItems}: ` + r.items.map((x) => `${x.name} ${x.price}${x.originalPrice ? "/" + x.originalPrice : ""}${x.inStock ? "" : " OOS"}`).join(", "); };
await client.connect();
for (const q of [{ pageSize: "12" }, { pageSize: "12", page: "2" }, { q: "milk" }, { q: "fresh basket", pageSize: "2" }, { q: "(.*" }, { category: "fruits-vegetables" }, { category: "dairy-eggs" }, { minPrice: "100", maxPrice: "200", sortBy: "price", sortOrder: "asc" }, { inStock: "true", pageSize: "1" }, { onSale: "true" }, { sortBy: "name", sortOrder: "asc", pageSize: "4" }, { minPrice: "9", maxPrice: "1" }, { category: "nope" }]) console.log(JSON.stringify(q), "=>", await list(q));
const [col, pop, fresh, deals, arr, off, ban] = await Promise.all([homepage.getCollections(), homepage.getPopularProducts(), homepage.getFreshPicks(), homepage.getBestDeals(), homepage.getNewArrivals(), discounts.loadActiveDiscounts(), homepage.getHeroBanners()]);
console.log("collections", col.map((c) => `${c.slug}:${c.itemCount}`).join(" "));
for (const [n, l] of Object.entries({ pop, fresh, deals, arr })) console.log(n, l.map((p) => p.name + (p.discountPercent ? ` -${p.discountPercent}%` : "")).join(", "));
console.log("offers", off.map((o) => o.product + " " + o.offer).join("; ")); console.log("banners", ban.map((b) => b.ctaHref).join(" "));
const before = await cartCollection.countDocuments();
const show = (c: any) => `${c.items.map((i: any) => `${i.name}x${i.quantity}@${i.unitPrice}`).join(",") || "empty"} count=${c.itemCount} sub=${c.subtotal} disc=${c.discountTotal} total=${c.total}`;
const attempt = async (n: string, f: () => Promise<any>) => { try { console.log(n, show(await f())); } catch (e: any) { console.log(n, "ERR", e.status, e.code, e.message); } };
const U = "claude-check-user", A = "676a12345678901234567890", H = prods.find((p: any) => p.slug === "pure-honey")._id, R = "676a12345678901234567895";
session = client.startSession(); session.startTransaction();
await attempt("add apple 2", () => cart.addItem(U, A, 2)); await attempt("add apple 1", () => cart.addItem(U, A, 1)); await attempt("add honey", () => cart.addItem(U, H, 1));
await attempt("rice (OOS)", () => cart.addItem(U, R, 1)); await attempt("too many", () => cart.updateItem(U, A, 51)); await attempt("set 5", () => cart.updateItem(U, A, 5));
await attempt("not in cart", () => cart.updateItem(U, prods[0]._id, 1)); await attempt("remove", () => cart.removeItem(U, A)); await attempt("remove", () => cart.removeItem(U, H)); await attempt("re-add to empty", () => cart.addItem(U, A, 1)); await attempt("clear", () => cart.clearCart(U));
await session.abortTransaction(); session.startTransaction();
await raw.cartupdateOne({ _id: U }, { $set: { storeId: "other", items: [{ productId: "x", name: "x", quantity: 1 }] } }, { upsert: true, session });
try { await raw.cartupdateOne({ _id: U, "items.productId": { $ne: A }, $or: [{ storeId: "s" }, { items: { $size: 0 } }] }, { $push: { items: { productId: A } }, $set: { storeId: "s" } }, { upsert: true, session }); console.log("CONFLICT MISSED"); } catch (e: any) { console.log("other-store add rejected, code", e.code); }
await session.abortTransaction(); await session.endSession();
console.log("carts before/after", before, await cartCollection.countDocuments()); await client.close();
