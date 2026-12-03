import type { HomeService } from "@/Application/Home/Interfaces/HomeService";
import type { ProjectFilePort } from "@/Application/Ports/Interfaces/ProjectFilePort";
import type { FrameId } from "@/Domain/Project/Types/FrameId";

export interface WorkspaceFrameSessionInput
{
  readonly homeService: HomeService;
  readonly bridge: ProjectFilePort;
  readonly frameId: FrameId;
  readonly inheritProjectDirty?: boolean;
}
