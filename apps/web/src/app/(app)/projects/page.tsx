"use client";

import { useState, useEffect } from "react";
import { trpc } from "@/lib/trpc/client";
import type { RouterOutputs } from "@/lib/trpc/client";
import { useToast } from "@/components/toast";
import { Plus, Trash2, ArrowLeft } from "lucide-react";
import Link from "next/link";
import { ClientOnly } from "@/components/client-only";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  closestCenter,
  DragOverlay,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  arrayMove,
} from "@dnd-kit/sortable";
import { useDroppable } from "@dnd-kit/core";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

type ProjectStatus = "TODO" | "IN_PROGRESS" | "DONE";
type ProjectPriority = "LOW" | "MEDIUM" | "HIGH";
type ProjectData = RouterOutputs["project"]["list"]["data"][number];
type PaginationData = RouterOutputs["project"]["list"]["pagination"];

interface ProjectCard extends ProjectData {}

const columns = [
  { id: "TODO" as ProjectStatus, title: "To Do", color: "border-[#6D6D6D]" },
  { id: "IN_PROGRESS" as ProjectStatus, title: "In Progress", color: "border-[#F5C400]" },
  { id: "DONE" as ProjectStatus, title: "Done", color: "border-[#2FB7A3]" },
];

const priorityColors: Record<ProjectPriority, string> = {
  HIGH: "bg-[#FF6B6B] text-white",
  MEDIUM: "bg-[#F5C400] text-[#1A1A1A]",
  LOW: "bg-gray-200 text-[#6D6D6D]",
};

const priorityLabels: Record<ProjectPriority, string> = {
  HIGH: "High",
  MEDIUM: "Medium",
  LOW: "Low",
};

function DroppableColumn({ 
  id, 
  children 
}: { 
  id: string; 
  children: React.ReactNode; 
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: `column-${id}`,
  });

  return (
    <div 
      ref={setNodeRef} 
      className={`flex-1 min-h-[400px] rounded-xl p-4 transition-colors ${
        isOver ? "bg-[#F5C400]/10" : ""
      }`}
    >
      {children}
    </div>
  );
}

function SortableProject({ project, onEdit, onDelete }: { project: ProjectCard; onEdit: (project: ProjectData) => void; onDelete: (id: string) => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: project.id,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      className={`bg-white rounded-xl p-4 shadow-sm hover:shadow-md transition-all border ${
        project.status === "IN_PROGRESS" ? "border-[#F5C400]" : "border-gray-200"
      } ${isDragging ? "opacity-50" : ""}`}
    >
      <div className="flex items-start justify-between mb-3">
        <div 
          {...listeners} 
          className="flex items-center gap-2 cursor-grab active:cursor-grabbing flex-1"
        >
          <svg className="w-4 h-4 text-[#6D6D6D]" fill="currentColor" viewBox="0 0 24 24">
            <path d="M9 5h2v2H9V5zm0 6h2v2H9v-2zm0 6h2v2H9v-2zm4-12h2v2h-2V5zm0 6h2v2h-2v-2zm0 6h2v2h-2v-2z"/>
          </svg>
          <h3 className="font-semibold text-[#1A1A1A]">{project.name}</h3>
        </div>
        <div className="flex items-center gap-1">
          <button 
            onClick={(e) => {
              e.stopPropagation();
              onEdit(project);
            }}
            className="text-[#6D6D6D] hover:text-[#1A1A1A] hover:bg-gray-100 p-1 rounded transition-colors"
            title="Edit project"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
            </svg>
          </button>
          <button 
            onClick={(e) => {
              e.stopPropagation();
              onDelete(project.id);
            }}
            className="text-[#FF6B6B] hover:text-[#FF5252] hover:bg-red-50 p-1 rounded transition-colors"
            title="Delete project"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>
      {project.description && (
        <p className="text-sm text-[#6D6D6D] mb-3">{project.description}</p>
      )}
      <div className="flex items-center gap-2 mt-auto pt-3 border-t border-gray-100">
        <span className={`text-xs px-3 py-1 rounded-full font-medium ${priorityColors[project.priority]}`}>
          {priorityLabels[project.priority]}
        </span>
        <span className="text-xs text-[#6D6D6D] ml-auto" suppressHydrationWarning>
          {new Date(project.createdAt).toLocaleString('en-US', { 
            month: 'short', 
            day: 'numeric', 
            year: 'numeric',
            hour: 'numeric',
            minute: '2-digit',
            hour12: true
          })}
        </span>
      </div>
    </div>
  );
}

function ProjectsPageContent() {
  const { showToast } = useToast();
  const [showModal, setShowModal] = useState(false);
  const [editingProject, setEditingProject] = useState<ProjectData | null>(null);
  const [newProject, setNewProject] = useState({
    name: "",
    description: "",
    status: "TODO" as ProjectStatus,
    priority: "MEDIUM" as ProjectPriority,
  });

  const utils = trpc.useUtils();
  const { data: projects = [], isLoading } = trpc.project.list.useQuery({
    limit: 100,
    page: 1,
  });

  // Local state to maintain project order within columns
  const [localProjectOrder, setLocalProjectOrder] = useState<ProjectData[]>([]);

  // Sync local order with fetched projects
  useEffect(() => {
    if (projects && 'data' in projects) {
      setLocalProjectOrder(projects.data);
    }
  }, [projects]);

  const createProject = trpc.project.create.useMutation({
    onSuccess: () => {
      utils.project.list.invalidate();
      setShowModal(false);
      setNewProject({
        name: "",
        description: "",
        status: "TODO",
        priority: "MEDIUM",
      });
      setEditingProject(null);
      showToast("success", "Project created successfully");
    },
    onError: (error) => {
      showToast("error", error.message || "Failed to create project");
    },
  });

  const updateProject = trpc.project.update.useMutation({
    onSuccess: () => {
      utils.project.list.invalidate();
      setShowModal(false);
      setEditingProject(null);
      setNewProject({ name: "", description: "", status: "TODO", priority: "MEDIUM" });
      showToast("success", "Project updated successfully");
    },
    onError: (error) => {
      showToast("error", error.message || "Failed to update project");
    },
  });

  const deleteProject = trpc.project.delete.useMutation({
    onSuccess: () => {
      utils.project.list.invalidate();
      showToast("success", "Project deleted successfully");
    },
    onError: (error) => {
      showToast("error", error.message || "Failed to delete project");
    },
  });

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const [activeId, setActiveId] = useState<string | null>(null);

  const handleDragStart = (event: DragEndEvent) => {
    setActiveId(event.active.id as string);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveId(null);
    
    if (!over) return;

    const activeId = active.id as string;
    const overId = over.id as string;

    // Find the active project
    const activeProject = localProjectOrder.find((p: ProjectData) => p.id === activeId);
    if (!activeProject) return;

    // Check if dropped over a column droppable
    let targetStatus: ProjectStatus | null = null;
    const overColumn = columns.find((col) => overId.startsWith(`column-${col.id}`));
    
    if (overColumn) {
      targetStatus = overColumn.id;
    } else {
      // Check if dropped over another project card
      const overProject = localProjectOrder.find((p: ProjectData) => p.id === overId);
      if (overProject) {
        targetStatus = overProject.status;
      }
    }

    // Case 1: Moving to a different column (status change)
    if (targetStatus && activeProject.status !== targetStatus) {
      // Optimistically update local state
      const updatedProjects = localProjectOrder.map((p: ProjectData) =>
        p.id === activeId ? { ...p, status: targetStatus } : p
      );
      setLocalProjectOrder(updatedProjects);

      // Persist to backend
      updateProject.mutate({
        id: activeProject.id,
        status: targetStatus,
      });
    }
    // Case 2: Reordering within the same column
    else if (activeId !== overId) {
      const overProject = localProjectOrder.find((p: ProjectData) => p.id === overId);
      
      // Only reorder if both items are in the same column
      if (overProject && activeProject.status === overProject.status) {
        const oldIndex = localProjectOrder.findIndex((p: ProjectData) => p.id === activeId);
        const newIndex = localProjectOrder.findIndex((p: ProjectData) => p.id === overId);
        
        // Reorder the array
        const reorderedProjects = arrayMove(localProjectOrder, oldIndex, newIndex);
        setLocalProjectOrder(reorderedProjects);
      }
    }
  };

  const handleSave = () => {
    if (!newProject.name.trim()) return;
    
    if (editingProject) {
      updateProject.mutate({
        id: editingProject.id,
        ...newProject,
      });
    } else {
      createProject.mutate(newProject);
    }
  };

  const handleEdit = (project: ProjectData) => {
    setEditingProject(project);
    setNewProject({
      name: project.name,
      description: project.description || "",
      status: project.status,
      priority: project.priority,
    });
    setShowModal(true);
  };

  const handleOpenNewModal = () => {
    setEditingProject(null);
    setNewProject({ name: "", description: "", status: "TODO", priority: "MEDIUM" });
    setShowModal(true);
  };

  const handleDelete = (id: string) => {
    if (confirm("Are you sure you want to delete this project?")) {
      deleteProject.mutate({ id });
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-[#6D6D6D]">Loading projects...</div>
      </div>
    );
  }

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
            onClick={handleOpenNewModal}
            className="flex items-center gap-2 bg-[#F5C400] text-[#1A1A1A] px-4 py-2 rounded-xl font-semibold hover:bg-[#E5B700] transition-colors"
          >
            <Plus className="w-4 h-4" />
            New Project
          </button>
        </div>

        <DndContext 
          sensors={sensors} 
          collisionDetection={closestCenter} 
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
        >
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {columns.map((column) => {
              const columnProjects = localProjectOrder.filter((p: ProjectData) => p.status === column.id);
              
              return (
                <div key={column.id} className="flex flex-col">
                  <div className={`bg-white rounded-xl p-4 mb-4 border-t-4 ${column.color}`}>
                    <h2 className="font-bold text-[#1A1A1A]">{column.title}</h2>
                    <p className="text-sm text-[#6D6D6D]">{columnProjects.length} projects</p>
                  </div>

                  <DroppableColumn id={column.id}>
                    <SortableContext items={columnProjects.map((p: ProjectData) => p.id)} strategy={verticalListSortingStrategy}>
                      <div className="space-y-4">
                        {columnProjects.map((project: ProjectData) => (
                          <SortableProject key={project.id} project={project} onEdit={handleEdit} onDelete={handleDelete} />
                        ))}
                        {columnProjects.length === 0 && (
                          <div className="text-center py-8 text-[#6D6D6D] text-sm">
                            Drop projects here
                          </div>
                        )}
                      </div>
                    </SortableContext>
                  </DroppableColumn>
                </div>
              );
            })}
          </div>
          <DragOverlay>
            {activeId ? (
              <div className="bg-white rounded-xl p-4 shadow-lg border-2 border-[#F5C400] opacity-90 rotate-2 cursor-grabbing">
                <div className="font-semibold text-[#1A1A1A]">
                  {(() => {
                    const activeProject = localProjectOrder.find((p: ProjectData) => p.id === activeId);
                    return activeProject?.name || "Project";
                  })()}
                </div>
              </div>
            ) : null}
          </DragOverlay>
        </DndContext>
      </div>

      <div className={`fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50 ${showModal ? '' : 'hidden'}`}>
          <div className="bg-white rounded-xl shadow-lg max-w-md w-full p-6">
            <h2 className="text-2xl font-bold text-[#1A1A1A] mb-4">{editingProject ? "Edit Project" : "New Project"}</h2>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-[#1A1A1A] mb-2">Name</label>
                <input
                  type="text"
                  value={newProject.name}
                  onChange={(e) => setNewProject({ ...newProject, name: e.target.value })}
                  className="w-full px-4 py-2 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#F5C400] focus:border-transparent"
                  placeholder="Enter project name"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[#1A1A1A] mb-2">Description</label>
                <textarea
                  value={newProject.description}
                  onChange={(e) => setNewProject({ ...newProject, description: e.target.value })}
                  className="w-full px-4 py-2 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#F5C400] focus:border-transparent"
                  placeholder="Enter project description"
                  rows={3}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[#1A1A1A] mb-2">Status</label>
                <select
                  value={newProject.status}
                  onChange={(e) => setNewProject({ ...newProject, status: e.target.value as ProjectStatus })}
                  className="w-full px-4 py-2 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#F5C400] focus:border-transparent"
                >
                  <option value="TODO">To Do</option>
                  <option value="IN_PROGRESS">In Progress</option>
                  <option value="DONE">Done</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-[#1A1A1A] mb-2">Priority</label>
                <div className="flex gap-2">
                  {(["LOW", "MEDIUM", "HIGH"] as ProjectPriority[]).map((priority) => (
                    <button
                      key={priority}
                      type="button"
                      onClick={() => setNewProject({ ...newProject, priority })}
                      className={`text-xs px-3 py-2 rounded-full font-medium transition-all border ${
                        newProject.priority === priority
                          ? priorityColors[priority] + " border-transparent"
                          : "bg-white text-[#6D6D6D] border-gray-200 hover:border-[#F5C400]"
                      }`}
                    >
                      {priorityLabels[priority]}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setShowModal(false)}
                className="flex-1 px-4 py-2 rounded-xl border border-gray-200 text-[#6D6D6D] hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleSave}
                disabled={!newProject.name.trim() || createProject.isPending || updateProject.isPending}
                className="flex-1 px-4 py-2 rounded-xl bg-[#F5C400] text-[#1A1A1A] font-semibold hover:bg-[#E5B700] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {createProject.isPending || updateProject.isPending 
                  ? "Saving..." 
                  : editingProject 
                    ? "Update" 
                    : "Create"}
              </button>
            </div>
          </div>
      </div>
    </div>
  );
}

export default function ProjectsPage() {
  return (
    <ClientOnly
      fallback={
        <div className="flex items-center justify-center min-h-screen">
          <div className="text-[#6D6D6D]">Loading projects...</div>
        </div>
      }
    >
      <ProjectsPageContent />
    </ClientOnly>
  );
}
