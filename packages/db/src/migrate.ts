import { migrate } from "drizzle-orm/neon-http/migrator";
import { drizzle } from "drizzle-orm/neon-http";
import { neon } from "@neondatabase/serverless";
import { join } from "path";

async function main() {
  const connectionString = process.env.DATABASE_URL;

  if (!connectionString) {
    throw new Error("DATABASE_URL environment variable is not set");
  }

  console.log("Running migrations...");
  
  const sql = neon(connectionString);
  const db = drizzle(sql);
  
  await migrate(db, { migrationsFolder: join(__dirname, "../drizzle") });
  
  console.log("✅ Migrations completed successfully");
  process.exit(0);
}

main().catch((error) => {
  console.error("❌ Migration failed:", error);
  process.exit(1);
});
