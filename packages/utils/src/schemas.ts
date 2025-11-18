import { z } from "zod";

// Common validation schemas
export const emailSchema = z.string().email();
export const urlSchema = z.string().url();
export const uuidSchema = z.string().uuid();

// Date schemas
export const dateSchema = z.coerce.date();
export const isoDateSchema = z.string().datetime();

// Pagination schemas
export const paginationSchema = z.object({
  page: z.number().int().positive().default(1),
  limit: z.number().int().positive().max(100).default(10),
});

export type Pagination = z.infer<typeof paginationSchema>;

// Project status enum
export const projectStatusSchema = z.enum(["TODO", "IN_PROGRESS", "DONE"]);
export type ProjectStatus = z.infer<typeof projectStatusSchema>;

// Project priority enum
export const projectPrioritySchema = z.enum(["LOW", "MEDIUM", "HIGH"]);
export type ProjectPriority = z.infer<typeof projectPrioritySchema>;

// Client type enum
export const clientTypeSchema = z.enum(["PERSON", "COMPANY"]);
export type ClientType = z.infer<typeof clientTypeSchema>;

// Project validation schemas
export const createProjectSchema = z.object({
  name: z.string().min(1, "Project name is required").max(255),
  description: z.string().max(1000).nullable().optional(),
  status: projectStatusSchema.default("TODO"),
  priority: projectPrioritySchema.default("MEDIUM"),
});

export const updateProjectSchema = z.object({
  id: uuidSchema,
  name: z.string().min(1).max(255).optional(),
  description: z.string().max(1000).nullable().optional(),
  status: projectStatusSchema.optional(),
  priority: projectPrioritySchema.optional(),
});

export const deleteProjectSchema = z.object({
  id: uuidSchema,
});

export const getProjectSchema = z.object({
  id: uuidSchema,
});

export const listProjectsSchema = paginationSchema.extend({
  status: projectStatusSchema.optional(),
  priority: projectPrioritySchema.optional(),
});

// Client validation schemas
export const createClientSchema = z.object({
  name: z.string().min(1, "Client name is required").max(255),
  type: clientTypeSchema,
  value: z.number().int().nonnegative(),
  since: dateSchema.nullable().optional(),
  until: dateSchema.nullable().optional(),
});

export const updateClientSchema = z.object({
  id: uuidSchema,
  name: z.string().min(1).max(255).optional(),
  type: clientTypeSchema.optional(),
  value: z.number().int().nonnegative().optional(),
  since: dateSchema.nullable().optional(),
  until: dateSchema.nullable().optional(),
});

export const deleteClientSchema = z.object({
  id: uuidSchema,
});

export const getClientSchema = z.object({
  id: uuidSchema,
});

export const listClientsSchema = paginationSchema.extend({
  type: clientTypeSchema.optional(),
});

// File validation schemas
export const createFileSchema = z.object({
  name: z.string().min(1, "File name is required").max(255),
  description: z.string().max(1000).nullable().optional(),
  type: z.string().min(1, "File type is required"),
  size: z.number().int().positive().max(5 * 1024 * 1024, "File size must not exceed 5MB"),
  key: z.string().min(1, "S3 key is required"),
});

export const updateFileSchema = z.object({
  id: uuidSchema,
  name: z.string().min(1).max(255).optional(),
  description: z.string().max(1000).nullable().optional(),
});

export const deleteFileSchema = z.object({
  id: uuidSchema,
});

export const getFileSchema = z.object({
  id: uuidSchema,
});

export const listFilesSchema = paginationSchema;
