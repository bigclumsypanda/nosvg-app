import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";

export type ProjectHistoryItem = {
  readonly kind: "metadata";
  readonly id: string;
  readonly summary: string;
  readonly scope: string;
  readonly before: ProjectFile;
  readonly after: ProjectFile;
} | {
  readonly kind: "frame";
  readonly id: string;
  readonly summary: string;
  readonly scope: string;
  readonly frameId: string;
};
