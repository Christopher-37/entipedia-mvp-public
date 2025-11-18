"use client";

import { useState } from "react";
import { trpc } from "@/lib/trpc/client";
import { useToast } from "@/components/toast";
import Link from "next/link";
import { ArrowLeft, Download, Trash2, FileText, LayoutGrid, List, Plus, Upload, File, Image as ImageIcon, FileArchive, X } from "lucide-react";
import { ClientOnly } from "@/components/client-only";

type ViewMode = "cards" | "table";

function FilesPageContent() {
  const { showToast } = useToast();
  const [viewMode, setViewMode] = useState<ViewMode>("cards");
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploadData, setUploadData] = useState({ name: "", description: "" });
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  
  const utils = trpc.useUtils();
  const { data: filesData, isLoading } = trpc.file.list.useQuery({ page: 1, limit: 50 });
  const { data: storageData } = trpc.file.getStorageUsage.useQuery();
  
  const generateUploadUrl = trpc.file.generateUploadUrl.useMutation();
  const createFile = trpc.file.create.useMutation();
  
  const deleteFile = trpc.file.delete.useMutation({
    onSuccess: () => {
      utils.file.list.invalidate();
      utils.file.getStorageUsage.invalidate();
      showToast("success", "File deleted successfully");
    },
    onError: (error) => {
      showToast("error", error.message || "Failed to delete file");
    },
  });

  const generateDownloadUrl = trpc.file.generateDownloadUrl.useMutation();

  const downloadSizeLimit = 1024 * 1024; // 1MB

  const handleDownload = async (fileId: string, fileName: string, fileSize: number) => {
    if (fileSize > downloadSizeLimit) {
      showToast("error", "File size exceeds the download limit of 1MB");
      return;
    }
    try {
      const result = await generateDownloadUrl.mutateAsync({ fileId });
      const link = document.createElement('a');
      link.href = result.downloadUrl;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      showToast("success", `Downloading ${fileName}`);
    } catch (error: any) {
      console.error('Download failed:', error);
      showToast("error", error.message || "Failed to download file. Please try again.");
    }
  };

  const handleDelete = (fileId: string, fileName: string) => {
    if (confirm(`Are you sure you want to delete "${fileName}"?`)) {
      deleteFile.mutate({ id: fileId });
    }
  };

  const handleDeleteAll = () => {
    const files = filesData?.data || [];
    if (files.length === 0) return;
    
    if (confirm(`Are you sure you want to delete all ${files.length} files? This action cannot be undone.`)) {
      files.forEach(file => deleteFile.mutate({ id: file.id }));
    }
  };

  const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      
      // Validate file size immediately
      if (file.size > MAX_FILE_SIZE) {
        showToast("error", `File size (${formatFileSize(file.size)}) exceeds maximum limit of 5MB`);
        e.target.value = ''; // Clear the input
        return;
      }
      
      setSelectedFile(file);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      
      // Validate file size immediately
      if (file.size > MAX_FILE_SIZE) {
        showToast("error", `File size (${formatFileSize(file.size)}) exceeds maximum limit of 5MB`);
        return;
      }
      
      setSelectedFile(file);
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleUpload = async () => {
    if (!selectedFile) {
      showToast("error", "Please select a file");
      return;
    }

    setIsUploading(true);

    try {
      // Get presigned URL
      const { uploadUrl, key } = await generateUploadUrl.mutateAsync({
        filename: selectedFile.name,
        size: selectedFile.size,
        contentType: selectedFile.type,
      });

      // Upload to S3
      const uploadResponse = await fetch(uploadUrl, {
        method: "PUT",
        body: selectedFile,
        headers: {
          "Content-Type": selectedFile.type,
        },
      });

      if (!uploadResponse.ok) {
        throw new Error("Upload failed");
      }

      // Create file record
      await createFile.mutateAsync({
        name: uploadData.name || selectedFile.name,
        description: uploadData.description || null,
        key,
        size: selectedFile.size,
        type: selectedFile.type,
      });

      showToast("success", "File uploaded successfully");
      utils.file.list.invalidate();
      utils.file.getStorageUsage.invalidate();
      
      // Reset
      setShowUploadModal(false);
      setUploadData({ name: "", description: "" });
      setSelectedFile(null);
    } catch (error: any) {
      console.error("Upload error:", error);
      showToast("error", error.message || "Failed to upload file");
    } finally {
      setIsUploading(false);
    }
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  };

  const formatDate = (date: Date | string) => {
    return new Date(date).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const getFileIcon = (fileName: string, contentType: string) => {
    const ext = fileName.split('.').pop()?.toLowerCase();
    
    if (contentType.startsWith('image/') || ['jpg', 'jpeg', 'png', 'gif', 'svg', 'webp'].includes(ext || '')) {
      return ImageIcon;
    }
    if (['zip', 'rar', '7z', 'tar', 'gz'].includes(ext || '')) {
      return FileArchive;
    }
    if (['pdf', 'doc', 'docx', 'txt'].includes(ext || '')) {
      return FileText;
    }
    return File;
  };

  const getFileColor = (fileName: string, contentType: string) => {
    const ext = fileName.split('.').pop()?.toLowerCase();
    
    if (contentType.startsWith('image/') || ['jpg', 'jpeg', 'png', 'gif', 'svg', 'webp'].includes(ext || '')) {
      return 'bg-[#F5C400]';
    }
    if (['zip', 'rar', '7z', 'tar', 'gz'].includes(ext || '')) {
      return 'bg-[#1A1A1A]';
    }
    if (ext === 'pdf') {
      return 'bg-[#FF6B6B]';
    }
    if (['doc', 'docx', 'txt'].includes(ext || '')) {
      return 'bg-[#2FB7A3]';
    }
    return 'bg-[#6D6D6D]';
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-[#6D6D6D]">Loading files...</div>
      </div>
    );
  }

  const files = filesData?.data || [];
  const currentFileCount = files.length;

  return (
    <div className="flex-1 overflow-auto bg-[#F9FAFB]">
      <div className="p-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <Link
            href="/"
            className="flex items-center gap-2 text-[#6D6D6D] hover:text-[#1A1A1A] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="text-sm">Back to Index</span>
          </Link>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1 bg-white rounded-xl border border-gray-200 p-1">
              <button
                onClick={() => setViewMode('cards')}
                className={`p-2 rounded-lg transition-colors ${
                  viewMode === 'cards'
                    ? 'bg-[#F5C400] text-[#1A1A1A]'
                    : 'text-[#6D6D6D] hover:bg-gray-50'
                }`}
                title="Card view"
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode('table')}
                className={`p-2 rounded-lg transition-colors ${
                  viewMode === 'table'
                    ? 'bg-[#F5C400] text-[#1A1A1A]'
                    : 'text-[#6D6D6D] hover:bg-gray-50'
                }`}
                title="Table view"
              >
                <List className="w-4 h-4" />
              </button>
            </div>
            {files.length > 0 && (
              <button
                onClick={handleDeleteAll}
                disabled={deleteFile.isPending}
                className="flex items-center gap-2 px-4 py-2 rounded-xl border border-gray-200 text-red-600 hover:bg-red-50 transition-colors disabled:opacity-50"
              >
                <Trash2 className="w-4 h-4" />
                Delete All
              </button>
            )}
            <button
              onClick={() => setShowUploadModal(true)}
              className="flex items-center gap-2 bg-[#F5C400] text-[#1A1A1A] px-4 py-2 rounded-xl font-semibold hover:bg-[#E5B700] transition-colors"
            >
              <Plus className="w-4 h-4" />
              Upload File
            </button>
          </div>
        </div>

        {/* Storage Metrics Display */}
        {storageData && (
          <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200 mb-8">
            <div className="space-y-6">
              {/* Storage Usage (MB) */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-sm font-semibold text-[#1A1A1A]">Storage Usage</h3>
                  <span className="text-sm font-medium text-[#6D6D6D]">
                    {formatFileSize(storageData.used)} / {formatFileSize(storageData.limit)}
                  </span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div 
                    className="bg-[#F5C400] h-2 rounded-full transition-all"
                    style={{ width: `${Math.min((storageData.used / storageData.limit) * 100, 100)}%` }}
                  />
                </div>
                <p className="text-xs text-[#6D6D6D] mt-1">
                  {storageData.remaining > 0 
                    ? `${formatFileSize(storageData.remaining)} remaining` 
                    : 'Storage limit reached'}
                </p>
              </div>

              {/* File Count */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-sm font-semibold text-[#1A1A1A]">Files Used</h3>
                  <span className="text-sm font-medium text-[#6D6D6D]">
                    {currentFileCount} / 5 files
                  </span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div 
                    className="bg-[#3B82F6] h-2 rounded-full transition-all"
                    style={{ width: `${(currentFileCount / 5) * 100}%` }}
                  />
                </div>
                <p className="text-xs text-[#6D6D6D] mt-1">
                  {currentFileCount < 5 
                    ? `${5 - currentFileCount} file slot${5 - currentFileCount === 1 ? '' : 's'} remaining` 
                    : 'Maximum files reached'}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Upload Constraints Info */}
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 mb-6">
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
                  <li>Maximum file size: 5MB per file</li>
                  <li>Maximum files: 5 files total</li>
                  <li>Total storage: 10MB per user</li>
                  <li>Supported formats: Images, PDFs, Documents, Spreadsheets</li>
                  <li className="text-orange-700 font-medium">⚠️ File downloads limited to 1MB (MVP cost control)</li>
                </ul>
              </div>
            </div>
          </div>
        </div>

        {/* Files List */}
        {files.length === 0 ? (
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-12 text-center">
            <FileText className="w-16 h-16 mx-auto mb-4 text-gray-300" />
            <h3 className="text-lg font-semibold text-[#1A1A1A] mb-2">No files yet</h3>
            <p className="text-[#6D6D6D] mb-4">Upload your first file to get started</p>
            <button
              onClick={() => setShowUploadModal(true)}
              className="flex items-center gap-2 bg-[#F5C400] text-[#1A1A1A] px-4 py-2 rounded-xl font-semibold hover:bg-[#E5B700] transition-colors mx-auto"
            >
              <Plus className="w-4 h-4" />
              Upload File
            </button>
          </div>
        ) : viewMode === 'table' ? (
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-[#F9FAFB] border-b border-gray-200">
                  <tr>
                    <th className="text-left text-xs font-semibold text-[#6D6D6D] px-6 py-3">Name</th>
                    <th className="text-left text-xs font-semibold text-[#6D6D6D] px-6 py-3">Description</th>
                    <th className="text-left text-xs font-semibold text-[#6D6D6D] px-6 py-3">Size</th>
                    <th className="text-left text-xs font-semibold text-[#6D6D6D] px-6 py-3">Uploaded</th>
                    <th className="text-right text-xs font-semibold text-[#6D6D6D] px-6 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {files.map((file) => {
                    const Icon = getFileIcon(file.name, file.type);
                    return (
                    <tr key={file.id} className="hover:bg-[#F9FAFB] transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex flex-col gap-1">
                          <div className="flex items-center gap-3">
                            <Icon className="w-5 h-5 text-[#6D6D6D]" />
                            <span className="font-medium text-[#1A1A1A]">{file.name}</span>
                          </div>
                          {file.missingFromS3 && (
                            <div className="flex items-center gap-1.5 ml-8 text-xs text-orange-700">
                              <svg className="w-4 h-4 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                                <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                              </svg>
                              <span className="font-medium">File unavailable in storage - may have been deleted or moved externally</span>
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-sm text-[#6D6D6D]">
                        {file.description || "N/A"}
                      </td>
                      <td className="px-6 py-4 text-sm text-[#6D6D6D]">
                        {formatFileSize(file.size)}
                      </td>
                      <td className="px-6 py-4 text-sm text-[#6D6D6D]" suppressHydrationWarning>
                        {formatDate(file.createdAt)}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => handleDownload(file.id, file.name, file.size)}
                            disabled={file.missingFromS3 || file.size > downloadSizeLimit || generateDownloadUrl.isPending}
                            className={`p-2 rounded-lg transition-colors disabled:opacity-50 ${
                              file.missingFromS3 || file.size > downloadSizeLimit
                                ? "text-gray-400 cursor-not-allowed"
                                : "text-[#1A1A1A] hover:bg-gray-100"
                            }`}
                            title={
                              file.missingFromS3
                                ? "File not found in storage"
                                : file.size > downloadSizeLimit
                                ? `Download limited to 1MB (file is ${formatFileSize(file.size)})`
                                : "Download file"
                            }
                          >
                            <Download className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(file.id, file.name)}
                            disabled={deleteFile.isPending}
                            className="p-2 text-[#FF6B6B] hover:bg-red-50 rounded-lg transition-colors disabled:opacity-50"
                            title="Delete file"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {files.map((file) => {
              const Icon = getFileIcon(file.name, file.type);
              const colorClass = getFileColor(file.name, file.type);
              return (
                <div
                  key={file.id}
                  className="bg-white rounded-xl shadow-sm hover:shadow-md transition-all p-6 border border-gray-200 flex flex-col"
                >
                  <div className={`${colorClass} w-14 h-14 rounded-xl flex items-center justify-center mb-4`}>
                    <Icon className="w-7 h-7 text-white" />
                  </div>
                  <h3 className="font-semibold text-[#1A1A1A] mb-1 truncate" title={file.name}>
                    {file.name}
                  </h3>
                  <p className="text-xs text-gray-500 mb-3 line-clamp-2 min-h-[2.5rem]">
                    {file.description || "No description"}
                  </p>
                  {file.missingFromS3 && (
                    <div className="flex items-center gap-1.5 mb-3 text-xs text-orange-700">
                      <svg className="w-4 h-4 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                      </svg>
                      <span className="font-medium">File unavailable in storage</span>
                    </div>
                  )}
                  <div className="flex items-center justify-between text-sm text-[#6D6D6D] mb-4">
                    <span>{formatFileSize(file.size)}</span>
                    <span suppressHydrationWarning>{formatDate(file.createdAt)}</span>
                  </div>
                  <div className="flex gap-2 mt-auto">
                      <button
                        onClick={() => handleDownload(file.id, file.name, file.size)}
                        disabled={file.missingFromS3 || file.size > downloadSizeLimit || generateDownloadUrl.isPending}
                        className={`flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-gray-200 transition-colors disabled:opacity-50 ${
                          file.missingFromS3 || file.size > downloadSizeLimit
                            ? "text-gray-400 cursor-not-allowed"
                            : "text-[#6D6D6D] hover:bg-gray-50"
                        }`}
                        title={
                          file.missingFromS3
                            ? "File not found in storage"
                            : file.size > downloadSizeLimit
                            ? `Download limited to 1MB (file is ${formatFileSize(file.size)})`
                            : "Download file"
                        }
                      >
                        <Download className="w-4 h-4" />
                        <span className="text-sm">Download</span>
                      </button>
                      <button
                        onClick={() => handleDelete(file.id, file.name)}
                        disabled={deleteFile.isPending}
                        className="p-2 rounded-lg border border-gray-200 text-[#FF6B6B] hover:bg-red-50 transition-colors disabled:opacity-50"
                        title="Delete file"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
        )}

        {/* Upload Modal */}
        {showUploadModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-2xl font-bold text-[#1A1A1A]">Upload File</h2>
                <button
                  onClick={() => {
                    setShowUploadModal(false);
                    setUploadData({ name: "", description: "" });
                    setSelectedFile(null);
                  }}
                  className="text-[#6D6D6D] hover:text-[#1A1A1A] transition-colors"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              <div className="space-y-4 mb-4">
                <div>
                  <label className="block text-sm font-medium text-[#1A1A1A] mb-2">
                    Nombre
                  </label>
                  <input
                    type="text"
                    value={uploadData.name}
                    onChange={(e) => setUploadData({ ...uploadData, name: e.target.value })}
                    className="w-full px-4 py-2 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#F5C400] focus:border-transparent"
                    placeholder="Enter file name"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#1A1A1A] mb-2">
                    Descripción
                  </label>
                  <textarea
                    value={uploadData.description}
                    onChange={(e) => setUploadData({ ...uploadData, description: e.target.value })}
                    className="w-full px-4 py-2 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#F5C400] focus:border-transparent"
                    placeholder="Enter file description"
                    rows={3}
                  />
                </div>
              </div>

              <div 
                className="border-2 border-dashed border-gray-300 rounded-xl p-8 text-center hover:border-[#F5C400] transition-colors mb-4"
                onDrop={handleDrop}
                onDragOver={handleDragOver}
              >
                <input
                  type="file"
                  id="file-upload"
                  onChange={handleFileSelect}
                  className="hidden"
                />
                <label htmlFor="file-upload" className="cursor-pointer">
                  <div className="w-16 h-16 rounded-full bg-[#F5C400] bg-opacity-10 flex items-center justify-center mx-auto mb-4">
                    <Upload className="w-8 h-8 text-[#F5C400]" />
                  </div>
                  <p className="text-sm text-[#1A1A1A] font-medium mb-1">
                    {selectedFile ? selectedFile.name : "Click to upload or drag and drop"}
                  </p>
                  <p className="text-xs text-[#6D6D6D]">
                    PDF, DOC, PNG, JPG, ZIP up to 5MB
                  </p>
                </label>
              </div>

              <div className="flex gap-3">
                <button
                  onClick={() => {
                    setShowUploadModal(false);
                    setUploadData({ name: "", description: "" });
                    setSelectedFile(null);
                  }}
                  className="flex-1 px-4 py-2 rounded-xl border border-gray-200 text-[#6D6D6D] hover:bg-gray-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleUpload}
                  disabled={!selectedFile || isUploading}
                  className="flex-1 px-4 py-2 rounded-xl bg-[#F5C400] text-[#1A1A1A] font-semibold hover:bg-[#E5B700] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isUploading ? "Uploading..." : "Upload"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function FilesPage() {
  return (
    <ClientOnly
      fallback={
        <div className="flex items-center justify-center min-h-screen">
          <div className="text-[#6D6D6D]">Loading files...</div>
        </div>
      }
    >
      <FilesPageContent />
    </ClientOnly>
  );
}
