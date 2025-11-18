import { createTRPCRouter, protectedProcedure } from "../trpc";
import { db } from "@entipedia/db";
import { files } from "@entipedia/db";
import {
  createFileSchema,
  updateFileSchema,
  deleteFileSchema,
  getFileSchema,
  listFilesSchema,
} from "@entipedia/utils";
import { eq, desc, sql, and } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { generateUploadUrl, generateDownloadUrl, generateS3Key, deleteFile as deleteS3File, fileExists, getFileSize } from "@entipedia/core";

// File upload limits
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB per file
const MAX_TOTAL_STORAGE = 10 * 1024 * 1024; // 10MB total per user
const MAX_FILES = 5; // Maximum 5 files per user

export const fileRouter = createTRPCRouter({
  // Get current storage usage for user
  getStorageUsage: protectedProcedure
    .query(async ({ ctx }) => {
      const userId = ctx.session.user.id;

      const [result] = await db
        .select({ totalSize: sql<number>`COALESCE(SUM(${files.size}), 0)` })
        .from(files)
        .where(eq(files.userId, userId));

      const used = result ? Number(result.totalSize) : 0;
      const limit = MAX_TOTAL_STORAGE;
      const remaining = limit - used;

      return {
        used,
        limit,
        remaining,
        percentage: Math.round((used / limit) * 100),
      };
    }),

  // Generate pre-signed upload URL for S3
  // CRITICAL: All validation MUST happen HERE before S3 upload
  generateUploadUrl: protectedProcedure
    .input(z.object({
      filename: z.string(),
      contentType: z.string(),
      size: z.number(),
    }))
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;

      // VALIDATION #1: Check file size BEFORE S3 upload
      if (input.size > MAX_FILE_SIZE) {
        const maxSizeMB = Math.floor(MAX_FILE_SIZE / (1024 * 1024));
        const fileSizeMB = (input.size / (1024 * 1024)).toFixed(2);
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: `File size (${fileSizeMB}MB) exceeds maximum limit of ${maxSizeMB}MB`,
        });
      }

      // Check storage quota
      const [storageResult] = await db
        .select({ totalSize: sql<number>`COALESCE(SUM(${files.size}), 0)` })
        .from(files)
        .where(eq(files.userId, userId));

      const currentUsage = storageResult ? Number(storageResult.totalSize) : 0;
      
      if (currentUsage + input.size > MAX_TOTAL_STORAGE) {
        const remainingMB = Math.floor((MAX_TOTAL_STORAGE - currentUsage) / (1024 * 1024));
        const usedMB = Math.floor(currentUsage / (1024 * 1024));
        const totalMB = Math.floor(MAX_TOTAL_STORAGE / (1024 * 1024));
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: `Storage limit exceeded. You are using ${usedMB}MB of ${totalMB}MB. Only ${remainingMB}MB remaining. Please delete some files before uploading.`,
        });
      }

      // Count current files
      const [fileCount] = await db
        .select({ count: sql<number>`COUNT(*)` })
        .from(files)
        .where(eq(files.userId, userId));

      const currentFileCount = fileCount ? Number(fileCount.count) : 0;
      if (currentFileCount >= 5) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: `Maximum file limit reached. You can only upload up to 5 files. Please delete some files before uploading more.`,
        });
      }

      // Generate unique S3 key
      const s3Key = generateS3Key(userId, input.filename);

      // Generate pre-signed URL
      // EDGE CASE #2 FIX: Reduced expiry to 15 minutes to minimize orphaned files window
      const uploadUrl = await generateUploadUrl({
        key: s3Key,
        contentType: input.contentType,
        expiresIn: 900, // 15 minutes (reduced from 1 hour)
      });

      return {
        uploadUrl,
        key: s3Key,
        expiresIn: 900,
      };
    }),

  // Generate pre-signed download URL for S3
  generateDownloadUrl: protectedProcedure
    .input(z.object({
      fileId: z.string().uuid(),
    }))
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;
      
      // MVP cost control: Download size limit
      const MAX_DOWNLOAD_SIZE = 1 * 1024 * 1024; // 1MB limit for MVP

      // Get file record
      const file = await db.query.files.findFirst({
        where: and(
          eq(files.id, input.fileId),
          eq(files.userId, userId)
        ),
      });

      if (!file) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "File not found or you don't have permission to access it",
        });
      }

      // Enforce download size limit for MVP cost control
      if (file.size > MAX_DOWNLOAD_SIZE) {
        const fileSizeMB = (file.size / (1024 * 1024)).toFixed(2);
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: `Download limit exceeded. This file is ${fileSizeMB}MB. Due to MVP cost control, downloads are limited to 1MB. Please contact support for larger file access.`,
        });
      }

      // Generate download URL
      const downloadUrl = await generateDownloadUrl({
        key: file.key,
        expiresIn: 3600, // 1 hour
      });

      return {
        downloadUrl,
        filename: file.name,
        expiresIn: 3600,
      };
    }),

  // Create a new file record (after S3 upload)
  create: protectedProcedure
    .input(createFileSchema)
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;

      // EDGE CASE #3 FIX: Verify actual uploaded file size matches claimed size
      // This prevents malicious clients from bypassing client-side limits
      let actualSize: number;
      try {
        actualSize = await getFileSize(input.key);
      } catch (error) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Uploaded file not found in storage. Please try again.",
        });
      }

      // Check for size mismatch (allowing 1% tolerance for metadata overhead)
      const tolerance = input.size * 0.01;
      if (Math.abs(actualSize - input.size) > tolerance) {
        // CRITICAL: Size mismatch detected, clean up malicious upload
        try {
          await deleteS3File(input.key);
        } catch (s3Error) {
          console.error("Failed to cleanup mismatched file:", s3Error);
        }
        
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: `File size mismatch detected. Claimed: ${input.size} bytes, Actual: ${actualSize} bytes. Upload rejected for security.`,
        });
      }

      // Use actual size from S3 for all subsequent checks
      const verifiedSize = actualSize;

      // Note: Primary validation now happens in generateUploadUrl
      // This is a fallback check in case of race conditions
      if (verifiedSize > MAX_FILE_SIZE) {
        const maxSizeMB = Math.floor(MAX_FILE_SIZE / (1024 * 1024));
        
        // CRITICAL: If validation fails after S3 upload, clean up orphaned file
        try {
          await deleteS3File(input.key);
        } catch (s3Error) {
          console.error("Failed to cleanup S3 file after validation failure:", s3Error);
        }
        
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: `File size exceeds maximum limit of ${maxSizeMB}MB`,
        });
      }

      // Check total storage limit using verified size
      const [storageResult] = await db
        .select({ totalSize: sql<number>`COALESCE(SUM(${files.size}), 0)` })
        .from(files)
        .where(eq(files.userId, userId));

      const currentUsage = storageResult ? Number(storageResult.totalSize) : 0;
      
      if (currentUsage + verifiedSize > MAX_TOTAL_STORAGE) {
        const remainingMB = Math.floor((MAX_TOTAL_STORAGE - currentUsage) / (1024 * 1024));
        
        // CRITICAL: Clean up orphaned S3 file
        try {
          await deleteS3File(input.key);
        } catch (s3Error) {
          console.error("Failed to cleanup S3 file after storage limit check:", s3Error);
        }
        
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: `Storage limit exceeded. You have ${remainingMB}MB remaining. Please delete some files before uploading.`,
        });
      }

      // Try to create database record with verified size, with S3 cleanup on failure
      let file;
      try {
        const [createdFile] = await db
          .insert(files)
          .values({
            name: input.name,
            description: input.description ?? null,
            type: input.type,
            size: verifiedSize, // Use verified size from S3
            key: input.key,
            userId,
          })
          .returning();
        
        file = createdFile;
      } catch (dbError: any) {
        // CRITICAL: Database insert failed, clean up orphaned S3 file
        try {
          await deleteS3File(input.key);
        } catch (s3Error) {
          console.error("Failed to cleanup S3 file after DB insert failure:", s3Error);
        }
        
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: `Failed to create file record: ${dbError.message}`,
        });
      }

      if (!file) {
        // CRITICAL: No file returned, clean up orphaned S3 file
        try {
          await deleteS3File(input.key);
        } catch (s3Error) {
          console.error("Failed to cleanup S3 file after empty insert result:", s3Error);
        }
        
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to create file record",
        });
      }

      return file;
    }),

  // Get a single file by ID
  get: protectedProcedure
    .input(getFileSchema)
    .query(async ({ input }) => {
      const file = await db.query.files.findFirst({
        where: eq(files.id, input.id),
      });

      if (!file) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "File not found",
        });
      }

      return file;
    }),

  // List all files with pagination
  list: protectedProcedure
    .input(listFilesSchema)
    .query(async ({ ctx, input }) => {
      const { page, limit } = input;
      const offset = (page - 1) * limit;

      const userId = ctx.session.user.id;

      const results = await db.query.files.findMany({
        where: eq(files.userId, userId),
        orderBy: [desc(files.createdAt)],
        limit,
        offset,
      });

      // Validate each file exists in S3 and mark missing files
      const filesWithS3Status = await Promise.all(
        results.map(async (file) => {
          try {
            const existsInS3 = await fileExists(file.key);
            return {
              ...file,
              missingFromS3: !existsInS3,
            };
          } catch (error) {
            // If S3 check fails (network issue, etc.), assume file exists
            console.error(`Failed to check S3 for file ${file.key}:`, error);
            return {
              ...file,
              missingFromS3: false,
            };
          }
        })
      );

      // Get total count for pagination
      const [countResult] = await db
        .select({ count: files.id })
        .from(files)
        .where(eq(files.userId, userId));

      const total = countResult ? Number(countResult.count) : 0;

      return {
        data: filesWithS3Status,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      };
    }),

  // Update file metadata
  update: protectedProcedure
    .input(updateFileSchema)
    .mutation(async ({ input }) => {
      const { id, ...updates } = input;

      // Check if file exists
      const existing = await db.query.files.findFirst({
        where: eq(files.id, id),
      });

      if (!existing) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "File not found",
        });
      }

      const [updated] = await db
        .update(files)
        .set({
          ...updates,
          updatedAt: new Date(),
        })
        .where(eq(files.id, id))
        .returning();

      if (!updated) {
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to update file",
        });
      }

      return updated;
    }),

  // Delete a file
  delete: protectedProcedure
    .input(deleteFileSchema)
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;

      // Check if file exists and belongs to user
      const existing = await db.query.files.findFirst({
        where: and(
          eq(files.id, input.id),
          eq(files.userId, userId)
        ),
      });

      if (!existing) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "File not found or you don't have permission to delete it",
        });
      }

      // Delete from database first
      await db
        .delete(files)
        .where(eq(files.id, input.id));

      // Delete from S3
      try {
        await deleteS3File(existing.key);
      } catch (error) {
        // Log error but don't fail the request since DB record is already deleted
        console.error(`Failed to delete S3 file: ${existing.key}`, error);
      }
      
      return { success: true, key: existing.key };
    }),
});
