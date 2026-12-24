import { MongoClient } from "mongodb";
import dotenv from "dotenv";
dotenv.config();

export const client = new MongoClient(process.env.Mongodb_URL as string, {
  serverSelectionTimeoutMS: 10_000,
});

export async function connectToMongoDB() {
  try {
    await client.connect();
    console.log("You successfully connected to MongoDB!");
    return client;
  } catch (err) {
    console.dir(err);
  }
}

/**
 * Resolves once the database can be used. Vercel pauses the API between
 * requests, which can break a connection that was still being opened, and the
 * driver does not reopen it by itself. So a failed attempt is tried once more.
 */
export async function ensureConnected(): Promise<void> {
  await client.connect().catch(() => client.connect());
}

export const db = client.db("PickAndPack");

// Call this only when your application terminates
export async function disconnectFromMongoDB() {
  await client.close();
}
