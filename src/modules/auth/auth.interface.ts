import { ObjectId } from "mongodb";
import { db } from "../../config/db.ts";
import type { DeliveryAddress } from "../../lib/address.ts";

/**
 * Shape of the Better Auth `user` document. Better Auth owns writes to this
 * collection; services read it for admin monitoring and account status.
 */
export interface UserDocument {
  _id: ObjectId;
  name: string;
  email: string;
  emailVerified?: boolean;
  image?: string | null;
  role?: string | null;
  status?: string | null;
  storeIds?: string[];
  phone?: string;
  deliveryAddress?: DeliveryAddress | null;
  createdAt?: Date | string;
  updatedAt?: Date | string;
}

export interface SessionDocument {
  _id: ObjectId;
  userId: ObjectId | string;
  token: string;
  expiresAt?: Date | string;
  createdAt?: Date | string;
  updatedAt?: Date | string;
}

export const userCollection = db.collection<UserDocument>("user");
export const sessionCollection = db.collection<SessionDocument>("session");
