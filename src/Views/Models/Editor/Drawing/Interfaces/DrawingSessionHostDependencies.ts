import type { LayerEditCommitResult } from "@/Application/Drawing/Interfaces/LayerEditCommitResult";
import type { OpenProjectFileService } from "@/Application/Projects/ProjectFiles/Interfaces/OpenProjectFileService";

export interface DrawingSessionHostDependencies
{
  readonly projectFiles: () => OpenProjectFileService;
  readonly labels: {
    readonly layerName: (index: number) => string;
    readonly description: string;
    readonly agentLockReason: (layerName: string) => string;
  };
  readonly onCommitted: (result: LayerEditCommitResult) => void;
  readonly onAgentRefused: () => void;
}
