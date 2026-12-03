import type { ProjectReferenceImage } from "@/Application/Projects/References/Interfaces/ProjectReferenceImage";

export type ChatReferenceImageResolver = (referenceId: string) => ProjectReferenceImage | null;
