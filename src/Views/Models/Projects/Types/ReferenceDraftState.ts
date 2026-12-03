import type { ProjectReferenceImage } from "@/Application/Projects/References/Interfaces/ProjectReferenceImage";

export type ReferenceDraftState = {
  readonly editingId: string | null;
  readonly name: string;
  readonly description: string;
  readonly image: ProjectReferenceImage | null;
  readonly currentImage: ProjectReferenceImage | null;
};
