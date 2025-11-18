import { pgTable, text, timestamp, uuid, pgEnum, integer } from "drizzle-orm/pg-core";
import { users } from "./users";

export const clientTypeEnum = pgEnum("client_type", ["PERSON", "COMPANY"]);

export const clients = pgTable("clients", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  type: clientTypeEnum("type").notNull(),
  value: integer("value").notNull(), // Value in DOP
  since: timestamp("since", { mode: "date" }),
  until: timestamp("until", { mode: "date" }),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow(),
});
