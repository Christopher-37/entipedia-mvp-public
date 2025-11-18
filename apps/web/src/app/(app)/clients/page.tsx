"use client";

import { useState } from "react";
import { trpc } from "@/lib/trpc/client";
import { useToast } from "@/components/toast";
import { Plus, Pencil, Trash2, ArrowLeft, ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import type { RouterOutputs } from "@/lib/trpc/client";
import { ClientOnly } from "@/components/client-only";

type ClientType = "PERSON" | "COMPANY";
type ClientData = RouterOutputs["clients"]["list"]["data"][number];
type PaginationData = RouterOutputs["clients"]["list"]["pagination"];

interface ClientForm {
  name: string;
  type: ClientType;
  value: string;
  since: string;
  until: string;
}

const formatDateForInput = (date: Date | null): string => {
  if (!date) return new Date().toISOString().split("T")[0]!;
  return new Date(date).toISOString().split("T")[0]!;
};

function ClientsPageContent() {
  const { showToast } = useToast();
  const [showModal, setShowModal] = useState(false);
  const [editingClient, setEditingClient] = useState<ClientData | null>(null);
  const [formData, setFormData] = useState<ClientForm>({
    name: "",
    type: "PERSON",
    value: "",
    since: formatDateForInput(new Date()),
    until: formatDateForInput(new Date()),
  });
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  const utils = trpc.useUtils();
  const { data: clientsData, isLoading } = trpc.clients.list.useQuery({
    limit: itemsPerPage,
    page: currentPage,
  });

  const createClient = trpc.clients.create.useMutation({
    onSuccess: () => {
      utils.clients.list.invalidate();
      setShowModal(false);
      resetForm();
      showToast("success", "Client created successfully");
    },
    onError: (error) => {
      showToast("error", error.message || "Failed to create client");
    },
  });

  const updateClient = trpc.clients.update.useMutation({
    onSuccess: () => {
      utils.clients.list.invalidate();
      setShowModal(false);
      resetForm();
      showToast("success", "Client updated successfully");
    },
    onError: (error) => {
      showToast("error", error.message || "Failed to update client");
    },
  });

  const deleteClient = trpc.clients.delete.useMutation({
    onSuccess: () => {
      utils.clients.list.invalidate();
      showToast("success", "Client deleted successfully");
    },
    onError: (error) => {
      showToast("error", error.message || "Failed to delete client");
    },
  });

  const resetForm = () => {
    setFormData({
      name: "",
      type: "PERSON",
      value: "",
      since: formatDateForInput(new Date()),
      until: formatDateForInput(new Date()),
    });
    setEditingClient(null);
  };

  const handleOpenModal = (client?: ClientData) => {
    if (client) {
      setEditingClient(client);
      setFormData({
        name: client.name,
        type: client.type,
        value: client.value.toString(),
        since: formatDateForInput(client.since),
        until: formatDateForInput(client.until),
      });
    } else {
      resetForm();
    }
    setShowModal(true);
  };

  const handleSaveClient = () => {
    // Date validation: until must be >= since
    const sinceDate = new Date(formData.since);
    const untilDate = new Date(formData.until);
    
    if (untilDate < sinceDate) {
      showToast("error", "End date cannot be before start date");
      return;
    }

    const valueNum = parseFloat(formData.value) || 0;
    const clientData = {
      name: formData.name,
      type: formData.type,
      value: valueNum,
      since: sinceDate,
      until: untilDate,
    };

    if (editingClient) {
      updateClient.mutate({
        id: editingClient.id,
        ...clientData,
      });
    } else {
      createClient.mutate(clientData);
    }
  };

  const handleDeleteClient = (id: string) => {
    if (confirm("Are you sure you want to delete this client?")) {
      deleteClient.mutate({ id });
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-[#6D6D6D]">Loading clients...</div>
      </div>
    );
  }

  const clients: ClientData[] = clientsData?.data || [];
  const pagination: PaginationData = clientsData?.pagination || { 
    total: 0, 
    totalPages: 1, 
    page: 1, 
    limit: itemsPerPage 
  };

  return (
    <div className="flex-1 overflow-auto bg-[#F9FAFB]">
      <div className="p-6">
        <div className="flex items-center justify-between mb-6">
          <Link
            href="/"
            className="flex items-center gap-2 text-[#6D6D6D] hover:text-[#1A1A1A] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="text-sm">Back to Index</span>
          </Link>
          <button
            onClick={() => handleOpenModal()}
            className="flex items-center gap-2 bg-[#F5C400] text-[#1A1A1A] px-4 py-2 rounded-xl font-semibold hover:bg-[#E5B700] transition-colors"
          >
            <Plus className="w-4 h-4" />
            Add Client
          </button>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200">
                  <th className="px-6 py-4 text-left text-sm font-semibold text-[#1A1A1A]">
                    Name
                  </th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-[#1A1A1A]">
                    Type
                  </th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-[#1A1A1A]">
                    Value (DOP)
                  </th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-[#1A1A1A]">
                    Since
                  </th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-[#1A1A1A]">
                    Until
                  </th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-[#1A1A1A]">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {clients.map((client, index) => (
                  <tr
                    key={client.id}
                    className="border-b border-gray-100 hover:bg-gray-50 transition-colors"
                  >
                    <td className="px-6 py-4 text-sm text-[#1A1A1A]">{client.name}</td>
                    <td className="px-6 py-4">
                      <span
                        className={`inline-block px-3 py-1 rounded-full text-xs font-medium ${
                          client.type === "COMPANY"
                            ? "bg-[#F5C400] text-[#1A1A1A]"
                            : "bg-gray-200 text-[#6D6D6D]"
                        }`}
                      >
                        {client.type.toLowerCase()}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-[#1A1A1A] font-semibold">
                      DOP {client.value?.toLocaleString() || 0}
                    </td>
                    <td className="px-6 py-4 text-sm text-[#6D6D6D]" suppressHydrationWarning>
                      {client.since ? new Date(client.since).toLocaleDateString() : "N/A"}
                    </td>
                    <td className="px-6 py-4 text-sm text-[#6D6D6D]" suppressHydrationWarning>
                      {client.until ? new Date(client.until).toLocaleDateString() : "N/A"}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleOpenModal(client)}
                          className="p-1.5 text-[#6D6D6D] hover:text-[#1A1A1A] hover:bg-gray-100 rounded transition-colors"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteClient(client.id)}
                          className="p-1.5 text-[#FF6B6B] hover:text-[#FF5252] hover:bg-red-50 rounded transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="flex items-center justify-between px-6 py-4 border-t border-gray-200">
            <div className="text-sm text-[#6D6D6D]">
              {pagination.total === 0 ? (
                "No clients"
              ) : (
                <>
                  Showing {((currentPage - 1) * itemsPerPage) + 1} to{" "}
                  {Math.min(currentPage * itemsPerPage, pagination.total)} of{" "}
                  {pagination.total} client{pagination.total === 1 ? "" : "s"}
                </>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage <= 1 || pagination.total === 0}
                className="p-2 text-[#6D6D6D] hover:text-[#1A1A1A] hover:bg-gray-100 rounded disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-sm text-[#1A1A1A]">
                Page {Math.max(1, Math.min(currentPage, pagination.totalPages || 1))} of {Math.max(1, pagination.totalPages || 1)}
              </span>
              <button
                onClick={() => setCurrentPage((p) => Math.min(pagination.totalPages || 1, p + 1))}
                disabled={currentPage >= (pagination.totalPages || 1) || pagination.total === 0}
                className="p-2 text-[#6D6D6D] hover:text-[#1A1A1A] hover:bg-gray-100 rounded disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Modal */}
      <div className={`fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50 ${showModal ? '' : 'hidden'}`}>
          <div className="bg-white rounded-xl shadow-lg max-w-md w-full p-6">
            <h2 className="text-2xl font-bold text-[#1A1A1A] mb-4">
              {editingClient ? "Edit Client" : "Add Client"}
            </h2>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-[#1A1A1A] mb-2">Name</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-4 py-2 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#F5C400] focus:border-transparent"
                  placeholder="Enter client name"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[#1A1A1A] mb-2">Type</label>
                <select
                  value={formData.type}
                  onChange={(e) => setFormData({ ...formData, type: e.target.value as ClientType })}
                  className="w-full px-4 py-2 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#F5C400] focus:border-transparent"
                >
                  <option value="PERSON">Person</option>
                  <option value="COMPANY">Company</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-[#1A1A1A] mb-2">
                  Value (DOP)
                </label>
                <input
                  type="number"
                  value={formData.value}
                  onChange={(e) => setFormData({ ...formData, value: e.target.value })}
                  onFocus={(e) => e.target.select()}
                  className="w-full px-4 py-2 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#F5C400] focus:border-transparent"
                  placeholder="Enter value in DOP"
                  min="0"
                  step="0.01"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-[#1A1A1A] mb-2">Since</label>
                  <input
                    type="date"
                    value={formData.since}
                    onChange={(e) =>
                      setFormData({ ...formData, since: e.target.value })
                    }
                    className="w-full px-4 py-2 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#F5C400] focus:border-transparent"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#1A1A1A] mb-2">Until</label>
                  <input
                    type="date"
                    value={formData.until}
                    onChange={(e) =>
                      setFormData({ ...formData, until: e.target.value })
                    }
                    className="w-full px-4 py-2 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#F5C400] focus:border-transparent"
                  />
                </div>
              </div>
            </div>
            <div className="flex gap-3 mt-6">
              <button
                onClick={() => {
                  setShowModal(false);
                  resetForm();
                }}
                className="flex-1 px-4 py-2 rounded-xl border border-gray-200 text-[#6D6D6D] hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveClient}
                disabled={!formData.name.trim() || createClient.isPending || updateClient.isPending}
                className="flex-1 px-4 py-2 rounded-xl bg-[#F5C400] text-[#1A1A1A] font-semibold hover:bg-[#E5B700] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {createClient.isPending || updateClient.isPending 
                  ? "Saving..." 
                  : editingClient 
                    ? "Update" 
                    : "Create"}
              </button>
            </div>
          </div>
      </div>
    </div>
  );
}

export default function ClientsPage() {
  return (
    <ClientOnly
      fallback={
        <div className="flex items-center justify-center min-h-screen">
          <div className="text-[#6D6D6D]">Loading clients...</div>
        </div>
      }
    >
      <ClientsPageContent />
    </ClientOnly>
  );
}
