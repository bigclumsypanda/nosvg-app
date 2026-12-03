import type { PlaceableFileSourcePreparer } from "@/Application/Projects/Files/Interfaces/PlaceableFileSourcePreparer";
import type { WorkspaceFile } from "@/Domain/Project/Interfaces/WorkspaceFile";

import type { McpImage } from "./McpImage";

export interface ProjectMcpImageSourceDependencies
{
  readonly files: () => readonly WorkspaceFile[];
  readonly readBytes: (file: WorkspaceFile) => Promise<Uint8Array>;
  readonly placeable: PlaceableFileSourcePreparer;
  readonly renderSvg: (svg: string, width: number, height: number) => Promise<Uint8Array>;
  readonly render: (frameId: string, layerId: string | null) => Promise<McpImage>;
}
