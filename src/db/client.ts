import { createClient as createNodeClient } from "@libsql/client";
import { createClient as createWebClient } from "@libsql/client/web";
import { drizzle, type LibSQLDatabase } from "drizzle-orm/libsql";
import * as schema from "./schema";

export type Db = LibSQLDatabase<typeof schema>;

const cache = new Map<string, Db>();

export function getDb(): Db {
  const url = process.env.TURSO_DATABASE_URL;
  if (!url) {
    throw new Error("TURSO_DATABASE_URL belum diatur.");
  }

  const cached = cache.get(url);
  if (cached) return cached;

  const authToken = process.env.TURSO_AUTH_TOKEN || undefined;
  const client = url.startsWith("file:")
    ? createNodeClient({ url, authToken })
    : createWebClient({ url, authToken });
  const db = drizzle(client, { schema });
  cache.set(url, db);
  return db;
}
