import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createClient, type Client } from "@libsql/client";
import { drizzle, type LibSQLDatabase } from "drizzle-orm/libsql";
import * as schema from "@/db/schema";

export interface DbUji {
  db: LibSQLDatabase<typeof schema>;
  client: Client;
  path: string;
  url: string;
  tutup: () => void;
}

export async function buatDbUji(): Promise<DbUji> {
  const dir = mkdtempSync(join(tmpdir(), "saw-db-"));
  const path = join(dir, "uji.db");
  const url = `file:${path}`;
  const client = createClient({ url });
  const db = drizzle(client, { schema });

  const migrasiDir = join(process.cwd(), "drizzle");
  const files = readdirSync(migrasiDir)
    .filter((f) => f.endsWith(".sql"))
    .sort();
  for (const file of files) {
    const sql = readFileSync(join(migrasiDir, file), "utf8");
    const statements = sql
      .split("--> statement-breakpoint")
      .map((s) => s.trim())
      .filter(Boolean);
    for (const statement of statements) {
      await client.execute(statement);
    }
  }

  return {
    db,
    client,
    path,
    url,
    tutup: () => {
      try {
        client.close();
      } catch {
        // Abaikan bila klien sudah tertutup.
      }
      try {
        rmSync(dir, {
          recursive: true,
          force: true,
          maxRetries: 10,
          retryDelay: 100,
        });
      } catch {
        // Windows kadang menahan file sementara sebentar; biarkan OS membersihkannya.
      }
    },
  };
}
