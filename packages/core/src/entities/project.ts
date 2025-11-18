import { type ProjectStatus, type ProjectPriority } from "@entipedia/utils";

export interface Project {
  id: string;
  name: string;
  description: string | null;
  status: ProjectStatus;
  priority: ProjectPriority;
  createdAt: Date;
  updatedAt: Date;
  userId: string;
}

export type CreateProjectInput = Pick<Project, "name" | "description" | "status" | "priority">;

export type UpdateProjectInput = Partial<CreateProjectInput> & {
  id: string;
};
