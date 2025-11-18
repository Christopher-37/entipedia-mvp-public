import { createTRPCRouter, protectedProcedure } from "../trpc";
import { db } from "@entipedia/db";
import { projects } from "@entipedia/db";
import {
  createProjectSchema,
  updateProjectSchema,
  deleteProjectSchema,
  getProjectSchema,
  listProjectsSchema,
} from "@entipedia/utils";
import { eq, and, desc } from "drizzle-orm";
import { TRPCError } from "@trpc/server";

export const projectRouter = createTRPCRouter({
  // Create a new project
  create: protectedProcedure
    .input(createProjectSchema)
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;

      const [project] = await db
        .insert(projects)
        .values({
          name: input.name,
          description: input.description ?? null,
          status: input.status,
          priority: input.priority,
          userId,
        })
        .returning();

      if (!project) {
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to create project",
        });
      }

      return project;
    }),

  // Get a single project by ID
  get: protectedProcedure
    .input(getProjectSchema)
    .query(async ({ input }) => {
      const project = await db.query.projects.findFirst({
        where: eq(projects.id, input.id),
      });

      if (!project) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Project not found",
        });
      }

      return project;
    }),

  // List all projects with optional filtering and pagination
  list: protectedProcedure
    .input(listProjectsSchema)
    .query(async ({ ctx, input }) => {
      const { page, limit, status, priority } = input;
      const offset = (page - 1) * limit;

      const conditions = [];
      
      if (status) {
        conditions.push(eq(projects.status, status));
      }
      
      if (priority) {
        conditions.push(eq(projects.priority, priority));
      }

      const results = await db.query.projects.findMany({
        where: conditions.length > 0 ? and(...conditions) : undefined,
        orderBy: [desc(projects.createdAt)],
        limit,
        offset,
      });

      // Get total count for pagination
      const [countResult] = await db
        .select({ count: projects.id })
        .from(projects)
        .where(conditions.length > 0 ? and(...conditions) : undefined);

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

  // Update a project
  update: protectedProcedure
    .input(updateProjectSchema)
    .mutation(async ({ input }) => {
      const { id, ...updates } = input;

      // Check if project exists
      const existing = await db.query.projects.findFirst({
        where: eq(projects.id, id),
      });

      if (!existing) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Project not found",
        });
      }

      const [updated] = await db
        .update(projects)
        .set({
          ...updates,
          updatedAt: new Date(),
        })
        .where(eq(projects.id, id))
        .returning();

      if (!updated) {
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to update project",
        });
      }

      return updated;
    }),

  // Delete a project
  delete: protectedProcedure
    .input(deleteProjectSchema)
    .mutation(async ({ input }) => {
      // Check if project exists
      const existing = await db.query.projects.findFirst({
        where: eq(projects.id, input.id),
      });

      if (!existing) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Project not found",
        });
      }

      await db
        .delete(projects)
        .where(eq(projects.id, input.id));

      return { success: true };
    }),
});
