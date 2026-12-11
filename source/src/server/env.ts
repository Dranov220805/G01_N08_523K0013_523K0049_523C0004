import path from "node:path";
import dotenv from "dotenv";

// Load .env from workspace package root (../.env when cwd is source/, or ./.env when cwd is root)
dotenv.config({ path: path.resolve(process.cwd(), ".env") });
dotenv.config({ path: path.resolve(process.cwd(), "..", ".env") });

function requireEnv(key: string): string {
  const val = process.env[key];
  if (!val || val.trim() === "") {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return val.trim();
}

export const env = {
  get databaseUrl(): string {
    return requireEnv("DATABASE_URL");
  },
  get nodeEnv(): string {
    return process.env.NODE_ENV || "development";
  },
  get isProduction(): boolean {
    return this.nodeEnv === "production";
  },
  get sessionTtlHours(): number {
    const parsed = Number(process.env.SESSION_TTL_HOURS || "8");
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 8;
  },
};
