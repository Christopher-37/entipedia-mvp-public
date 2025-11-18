"use client";

import { FileUpload } from "@/components/file-upload";
import { trpc } from "@/lib/trpc/client";
import { useState } from "react";
import { ClientOnly } from "@/components/client-only";

function FileUploadPageContent() {
  const [refreshKey, setRefreshKey] = useState(0);
  const { data: files, isLoading } = trpc.file.list.useQuery(
    { page: 1, limit: 10 },
    { enabled: true }
  );

  const { data: storageData } = trpc.file.getStorageUsage.useQuery();
  const deleteFile = trpc.file.delete.useMutation();
  const generateDownloadUrl = trpc.file.generateDownloadUrl.useMutation();
  const utils = trpc.useUtils();

  // Download size limit for MVP cost control
  const MAX_DOWNLOAD_SIZE = 1 * 1024 * 1024; // 1MB

  const handleUploadComplete = () => {
    // Refresh file list after upload
    utils.file.list.invalidate();
    utils.file.getStorageUsage.invalidate();
    setRefreshKey(prev => prev + 1);
  };

  const handleDelete = async (fileId: string, filename: string) => {
    if (!confirm(`Are you sure you want to delete "${filename}"?`)) {
      return;
    }

    try {
      await deleteFile.mutateAsync({ id: fileId });
      utils.file.list.invalidate();
      utils.file.getStorageUsage.invalidate();
      alert("File deleted successfully");
    } catch (error: any) {
      alert(`Failed to delete file: ${error.message}`);
    }
  };

  const handleDownload = async (fileId: string, filename: string, fileSize: number) => {
    // Client-side check for download size limit
    if (fileSize > MAX_DOWNLOAD_SIZE) {
      const fileSizeMB = (fileSize / (1024 * 1024)).toFixed(2);
      alert(
        `⚠️ Download Limit Exceeded\n\n` +
        `This file is ${fileSizeMB}MB.\n\n` +
        `Due to MVP cost control, downloads are limited to 1MB.\n` +
        `Please contact support for larger file access.`
      );
      return;
    }

    try {
      // Generate download URL from server
      const { downloadUrl } = await generateDownloadUrl.mutateAsync({ fileId });
      
      // Trigger download
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = filename;
      link.click();
    } catch (error: any) {
      alert(`Failed to download file: ${error.message}`);
    }
  };

  const handleDeleteAll = async () => {
    if (!files || !files.data || files.data.length === 0) {
      alert("No files to delete");
      return;
    }

    const fileCount = files.data.length;

    if (!confirm(
      `⚠️ Delete All Files?\n\n` +
      `This will permanently delete all ${fileCount} file${fileCount !== 1 ? 's' : ''} from your storage and S3 bucket.\n\n` +
      `This action cannot be undone. Are you sure?`
    )) {
      return;
    }

    try {
      // Delete all files sequentially
      let deletedCount = 0;
      let failedCount = 0;

      for (const file of files.data) {
        try {
          await deleteFile.mutateAsync({ id: file.id });
          deletedCount++;
        } catch (error) {
          failedCount++;
          console.error(`Failed to delete ${file.name}:`, error);
        }
      }

      utils.file.list.invalidate();
      utils.file.getStorageUsage.invalidate();

      if (failedCount === 0) {
        alert(`✅ Successfully deleted all ${deletedCount} file${deletedCount !== 1 ? 's' : ''}!`);
      } else {
        alert(
          `⚠️ Deletion completed with errors:\n\n` +
          `✅ Deleted: ${deletedCount} file${deletedCount !== 1 ? 's' : ''}\n` +
          `❌ Failed: ${failedCount} file${failedCount !== 1 ? 's' : ''}\n\n` +
          `Check console for error details.`
        );
      }
    } catch (error: any) {
      alert(`Failed to delete files: ${error.message}`);
    }
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  };

  const formatDate = (date: Date): string => {
    return new Date(date).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  return (
    <div className="min-h-screen bg-gray-50 p-8">
      <div className="max-w-4xl mx-auto space-y-8">
        {/* Header */}
        <div>
          <h1 className="text-3xl font-bold text-gray-900">File Upload</h1>
          <p className="text-gray-600 mt-2">
            Upload and manage your files securely with AWS S3
          </p>
        </div>

        {/* Upload Component */}
        <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">
            Upload Files
          </h2>
          <FileUpload 
            key={refreshKey} 
            onUploadComplete={handleUploadComplete}
            currentFileCount={files?.data.length || 0}
          />
        </div>

        {/* Files List */}
        <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
          <div className="flex justify-between items-center mb-4">
            <div>
              <h2 className="text-xl font-semibold text-gray-900">Your Files</h2>
              {storageData && (
                <p className="text-sm text-gray-600 mt-1">
                  {files?.data.length || 0} of 5 files used
                </p>
              )}
            </div>
            
            {/* Delete All Button */}
            {files && files.data.length > 0 && (
              <button
                onClick={handleDeleteAll}
                disabled={deleteFile.isPending}
                className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
              >
                <svg 
                  className="w-4 h-4" 
                  fill="none" 
                  stroke="currentColor" 
                  viewBox="0 0 24 24"
                >
                  <path 
                    strokeLinecap="round" 
                    strokeLinejoin="round" 
                    strokeWidth={2} 
                    d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" 
                  />
                </svg>
                <span className="font-medium">Delete All</span>
              </button>
            )}
          </div>

          {isLoading && (
            <div className="text-center py-8">
              <p className="text-gray-500">Loading files...</p>
            </div>
          )}

          {!isLoading && (!files || files.data.length === 0) && (
            <div className="text-center py-8">
              <svg
                className="w-16 h-16 text-gray-300 mx-auto mb-4"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z"
                />
              </svg>
              <p className="text-gray-500">No files uploaded yet</p>
              <p className="text-sm text-gray-400 mt-1">
                Upload your first file using the form above
              </p>
            </div>
          )}

          {!isLoading && files && files.data.length > 0 && (
            <div className="space-y-3">
              {files.data.map((file) => (
                <div
                  key={file.id}
                  className={`flex items-center justify-between p-4 border rounded-lg transition-colors ${
                    file.missingFromS3
                      ? "border-orange-300 bg-orange-50"
                      : "border-gray-200 hover:border-gray-300"
                  }`}
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center space-x-3">
                      {/* File Icon */}
                      <div className="flex-shrink-0">
                        {file.type.startsWith("image/") ? (
                          <svg
                            className="w-8 h-8 text-blue-500"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                            />
                          </svg>
                        ) : file.type.includes("pdf") ? (
                          <svg
                            className="w-8 h-8 text-red-500"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z"
                            />
                          </svg>
                        ) : (
                          <svg
                            className="w-8 h-8 text-gray-500"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                            />
                          </svg>
                        )}
                      </div>

                      {/* File Info */}
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-900 truncate">
                          {file.name}
                        </p>
                        <div className="flex items-center space-x-2 text-xs text-gray-500">
                          <span>{formatFileSize(file.size)}</span>
                          <span>•</span>
                          <span suppressHydrationWarning>{formatDate(file.createdAt)}</span>
                        </div>
                        {file.description && (
                          <p className="text-xs text-gray-600 mt-1 truncate">
                            {file.description}
                          </p>
                        )}
                        {file.missingFromS3 && (
                          <div className="flex items-center gap-1.5 mt-2 text-xs text-orange-700">
                            <svg className="w-4 h-4 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                              <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                            </svg>
                            <span className="font-medium">File unavailable in storage - may have been deleted or moved externally</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center space-x-2 ml-4">
                    {/* Download Button */}
                    <button
                      onClick={() => handleDownload(file.id, file.name, file.size)}
                      disabled={file.size > MAX_DOWNLOAD_SIZE || file.missingFromS3 || generateDownloadUrl.isPending}
                      className={`group relative px-3 py-1 text-sm rounded transition-colors flex items-center gap-1 ${
                        file.size > MAX_DOWNLOAD_SIZE || file.missingFromS3
                          ? "text-gray-400 bg-gray-100 cursor-not-allowed"
                          : "text-blue-600 hover:text-blue-700 hover:bg-blue-50"
                      } disabled:opacity-50`}
                      title={
                        file.missingFromS3 
                          ? "File not found in storage"
                          : file.size > MAX_DOWNLOAD_SIZE 
                          ? `Download limited to 1MB (file is ${(file.size / (1024 * 1024)).toFixed(2)}MB)` 
                          : "Download file"
                      }
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                      </svg>
                      {generateDownloadUrl.isPending ? "Loading..." : "Download"}
                      {(file.size > MAX_DOWNLOAD_SIZE || file.missingFromS3) && (
                        <svg className="w-3 h-3 text-orange-500" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                        </svg>
                      )}
                    </button>

                    {/* Delete Button */}
                    <button
                      onClick={() => handleDelete(file.id, file.name)}
                      disabled={deleteFile.isPending}
                      className="px-3 py-1 text-sm text-red-600 hover:text-red-700 hover:bg-red-50 rounded transition-colors disabled:opacity-50"
                    >
                      {deleteFile.isPending ? "Deleting..." : "Delete"}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Info Box */}
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
          <div className="flex">
            <div className="flex-shrink-0">
              <svg
                className="w-5 h-5 text-blue-600"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
            </div>
            <div className="ml-3 flex-1">
              <h3 className="text-sm font-medium text-blue-800">
                Upload Constraints
              </h3>
              <div className="mt-2 text-sm text-blue-700">
                <ul className="list-disc list-inside space-y-1">
                  <li>Maximum file size: 80MB per file (testing limit)</li>
                  <li>Maximum files: 5 files total</li>
                  <li>Total storage: 100MB per user</li>
                  <li>Supported formats: Images, PDFs, Documents, Spreadsheets, Audio (MP3, WAV, OGG)</li>
                  <li className="text-orange-700 font-medium">⚠️ File downloads limited to 1MB (MVP cost control)</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function FileUploadPage() {
  return (
    <ClientOnly
      fallback={
        <div className="flex items-center justify-center min-h-screen">
          <div className="text-[#6D6D6D]">Loading...</div>
        </div>
      }
    >
      <FileUploadPageContent />
    </ClientOnly>
  );
}
