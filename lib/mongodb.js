import { MongoClient } from 'mongodb';

const uri = process.env.MONGODB_URI;
const dbName = process.env.MONGODB_DB || 'webxartist_fees';

let cached = global._mongoClientPromise;

export function hasMongo() {
  return Boolean(uri && uri.startsWith('mongodb'));
}

export async function getDb() {
  if (!hasMongo()) return null;
  if (!cached) {
    const client = new MongoClient(uri);
    cached = client.connect();
    global._mongoClientPromise = cached;
  }
  const client = await cached;
  return client.db(dbName);
}
