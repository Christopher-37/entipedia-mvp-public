import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand, HeadObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

// S3 Configuration
const S3_CONFIG = {
  region: process.env.AWS_S3_REGION || "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_S3_ACCESS_KEY_ID || "",
    secretAccessKey: process.env.AWS_S3_SECRET_ACCESS_KEY || "",
  },
};

const S3_BUCKET = process.env.AWS_S3_BUCKET_NAME || "entipedia-files";

// Initialize S3 client
let s3Client: S3Client | null = null;

function getS3Client(): S3Client {
  if (!s3Client) {
    if (!process.env.AWS_S3_ACCESS_KEY_ID || !process.env.AWS_S3_SECRET_ACCESS_KEY) {
      throw new Error("AWS S3 credentials not configured. Please set AWS_S3_ACCESS_KEY_ID and AWS_S3_SECRET_ACCESS_KEY");
    }
    s3Client = new S3Client(S3_CONFIG);
  }
  return s3Client;
}

export interface UploadUrlOptions {
  key: string;
  contentType: string;
  expiresIn?: number; // seconds, default 3600 (1 hour)
}

export interface DownloadUrlOptions {
  key: string;
  expiresIn?: number; // seconds, default 3600 (1 hour)
}

/**
 * Generate a pre-signed URL for uploading a file to S3
 * This allows the client to upload directly to S3 without exposing credentials
 */
export async function generateUploadUrl(options: UploadUrlOptions): Promise<string> {
  const { key, contentType, expiresIn = 3600 } = options;

  const command = new PutObjectCommand({
    Bucket: S3_BUCKET,
    Key: key,
    ContentType: contentType,
  });

  const client = getS3Client();
  const url = await getSignedUrl(client, command, { expiresIn });

  return url;
}

/**
 * Generate a pre-signed URL for downloading a file from S3
 */
export async function generateDownloadUrl(options: DownloadUrlOptions): Promise<string> {
  const { key, expiresIn = 3600 } = options;

  const command = new HeadObjectCommand({
    Bucket: S3_BUCKET,
    Key: key,
  });

  const client = getS3Client();
  
  // First check if the file exists
  try {
    await client.send(command);
  } catch (error: any) {
    if (error.name === "NotFound") {
      const filename = extractFilenameFromKey(key);
      throw new Error(
        `File "${filename}" was not found in storage. It may have been deleted or moved. Please contact support if you need assistance.`
      );
    }
    throw error;
  }

  // Generate download URL
  const filename = extractFilenameFromKey(key);
  const downloadCommand = new GetObjectCommand({
    Bucket: S3_BUCKET,
    Key: key,
    ResponseContentDisposition: `attachment; filename="${filename}"`,
  });

  const url = await getSignedUrl(client, downloadCommand, { expiresIn });
  return url;
}

/**
 * Delete a file from S3
 */
export async function deleteFile(key: string): Promise<void> {
  const command = new DeleteObjectCommand({
    Bucket: S3_BUCKET,
    Key: key,
  });

  const client = getS3Client();
  await client.send(command);
}

/**
 * Check if a file exists in S3
 */
export async function fileExists(key: string): Promise<boolean> {
  const command = new HeadObjectCommand({
    Bucket: S3_BUCKET,
    Key: key,
  });

  const client = getS3Client();
  
  try {
    await client.send(command);
    return true;
  } catch (error: any) {
    if (error.name === "NotFound") {
      return false;
    }
    throw error;
  }
}

/**
 * Get the actual size of a file in S3
 * Used to verify uploaded file size matches claimed size
 */
export async function getFileSize(key: string): Promise<number> {
  const command = new HeadObjectCommand({
    Bucket: S3_BUCKET,
    Key: key,
  });

  const client = getS3Client();
  
  try {
    const response = await client.send(command);
    return response.ContentLength || 0;
  } catch (error: any) {
    if (error.name === "NotFound") {
      throw new Error(`File not found: ${key}`);
    }
    throw error;
  }
}

/**
 * Generate a unique S3 key for a file
 * Format: userId/timestamp-randomId-filename
 */
export function generateS3Key(userId: string, filename: string): string {
  const timestamp = Date.now();
  const randomId = Math.random().toString(36).substring(2, 15);
  const sanitizedFilename = filename.replace(/[^a-zA-Z0-9.-]/g, "_");
  
  return `${userId}/${timestamp}-${randomId}-${sanitizedFilename}`;
}

/**
 * Extract the original filename from an S3 key
 */
export function extractFilenameFromKey(key: string): string {
  const parts = key.split("/");
  const lastPart = parts[parts.length - 1];
  
  if (!lastPart) {
    return key; // Fallback to full key if splitting fails
  }
  
  // Remove timestamp and random ID prefix
  const match = lastPart.match(/^\d+-[a-z0-9]+-(.+)$/);
  return match?.[1] || lastPart;
}
