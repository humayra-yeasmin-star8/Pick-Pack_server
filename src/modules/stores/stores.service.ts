import { ObjectId, type Filter } from "mongodb";

import { storeCollection, type IStore } from "./stores.interface.ts";
import type { StoreRegistrationInput } from "./stores.validation.ts";

export interface StoreRegistration {
  id: string;
  name: string;
  status: string;
}

function createSlug(name: string, id: ObjectId): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  // The id suffix keeps slugs distinct when two stores share a name.
  return `${base || "store"}-${id.toHexString().slice(-6)}`;
}

/**
 * Creates the manager's store in `pending_approval`; an admin approves it.
 * Returns null when the manager already owns a store. A single upsert does the
 * check and the insert, so a repeated submit does not add a second store.
 */
export async function registerStore(
  ownerUserId: string,
  input: StoreRegistrationInput,
): Promise<StoreRegistration | null> {
  // Existing documents may hold the owner id as a string or an ObjectId.
  const ownerIds: Array<ObjectId | string> = [ownerUserId];
  if (ObjectId.isValid(ownerUserId)) ownerIds.push(new ObjectId(ownerUserId));

  const _id = new ObjectId();
  const now = new Date();
  const store: IStore = {
    _id,
    ownerUserId,
    ...input,
    slug: createSlug(input.name, _id),
    status: "pending_approval",
    isActive: false,
    createdAt: now,
    updatedAt: now,
  };

  const result = await storeCollection.updateOne(
    { ownerUserId: { $in: ownerIds } } as Filter<IStore>,
    { $setOnInsert: store },
    { upsert: true },
  );
  if (result.upsertedCount === 0) return null;

  return { id: _id.toHexString(), name: store.name, status: store.status };
}
