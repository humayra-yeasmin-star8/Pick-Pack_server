import { MongoClient } from "mongodb";
import dotenv from "dotenv";
dotenv.config();

export const client = new MongoClient(process.env.Mongodb_URL as string);

export async function connectToMongoDB() {
  try {
    await client.connect();
    console.log("You successfully connected to MongoDB!");
    return client;
  } catch (err) {
    console.dir(err);
  }
}

export const db = client.db("PickAndPack");

// Call this only when your application terminates
export async function disconnectFromMongoDB() {
  await client.close();
}
