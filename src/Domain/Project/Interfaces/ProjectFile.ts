import type { SortingLayer } from "@/Domain/Sorting/Interfaces/SortingLayer";

import type { ProjectId } from "../Types/ProjectId";
import type { Frame } from "./Frame";
import type { Pack } from "./Pack";
import type { ProjectAgentConfiguration } from "./ProjectAgentConfiguration";
import type { ProjectSettings } from "./ProjectSettings";
import type { WorkspaceFile } from "./WorkspaceFile";

export interface ProjectFile
{
  readonly id: ProjectId;
  readonly name: string;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly packs: readonly Pack[];
  readonly frames: readonly Frame[];
  readonly sortingLayers: readonly SortingLayer[];
  readonly projectSettings: ProjectSettings;
  readonly agentConfiguration: ProjectAgentConfiguration;
  readonly files: readonly WorkspaceFile[];
}
