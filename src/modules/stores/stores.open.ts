import type { Filter } from "mongodb";

import { isBlockedAccount } from "../../lib/account.ts";
import { idCandidates } from "../../lib/ids.ts";
import { userCollection, type UserDocument } from "../auth/auth.interface.ts";
import { storeCollection, type IStore } from "./stores.interface.ts";

/**
 * Stores customers can buy from: approved, active (BR-003), and with a manager
 * who is not blocked. Nothing is saved on the store, so it opens again as soon
 * as the manager is reactivated.
 */
export async function findOpenStores(): Promise<IStore[]> {
  const stores = await storeCollection
    .find({ status: "approved", isActive: { $ne: false } })
    .toArray();
  const ownerIds = stores.flatMap((store) =>
    store.ownerUserId ? idCandidates(String(store.ownerUserId)) : [],
  );
  if (ownerIds.length === 0) return stores;

  const owners = await userCollection
    .find({ _id: { $in: ownerIds } } as Filter<UserDocument>, { projection: { status: 1 } })
    .toArray();
  const blocked = new Set(owners.filter(isBlockedAccount).map((owner) => String(owner._id)));
  return stores.filter((store) => !blocked.has(String(store.ownerUserId)));
}
