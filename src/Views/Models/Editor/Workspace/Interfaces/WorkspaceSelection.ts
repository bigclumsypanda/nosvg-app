import type { FrameId } from "@/Domain/Project/Types/FrameId";
import type { PackId } from "@/Domain/Project/Types/PackId";

export interface WorkspaceSelection
{
  readonly activePackId: PackId | null;
  readonly activeFrameId: FrameId | null;
}
