import type { Frame } from "@/Domain/Project/Interfaces/Frame";
import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";
import type { FrameId } from "@/Domain/Project/Types/FrameId";

export class PackFrameOrder
{
  static resolve(project: ProjectFile, frameOrder: readonly FrameId[] | null): readonly Frame[]
  {
    if (frameOrder === null) {
      return [];
    }

    const byId = new Map(project.frames.map((frame) => [frame.id, frame]));

    return frameOrder.map((id) => byId.get(id)).filter((frame): frame is Frame => frame !== undefined);
  }
}
