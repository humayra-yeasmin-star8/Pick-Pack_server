import { mock } from "node:test";
import { ObjectId, type Collection } from "mongodb";

import { client } from "../../config/db.ts";

/**
 * A small in-memory stand-in for the MongoDB calls this API makes, so tests
 * never reach the real database. Unknown operators throw instead of passing.
 */
type Doc = Record<string, any>;

const plain = (value: any): any =>
  value instanceof ObjectId ? `oid:${value.toHexString()}` : value instanceof Date ? value.getTime() : value;
const same = (a: any, b: any) => (a ?? null) === (b ?? null) || plain(a ?? null) === plain(b ?? null);
const copy = <T>(value: T): T => {
  if (value === null || typeof value !== "object" || value instanceof ObjectId) return value;
  if (value instanceof Date) return new Date(value) as T;
  if (Array.isArray(value)) return value.map(copy) as T;
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, copy(item)])) as T;
};

function read(doc: any, path: string): any {
  return path.split(".").reduce((value, key) => {
    if (Array.isArray(value) && !/^\d+$/.test(key)) return value.map((item) => item?.[key]);
    return value?.[key];
  }, doc);
}

function write(doc: Doc, path: string, value: any): void {
  const keys = path.split(".");
  const last = keys.pop()!;
  const parent = keys.reduce((target, key) => (target[key] ??= {}), doc);
  parent[last] = value;
}

const sameKind = (a: any, b: any) => typeof plain(a) === typeof plain(b);

function test(value: any, condition: any): boolean {
  if (condition instanceof RegExp) return typeof value === "string" && condition.test(value);
  const isOperators =
    condition && typeof condition === "object" && Object.keys(condition).some((key) => key.startsWith("$"));
  if (!isOperators) {
    return same(value, condition) || (Array.isArray(value) && value.some((item) => same(item, condition)));
  }
  return Object.entries(condition as Doc).every(([operator, expected]) => {
    switch (operator) {
      case "$in":
        return expected.some((item: any) => test(value, item));
      case "$nin":
        return !expected.some((item: any) => test(value, item));
      case "$ne":
        return !test(value, expected);
      case "$exists":
        return (value !== undefined) === expected;
      case "$gt":
        return sameKind(value, expected) && value > expected;
      case "$gte":
        return sameKind(value, expected) && value >= expected;
      case "$lt":
        return sameKind(value, expected) && value < expected;
      case "$lte":
        return sameKind(value, expected) && value <= expected;
      case "$size":
        return Array.isArray(value) && value.length === expected;
      case "$regex":
        return typeof value === "string" && new RegExp(expected, condition.$options).test(value);
      case "$options":
        return true;
      case "$elemMatch":
        return Array.isArray(value) && value.some((item) => matches(item, expected));
      default:
        throw new Error(`memory-db: unsupported operator ${operator}`);
    }
  });
}

function matches(doc: Doc, filter: Doc = {}): boolean {
  return Object.entries(filter).every(([key, condition]) => {
    if (key === "$and") return condition.every((part: Doc) => matches(doc, part));
    if (key === "$or") return condition.some((part: Doc) => matches(doc, part));
    if (key === "$expr") return Boolean(evaluate(doc, condition));
    return test(read(doc, key), condition);
  });
}

function evaluate(doc: Doc, expression: any): any {
  if (typeof expression === "string" && expression.startsWith("$")) return read(doc, expression.slice(1));
  if (Array.isArray(expression)) return expression.map((item) => evaluate(doc, item));
  if (!expression || typeof expression !== "object" || expression instanceof Date) return expression;
  const [operator, input] = Object.entries(expression)[0] as [string, any];
  if (!operator.startsWith("$")) {
    return Object.fromEntries(Object.entries(expression).map(([key, value]) => [key, evaluate(doc, value)]));
  }
  if (operator === "$convert") {
    const value = evaluate(doc, input.input);
    if (value === undefined || value === null) return input.onNull;
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? input.onError : date;
  }
  const value = evaluate(doc, input);
  switch (operator) {
    case "$cond":
      return value[0] ? value[1] : value[2];
    case "$and":
      return value.every(Boolean);
    case "$not":
      return !(Array.isArray(value) ? value[0] : value);
    case "$in":
      return value[1].some((item: any) => same(item, value[0]));
    case "$gt":
      return (value[0] ?? -Infinity) > value[1];
    case "$gte":
      return (value[0] ?? -Infinity) >= value[1];
    case "$lt":
      return (value[0] ?? -Infinity) < value[1];
    case "$ifNull":
      return value.find((item: any) => item !== undefined && item !== null) ?? null;
    case "$toLower":
      return String(value ?? "").toLowerCase();
    case "$toString":
      return value === undefined || value === null ? null : String(value);
    default:
      throw new Error(`memory-db: unsupported expression ${operator}`);
  }
}

function sorted(docs: Doc[], order: Record<string, 1 | -1>): Doc[] {
  const compare = (a: any, b: any) => {
    // MongoDB orders text before dates.
    const rank = (value: any) => (value instanceof Date ? 2 : value === undefined || value === null ? 0 : 1);
    return rank(a) - rank(b) || (plain(a) < plain(b) ? -1 : plain(a) > plain(b) ? 1 : 0);
  };
  return [...docs].sort((a, b) => {
    for (const [key, direction] of Object.entries(order)) {
      const result = compare(read(a, key), read(b, key));
      if (result) return result * direction;
    }
    return 0;
  });
}

function aggregate(docs: Doc[], pipeline: Doc[]): Doc[] {
  return pipeline.reduce<Doc[]>((rows, stage) => {
    const [name, spec] = Object.entries(stage)[0] as [string, any];
    switch (name) {
      case "$match":
        return rows.filter((row) => matches(row, spec));
      case "$addFields":
        return rows.map((row) => ({
          ...row,
          ...Object.fromEntries(Object.entries(spec).map(([key, value]) => [key, evaluate(row, value)])),
        }));
      case "$sort":
        return sorted(rows, spec);
      case "$skip":
        return rows.slice(spec);
      case "$limit":
        return rows.slice(0, spec);
      case "$count":
        return rows.length ? [{ [spec]: rows.length }] : [];
      case "$facet":
        return [Object.fromEntries(Object.entries(spec).map(([key, value]) => [key, aggregate(rows, value as Doc[])]))];
      case "$group": {
        const groups = new Map<string, Doc>();
        for (const row of rows) {
          const id = evaluate(row, spec._id);
          const key = JSON.stringify(plain(id));
          const group = groups.get(key) ?? { _id: id };
          for (const [field, accumulator] of Object.entries(spec)) {
            if (field === "_id") continue;
            const sum = (accumulator as Doc).$sum;
            if (sum === undefined) throw new Error("memory-db: only $sum is supported");
            group[field] = (group[field] ?? 0) + (Number(evaluate(row, sum)) || 0);
          }
          groups.set(key, group);
        }
        return [...groups.values()];
      }
      default:
        throw new Error(`memory-db: unsupported stage ${name}`);
    }
  }, docs);
}

function applyUpdate(doc: Doc, update: Doc, filter: Doc): void {
  // "items.$.field" points at the array item that matched the filter.
  const locate = (path: string) => {
    if (!path.includes(".$.")) return path;
    const array = path.split(".$.")[0]!;
    const index = (doc[array] as Doc[]).findIndex((item) =>
      Object.entries(filter).every(([key, condition]) => {
        if (key === array && condition.$elemMatch) return matches(item, condition.$elemMatch);
        return key.startsWith(`${array}.`) ? test(item[key.slice(array.length + 1)], condition) : true;
      }),
    );
    return path.replace(".$.", `.${index}.`);
  };
  for (const [operator, changes] of Object.entries(update)) {
    for (const [path, value] of Object.entries(changes as Doc)) {
      const target = locate(path);
      if (operator === "$set") write(doc, target, copy(value));
      else if (operator === "$inc") write(doc, target, (read(doc, target) ?? 0) + value);
      else if (operator === "$push") write(doc, target, [...(read(doc, target) ?? []), copy(value)]);
      else if (operator === "$pull")
        write(doc, target, (read(doc, target) ?? []).filter((item: Doc) => !matches(item, value)));
      else if (operator !== "$setOnInsert") throw new Error(`memory-db: unsupported update ${operator}`);
    }
  }
}

export class MemoryDb {
  private readonly data = new Map<string, Doc[]>();

  docs(name: string): Doc[] {
    return this.data.get(name) ?? [];
  }

  load(name: string, docs: Doc[]): void {
    this.data.set(name, copy(docs));
  }

  /** Replaces the driver's methods on one collection. */
  attach(collection: Collection<any>): void {
    const name = collection.collectionName;
    const rows = () => this.docs(name);
    const find = (filter?: Doc) => rows().filter((doc) => matches(doc, filter));
    const cursor = (docs: Doc[]) => {
      let result = docs;
      const api: Doc = {
        sort: (order: any) => ((result = sorted(result, order)), api),
        skip: (count: number) => ((result = result.slice(count)), api),
        limit: (count: number) => ((result = result.slice(0, count)), api),
        project: () => api,
        toArray: async () => copy(result),
      };
      return api;
    };
    const insert = (doc: Doc) => {
      const saved = { _id: doc._id ?? new ObjectId(), ...copy(doc) };
      if (rows().some((row) => same(row._id, saved._id))) {
        throw Object.assign(new Error("duplicate key"), { code: 11000 });
      }
      this.data.set(name, [...rows(), saved]);
      return saved;
    };
    const updateOne = async (filter: Doc, update: Doc, options: Doc = {}) => {
      const doc = find(filter)[0];
      if (doc) {
        applyUpdate(doc, update, filter);
        return { matchedCount: 1, modifiedCount: 1, upsertedCount: 0 };
      }
      if (!options.upsert) return { matchedCount: 0, modifiedCount: 0, upsertedCount: 0 };
      const created: Doc = Object.fromEntries(
        Object.entries(filter).filter(
          ([key, value]) => !key.includes(".") && !key.startsWith("$") && (typeof value !== "object" || value instanceof ObjectId),
        ),
      );
      applyUpdate(created, { ...update, $set: { ...update.$setOnInsert, ...update.$set } }, filter);
      insert(created);
      return { matchedCount: 0, modifiedCount: 0, upsertedCount: 1 };
    };
    const remove = (docs: Doc[]) => {
      this.data.set(name, rows().filter((row) => !docs.includes(row)));
      return { deletedCount: docs.length };
    };

    const methods: Record<string, (...args: any[]) => unknown> = {
      find: (filter) => cursor(find(filter)),
      findOne: async (filter) => copy(find(filter)[0] ?? null),
      countDocuments: async (filter) => find(filter).length,
      aggregate: (pipeline) => cursor(aggregate(copy(rows()), pipeline)),
      insertOne: async (doc) => ({ insertedId: insert(doc)._id }),
      updateOne,
      findOneAndUpdate: async (filter, update) => {
        const doc = find(filter)[0];
        if (!doc) return null;
        applyUpdate(doc, update, filter);
        return copy(doc);
      },
      deleteOne: async (filter) => remove(find(filter).slice(0, 1)),
      deleteMany: async (filter) => remove(find(filter)),
    };
    for (const [method, implementation] of Object.entries(methods)) {
      mock.method(collection, method as never, implementation as never);
    }
  }

  /** Transactions run one at a time and undo their changes when they fail. */
  attachTransactions(): void {
    let queue: Promise<unknown> = Promise.resolve();
    mock.method(client, "withSession", (async (work: (session: unknown) => Promise<unknown>) =>
      work({
        withTransaction: (run: () => Promise<unknown>) => {
          const result = queue.then(async () => {
            const before = new Map([...this.data].map(([name, docs]) => [name, copy(docs)]));
            try {
              return await run();
            } catch (error) {
              this.data.clear();
              for (const [name, docs] of before) this.data.set(name, docs);
              throw error;
            }
          });
          queue = result.catch(() => undefined);
          return result;
        },
      })) as never);
  }
}
