require("dotenv/config");
const { MongoClient } = require('mongodb');

const uri = process.env.Mongodb_URL;
if (!uri) throw new Error("Set Mongodb_URL (see api/.env.example)");

async function main() {
  const client = new MongoClient(uri);
  await client.connect();
  
  const db = client.db("PickAndPack");
  const userId = new MongoClient.ObjectId("6b2c1fac671bde7e9412339a");

  // Update role to "admin" without trailing space
  await db.collection("user").updateOne(
    { _id: userId },
    { $set: { role: "admin" } }
  );

  // Verify the update
  const doc = await db.collection("user").findOne({ _id: userId });
  console.log("Updated doc role:", JSON.stringify(doc.role));
  console.log("Role length:", doc.role.length);
  console.log("Ends with space:", doc.role.endsWith(" "));
  console.log("Full doc:", JSON.stringify(doc, null, 2));

  await client.close();
}

main().catch((e) => {
  console.error("Error:", e);
  process.exit(1);
});