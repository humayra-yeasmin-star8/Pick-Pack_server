import { ObjectId } from "mongodb";

/** Existing documents store ids as either strings or ObjectIds; match both. */
export function idCandidates(id: string): Array<ObjectId | string> {
  return ObjectId.isValid(id) ? [id, new ObjectId(id)] : [id];
}
