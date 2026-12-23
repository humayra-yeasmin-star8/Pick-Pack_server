import { ObjectId } from "mongodb";
import { db } from "../../config/db.ts";

/**
 * Store status values documented in System Architecture §6.2.
 * The list stays open-ended because approval criteria (UQ-009) are still pending.
 */
export type StoreStatus =
  | "pending_approval"
  | "approved"
  | "rejected"
  | "inactive"
  | (string & {});

export interface IStore {
  _id: ObjectId;

  ownerUserId: ObjectId | string;

  name: string;
  slug?: string;
  description?: string;
  phone?: string;
  email?: string;
  address?: Record<string, unknown>;
  serviceArea?: Record<string, unknown> | string;
  logoImageUrl?: string;

  status: StoreStatus;
  isActive?: boolean;

  approval?: {
    reviewedBy?: ObjectId | string;
    reviewedAt?: Date | string;
    reason?: string;
  };

  createdAt: Date | string;
  updatedAt: Date | string;
}

export const storeCollection = db.collection<IStore>("stores");
