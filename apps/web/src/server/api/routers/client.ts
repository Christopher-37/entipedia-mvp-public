import { createTRPCRouter, protectedProcedure } from "../trpc";
import { db } from "@entipedia/db";
import { clients } from "@entipedia/db";
import {
  createClientSchema,
  updateClientSchema,
  deleteClientSchema,
  getClientSchema,
  listClientsSchema,
} from "@entipedia/utils";
import { eq, and, desc, count } from "drizzle-orm";
import { TRPCError } from "@trpc/server";

export const clientRouter = createTRPCRouter({
  // Create a new client
  create: protectedProcedure
    .input(createClientSchema)
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;

      const [client] = await db
        .insert(clients)
        .values({
          name: input.name,
          type: input.type,
          value: input.value,
          since: input.since ?? null,
          until: input.until ?? null,
          userId,
        })
        .returning();

      if (!client) {
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to create client",
        });
      }

      return client;
    }),

  // Get a single client by ID
  get: protectedProcedure
    .input(getClientSchema)
    .query(async ({ input }) => {
      const client = await db.query.clients.findFirst({
        where: eq(clients.id, input.id),
      });

      if (!client) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Client not found",
        });
      }

      return client;
    }),

  // List all clients with optional filtering and pagination
  list: protectedProcedure
    .input(listClientsSchema)
    .query(async ({ ctx, input }) => {
      const { page, limit, type } = input;
      const offset = (page - 1) * limit;
      const userId = ctx.session.user.id;

      const conditions = [eq(clients.userId, userId)];
      
      if (type) {
        conditions.push(eq(clients.type, type));
      }

      const results = await db.query.clients.findMany({
        where: and(...conditions),
        orderBy: [desc(clients.createdAt)],
        limit,
        offset,
      });

      // Get total count for pagination
      const [countResult] = await db
        .select({ count: count() })
        .from(clients)
        .where(and(...conditions));

      const total = countResult ? Number(countResult.count) : 0;

      return {
        data: results,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      };
    }),

  // Update a client
  update: protectedProcedure
    .input(updateClientSchema)
    .mutation(async ({ input }) => {
      const { id, ...updates } = input;

      // Check if client exists
      const existing = await db.query.clients.findFirst({
        where: eq(clients.id, id),
      });

      if (!existing) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Client not found",
        });
      }

      const [updated] = await db
        .update(clients)
        .set({
          ...updates,
          updatedAt: new Date(),
        })
        .where(eq(clients.id, id))
        .returning();

      if (!updated) {
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to update client",
        });
      }

      return updated;
    }),

  // Delete a client
  delete: protectedProcedure
    .input(deleteClientSchema)
    .mutation(async ({ input }) => {
      // Check if client exists
      const existing = await db.query.clients.findFirst({
        where: eq(clients.id, input.id),
      });

      if (!existing) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Client not found",
        });
      }

      await db
        .delete(clients)
        .where(eq(clients.id, input.id));

      return { success: true };
    }),
});
