import type { Frame } from "@/Domain/Project/Interfaces/Frame";
import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";
import type { FrameId } from "@/Domain/Project/Types/FrameId";
import type { PackId } from "@/Domain/Project/Types/PackId";

export type FrameWorkspaceOutcome = {
  readonly project: ProjectFile;
  readonly frameId: FrameId | null;
  readonly packId: PackId;
  readonly fallbackFrameId?: FrameId | null;
  readonly frame?: Frame;
};
