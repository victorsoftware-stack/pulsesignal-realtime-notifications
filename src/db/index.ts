import { neon } from "@neondatabase/serverless";
import { drizzle as drizzleNeon } from "drizzle-orm/neon-http";
import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

type DatabaseInstance = ReturnType<typeof drizzleNeon<typeof schema>>;

const globalForDb = globalThis as unknown as {
  pgPool?: Pool;
  db?: DatabaseInstance;
};

function createDb(): DatabaseInstance {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL is not configured");
  }

  const isNeonUrl =
    url.includes("neon.tech") || url.includes("neon.database");

  if (isNeonUrl) {
    const sql = neon(url);
    return drizzleNeon(sql, { schema });
  }

  // Standard PostgreSQL (local dev or GitHub Actions CI service)
  if (!globalForDb.pgPool) {
    globalForDb.pgPool = new Pool({
      connectionString: url,
      max: 10,
    });
  }
  return drizzlePg(globalForDb.pgPool, { schema }) as unknown as DatabaseInstance;
}

export function getDb(): DatabaseInstance {
  if (!globalForDb.db) {
    globalForDb.db = createDb();
  }
  return globalForDb.db;
}

export const db = new Proxy({} as DatabaseInstance, {
  get(_target, prop) {
    const instance = getDb();
    const value = Reflect.get(instance, prop, instance);
    return typeof value === "function" ? value.bind(instance) : value;
  },
});
