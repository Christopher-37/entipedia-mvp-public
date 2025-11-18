export interface File {
  id: string;
  name: string;
  description: string | null;
  type: string; // MIME type
  size: number; // In bytes
  key: string; // S3 object key
  url: string | null; // Public URL if applicable
  createdAt: Date;
  updatedAt: Date;
  userId: string;
}

export type CreateFileInput = Pick<File, "name" | "description" | "type" | "size" | "key">;

export type UpdateFileInput = Partial<Pick<File, "name" | "description">> & {
  id: string;
};
