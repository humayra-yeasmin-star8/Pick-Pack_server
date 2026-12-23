import { ObjectId } from "mongodb";
import { db } from "../../config/db.ts";

export interface ICategory {
  _id: ObjectId | string;
  name: string;
  slug?: string;
  description?: string;
  isActive?: boolean;
  createdBy?: ObjectId | string;
  createdAt?: Date | string;
  updatedAt?: Date | string;
}

export const categoryCollection = db.collection<ICategory>("categories");
