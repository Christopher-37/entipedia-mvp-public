import { drizzle } from "drizzle-orm/neon-http";
import { neon } from "@neondatabase/serverless";
import { users, projects, clients, files } from "./schema";

async function main() {
  const connectionString = process.env.DATABASE_URL;

  if (!connectionString) {
    throw new Error("DATABASE_URL environment variable is not set");
  }

  const sql = neon(connectionString);
  const db = drizzle(sql);

  console.log("Seeding database...");

  // Clear existing data
  await db.delete(files);
  await db.delete(projects);
  await db.delete(clients);
  await db.delete(users);

  // Seed users
  const createdUsers = await db
    .insert(users)
    .values({
      name: "Demo User",
      email: "demo@entipedia.com",
      emailVerified: new Date(),
    })
    .returning();

  const user = createdUsers[0];
  
  if (!user) {
    throw new Error("Failed to create demo user");
  }

  console.log("✅ Created demo user:", user.email);

  // Seed projects
  await db.insert(projects).values([
    {
      name: "Website Redesign",
      description: "Complete overhaul of company website",
      status: "IN_PROGRESS",
      priority: "HIGH",
      userId: user.id,
    },
    {
      name: "Mobile App Development",
      description: "Build iOS and Android apps",
      status: "TODO",
      priority: "MEDIUM",
      userId: user.id,
    },
    {
      name: "Database Migration",
      description: "Migrate from MySQL to PostgreSQL",
      status: "DONE",
      priority: "HIGH",
      userId: user.id,
    },
  ]);

  console.log("✅ Created sample projects");

  // Seed clients
  await db.insert(clients).values([
    {
      name: "Acme Corporation",
      type: "COMPANY",
      value: 50000,
      since: new Date("2023-01-15"),
      until: new Date("2024-12-31"),
      userId: user.id,
    },
    {
      name: "John Doe",
      type: "PERSON",
      value: 15000,
      since: new Date("2023-06-01"),
      until: null,
      userId: user.id,
    },
  ]);

  console.log("✅ Created sample clients");
  console.log("✅ Database seeded successfully");
  process.exit(0);
}

main().catch((error) => {
  console.error("❌ Seeding failed:", error);
  process.exit(1);
});
