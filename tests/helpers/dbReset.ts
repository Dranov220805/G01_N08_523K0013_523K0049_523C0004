import fs from "node:fs";
import path from "node:path";
import "../../source/src/server/env";
import { Pool } from "../../source/src/server/db";

const ROOT_DIR = path.resolve(__dirname, "..", "..");

export async function resetAndSeedDatabase(): Promise<void> {
  const adminUrl = process.env.DATABASE_ADMIN_URL;
  const appPassword = process.env.URS_APP_DB_PASSWORD;
  if (!adminUrl || !appPassword) {
    throw new Error("DATABASE_ADMIN_URL and URS_APP_DB_PASSWORD must be set in .env");
  }

  const schemaSql = fs.readFileSync(path.join(ROOT_DIR, "database", "schema.sql"), "utf8");
  const seedSql = fs.readFileSync(path.join(ROOT_DIR, "database", "seed-data.sql"), "utf8");

  const adminPool = new Pool({ connectionString: adminUrl });
  try {
    await adminPool.query(schemaSql);
    await adminPool.query(
      `DO $$
       BEGIN
         EXECUTE format('ALTER ROLE urs_app WITH LOGIN PASSWORD %L', '${appPassword.replace(/'/g, "''")}');
       END $$;`
    );
    await adminPool.query(seedSql);
  } finally {
    await adminPool.end();
  }
}
