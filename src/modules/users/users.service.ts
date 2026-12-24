import type { Filter } from "mongodb";

import { readDeliveryAddress, readPhone, type DeliveryAddress } from "../../lib/address.ts";
import { HttpError } from "../../lib/http.ts";
import { idCandidates } from "../../lib/ids.ts";
import { userCollection, type UserDocument } from "../auth/auth.interface.ts";

export interface MyProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  deliveryAddress: DeliveryAddress | null;
  createdAt: string | null;
}

function toProfile(user: UserDocument): MyProfile {
  const joined = user.createdAt ? new Date(user.createdAt) : null;
  return {
    id: String(user._id),
    name: user.name ?? "",
    email: user.email ?? "",
    phone: user.phone ?? "",
    deliveryAddress: user.deliveryAddress ?? null,
    createdAt: joined && !Number.isNaN(joined.getTime()) ? joined.toISOString() : null,
  };
}

async function findUser(userId: string): Promise<UserDocument> {
  const user = await userCollection.findOne({ _id: { $in: idCandidates(userId) } } as Filter<UserDocument>);
  if (!user) throw new HttpError(404, "NOT_FOUND", "Profile not found.");
  return user;
}

export async function getMyProfile(userId: string): Promise<MyProfile> {
  return toProfile(await findUser(userId));
}

/** Saves only name, phone and address; anything else sent is ignored. */
export async function updateMyProfile(userId: string, body: Record<string, unknown>): Promise<MyProfile> {
  const changes: Partial<UserDocument> = {};
  if (body.name !== undefined) {
    const name = typeof body.name === "string" ? body.name.trim() : "";
    if (!name || name.length > 100) {
      throw new HttpError(400, "VALIDATION_ERROR", "Name must be between 1 and 100 characters.");
    }
    changes.name = name;
  }
  if (body.phone !== undefined) changes.phone = body.phone === "" ? "" : readPhone(body.phone);
  if (body.deliveryAddress !== undefined) {
    changes.deliveryAddress =
      body.deliveryAddress === null ? null : readDeliveryAddress(body.deliveryAddress);
  }
  if (Object.keys(changes).length === 0) {
    throw new HttpError(400, "VALIDATION_ERROR", "Nothing to update.");
  }
  const user = await findUser(userId);
  await userCollection.updateOne({ _id: user._id }, { $set: { ...changes, updatedAt: new Date() } });
  return toProfile({ ...user, ...changes });
}
