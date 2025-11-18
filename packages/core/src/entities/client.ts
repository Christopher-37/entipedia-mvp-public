import { type ClientType } from "@entipedia/utils";

export interface Client {
  id: string;
  name: string;
  type: ClientType;
  value: number; // In DOP
  since: Date | null;
  until: Date | null;
  createdAt: Date;
  updatedAt: Date;
  userId: string;
}

export type CreateClientInput = Pick<Client, "name" | "type" | "value" | "since" | "until">;

export type UpdateClientInput = Partial<CreateClientInput> & {
  id: string;
};
