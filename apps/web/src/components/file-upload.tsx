"use client";

import { useState, useRef, useCallback, useMemo } from "react";
import { trpc } from "@/lib/trpc/client";

// Production limits: 5MB per file, 10MB total storage
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB
const MAX_FILES = 5;
const ALLOWED_FILE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "text/plain",
  "text/csv",
  "audio/mpeg", // .mp3 files 
  "audio/wav",
  "audio/ogg",
];

interface FileUploadProps {
  onUploadComplete?: () => void;
  currentFileCount?: number; // Number of files already uploaded
}

interface UploadingFile {
  file: File;
  progress: number;
  status: "pending" | "uploading" | "success" | "error";
  error?: string;
}

export function FileUpload({ onUploadComplete, currentFileCount = 0 }: FileUploadProps) {
  const [uploadingFiles, setUploadingFiles] = useState<UploadingFile[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { data: storageData } = trpc.file.getStorageUsage.useQuery();
  const generateUploadUrl = trpc.file.generateUploadUrl.useMutation();
  const createFileRecord = trpc.file.create.useMutation();

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  };

  const validateFile = (file: File): string | null => {
    // Check file size
    if (file.size > MAX_FILE_SIZE) {
      const maxSizeMB = Math.floor(MAX_FILE_SIZE / (1024 * 1024));
      return `File "${file.name}" exceeds ${maxSizeMB}MB limit`;
    }

    // Check file type
    if (!ALLOWED_FILE_TYPES.includes(file.type)) {
      return `File type "${file.type}" is not allowed`;
    }

    return null;
  };

  // Memoized file count calculations (DRY principle - used in multiple places)
  const fileCountStats = useMemo(() => {
    // Only count currently uploading files (not successful ones that will be removed)
    const activeUploads = uploadingFiles.filter(f => f.status === "uploading" || f.status === "pending").length;
    const totalFiles = currentFileCount + activeUploads;
    const isAtMaxFiles = totalFiles >= MAX_FILES;
    const remainingFileSlots = MAX_FILES - totalFiles;
    
    return {
      activeUploads,
      totalFiles,
      isAtMaxFiles,
      remainingFileSlots
    };
  }, [uploadingFiles, currentFileCount]);

  const uploadFile = useCallback(async (file: File) => {
    try {
      // Step 1: Get pre-signed upload URL
      const { uploadUrl, key } = await generateUploadUrl.mutateAsync({
        filename: file.name,
        contentType: file.type,
        size: file.size,
      });

      // Step 2: Upload to S3 with progress tracking
      // Industry standard: Create XHR and attach ALL listeners BEFORE open()
      await new Promise<void>((resolve, reject) => {
        const xhr = new XMLHttpRequest();

        // Set initial uploading state - match by file reference, not index
        setUploadingFiles((prev) =>
          prev.map((f) =>
            f.file === file ? { ...f, status: "uploading" as const, progress: 0 } : f
          )
        );

        // Attach upload progress listener FIRST (before open)
        xhr.upload.addEventListener("progress", (event) => {
          if (event.lengthComputable) {
            const progress = Math.round((event.loaded / event.total) * 100);
            console.log(`Upload progress: ${progress}%`); // Debug log
            // CRITICAL FIX: Match by file reference, not stale index
            setUploadingFiles((prev) =>
              prev.map((f) =>
                f.file === file ? { ...f, progress, status: "uploading" as const } : f
              )
            );
          }
        });

        // Attach completion handlers
        xhr.addEventListener("load", () => {
          if (xhr.status === 200) {
            resolve();
          } else {
            reject(new Error(`Upload failed with status ${xhr.status}`));
          }
        });

        xhr.addEventListener("error", () => {
          reject(new Error("Network error during upload"));
        });

        xhr.addEventListener("abort", () => {
          reject(new Error("Upload aborted"));
        });

        // NOW open connection and send (after all listeners attached)
        xhr.open("PUT", uploadUrl);
        xhr.setRequestHeader("Content-Type", file.type);
        xhr.send(file);
      });

      // Step 3: Create file record in database
      await createFileRecord.mutateAsync({
        name: file.name,
        type: file.type,
        size: file.size,
        key,
      });

      // Update status to success - match by file reference
      setUploadingFiles((prev) =>
        prev.map((f) =>
          f.file === file
            ? { ...f, status: "success" as const, progress: 100 }
            : f
        )
      );

      // Call onUploadComplete callback
      if (onUploadComplete) {
        onUploadComplete();
      }

      // Remove successful upload from list after 2 seconds with animation
      setTimeout(() => {
        setUploadingFiles((prev) => prev.filter((f) => f.file !== file));
      }, 2000);
    } catch (error: any) {
      // Parse error message (handle JSON stringified errors from tRPC)
      let errorMessage = "Upload failed";
      try {
        // tRPC errors might come as JSON strings
        if (typeof error.message === 'string') {
          // Try to extract the actual message from tRPC error format
          const match = error.message.match(/"message":\s*"([^"]+)"/);
          if (match) {
            errorMessage = match[1];
          } else {
            errorMessage = error.message;
          }
        }
      } catch {
        errorMessage = error.message || "Upload failed";
      }

      // Update status to error with clean message - match by file reference
      setUploadingFiles((prev) =>
        prev.map((f) =>
          f.file === file
            ? {
                ...f,
                status: "error" as const,
                error: errorMessage,
              }
            : f
        )
      );
    }
  }, [generateUploadUrl, createFileRecord, onUploadComplete]);

  const handleFiles = useCallback(
    (files: FileList | null) => {
      if (!files || files.length === 0) return;

      const fileArray = Array.from(files);

      // Validate total number of files (existing + successful uploads + new files)
      const { totalFiles } = fileCountStats;
      
      if (totalFiles + fileArray.length > MAX_FILES) {
        const remaining = MAX_FILES - totalFiles;
        if (remaining <= 0) {
          alert(`Maximum file limit reached (${MAX_FILES} files). Please delete some files before uploading more.`);
        } else {
          alert(`You can only upload ${remaining} more file${remaining !== 1 ? 's' : ''}. You have ${totalFiles} file${totalFiles !== 1 ? 's' : ''} already.`);
        }
        return;
      }

      // Validate each file
      const validFiles: File[] = [];
      const errors: string[] = [];

      for (const file of fileArray) {
        const error = validateFile(file);
        if (error) {
          errors.push(error);
        } else {
          validFiles.push(file);
        }
      }

      if (errors.length > 0) {
        alert(errors.join("\n"));
      }

      if (validFiles.length === 0) return;

      // Check storage quota before uploading
      if (storageData) {
        const totalNewSize = validFiles.reduce((sum, file) => sum + file.size, 0);
        if (storageData.used + totalNewSize > storageData.limit) {
          const remainingMB = (storageData.remaining / (1024 * 1024)).toFixed(2);
          const neededMB = (totalNewSize / (1024 * 1024)).toFixed(2);
          const totalMB = (storageData.limit / (1024 * 1024)).toFixed(0);
          alert(
            `Storage limit exceeded!\n\n` +
            `You need ${neededMB}MB but only have ${remainingMB}MB remaining.\n` +
            `Total limit: ${totalMB}MB\n\n` +
            `Please delete some files before uploading.`
          );
          return;
        }
      }

      // Add files to uploading list
      const newFiles: UploadingFile[] = validFiles.map((file) => ({
        file,
        progress: 0,
        status: "pending",
      }));

      setUploadingFiles((prev) => [...prev, ...newFiles]);

      // Start uploading each file
      validFiles.forEach((file) => uploadFile(file));
    },
    [uploadFile, storageData, fileCountStats]
  );

  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    const files = e.dataTransfer.files;
    handleFiles(files);
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    handleFiles(e.target.files);
    // Reset input so same file can trigger onChange again
    e.target.value = '';
  };

  const handleRemoveFile = (index: number) => {
    setUploadingFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleRetryUpload = (index: number) => {
    const uploadingFile = uploadingFiles[index];
    if (!uploadingFile) return;

    // Reset the file status to pending and clear error
    setUploadingFiles((prev) =>
      prev.map((f, i) =>
        i === index
          ? { ...f, status: "pending" as const, progress: 0, error: undefined }
          : f
      )
    );

    // Retry the upload
    uploadFile(uploadingFile.file);
  };

  const handleBrowseClick = () => {
    fileInputRef.current?.click();
  };

  // Destructure memoized file count stats for use in render
  const { isAtMaxFiles, remainingFileSlots } = fileCountStats;

  return (
    <div className="space-y-6">
      {/* Storage Usage */}
      {storageData && (
        <div className="bg-white p-4 rounded-lg border border-gray-200">
          <div className="flex justify-between items-center mb-2">
            <span className="text-sm font-medium text-gray-700">
              Storage Used
            </span>
            <span className="text-sm text-gray-600">
              {formatFileSize(storageData.used)} of{" "}
              {formatFileSize(storageData.limit)}
            </span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-2">
            <div
              className={`h-2 rounded-full transition-all ${
                storageData.percentage > 90
                  ? "bg-red-600"
                  : storageData.percentage > 70
                  ? "bg-yellow-500"
                  : "bg-blue-600"
              }`}
              style={{ width: `${storageData.percentage}%` }}
            />
          </div>
          <p className="text-xs text-gray-500 mt-1">
            {formatFileSize(storageData.remaining)} remaining
          </p>
        </div>
      )}

      {/* File Limit Warning */}
      {isAtMaxFiles && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
          <div className="flex items-start">
            <svg className="w-5 h-5 text-yellow-600 mt-0.5 mr-3 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
            <div className="flex-1">
              <h3 className="text-sm font-medium text-yellow-800">Maximum File Limit Reached</h3>
              <p className="text-sm text-yellow-700 mt-1">
                You have reached the maximum of {MAX_FILES} files. Please delete some files before uploading more.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Upload Area */}
      <div
        className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors ${
          isAtMaxFiles
            ? "border-gray-200 bg-gray-50 opacity-60 cursor-not-allowed"
            : isDragging
            ? "border-blue-500 bg-blue-50"
            : "border-gray-300 hover:border-gray-400 cursor-pointer"
        }`}
        onDragEnter={!isAtMaxFiles ? handleDragEnter : undefined}
        onDragLeave={!isAtMaxFiles ? handleDragLeave : undefined}
        onDragOver={!isAtMaxFiles ? handleDragOver : undefined}
        onDrop={!isAtMaxFiles ? handleDrop : undefined}
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept={ALLOWED_FILE_TYPES.join(",")}
          onChange={handleFileInputChange}
          disabled={isAtMaxFiles}
          className="hidden"
        />

        <div className="space-y-4">
          <div className="flex justify-center">
            <svg
              className="w-12 h-12 text-gray-400"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
              />
            </svg>
          </div>

          <div>
            <p className={`text-lg font-medium ${
              isAtMaxFiles ? "text-gray-400" : "text-gray-700"
            }`}>
              {isAtMaxFiles ? "Upload Disabled" : "Drag and drop files here"}
            </p>
            {!isAtMaxFiles && <p className="text-sm text-gray-500 mt-1">or</p>}
            <button
              onClick={handleBrowseClick}
              disabled={isAtMaxFiles}
              className={`mt-2 px-4 py-2 rounded-md transition-colors ${
                isAtMaxFiles
                  ? "bg-gray-300 text-gray-500 cursor-not-allowed"
                  : "bg-blue-600 text-white hover:bg-blue-700"
              }`}
            >
              {isAtMaxFiles ? "File Limit Reached" : "Browse Files"}
            </button>
          </div>

          <div className="text-xs text-gray-500">
            <p>Maximum file size: 5MB per file, 10MB total</p>
            <p>Maximum files: {MAX_FILES} {!isAtMaxFiles && remainingFileSlots > 0 && `(${remainingFileSlots} remaining)`}</p>
            <p>Allowed types: Images, PDFs, Documents, Spreadsheets, Audio</p>
          </div>
        </div>
      </div>

      {/* Uploading Files List */}
      {uploadingFiles.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-sm font-medium text-gray-700">
            Uploading Files ({uploadingFiles.length})
          </h3>
          {uploadingFiles.map((uploadingFile, index) => (
            <div
              key={index}
              className={`p-4 rounded-lg border transition-all duration-500 ease-in-out ${
                uploadingFile.status === "success"
                  ? "opacity-0 translate-y-[-20px]"
                  : "opacity-100 translate-y-0"
              } ${
                uploadingFile.status === "error"
                  ? "bg-red-50 border-red-300"
                  : "bg-white border-gray-200"
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-900 truncate">
                    {uploadingFile.file.name}
                  </p>
                  <p className="text-xs text-gray-500">
                    {formatFileSize(uploadingFile.file.size)}
                  </p>
                </div>

                {uploadingFile.status === "success" && (
                  <span className="flex items-center gap-1 text-green-600 text-sm font-medium">
                    <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                    </svg>
                    Complete
                  </span>
                )}

                {uploadingFile.status === "error" && (
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleRetryUpload(index)}
                      className="flex items-center gap-1 px-2 py-1 text-xs text-blue-600 hover:text-blue-700 hover:bg-blue-100 rounded transition-colors"
                      title="Retry upload"
                    >
                      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                      </svg>
                      Retry
                    </button>
                    <button
                      onClick={() => handleRemoveFile(index)}
                      className="flex items-center gap-1 px-2 py-1 text-xs text-red-600 hover:text-red-700 hover:bg-red-100 rounded transition-colors"
                      title="Remove from list"
                    >
                      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                      Cancel
                    </button>
                  </div>
                )}
              </div>

              {(uploadingFile.status === "pending" ||
                uploadingFile.status === "uploading") && (
                <div className="space-y-1">
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div
                      className="bg-blue-600 h-2 rounded-full transition-all"
                      style={{ width: `${uploadingFile.progress}%` }}
                    />
                  </div>
                  <p className="text-xs text-gray-500">
                    {uploadingFile.progress}%
                  </p>
                </div>
              )}

              {uploadingFile.status === "error" && uploadingFile.error && (
                <div className="mt-2 p-2 bg-red-100 border border-red-300 rounded">
                  <div className="flex items-start gap-2">
                    <svg className="w-4 h-4 text-red-600 mt-0.5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                    </svg>
                    <div className="flex-1">
                      <p className="text-xs font-medium text-red-800">Upload Failed</p>
                      <p className="text-xs text-red-700 mt-0.5">{uploadingFile.error}</p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
