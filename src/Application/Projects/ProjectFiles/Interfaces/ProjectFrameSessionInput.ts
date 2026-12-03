import type { SvgImportSummary } from "@/Application/Documents/Interfaces/SvgImportSummary";
import type { RecoveryService } from "@/Application/Persistence/Interfaces/RecoveryService";
import type { DocumentIndexSink } from "@/Application/Ports/Interfaces/DocumentIndexSink";
import type { ProjectFilePort } from "@/Application/Ports/Interfaces/ProjectFilePort";
import type { FrameId } from "@/Domain/Project/Types/FrameId";

import type { OpenProjectFileService } from "./OpenProjectFileService";

export type ProjectFrameSessionInput = {
  readonly service: OpenProjectFileService;
  readonly port: ProjectFilePort;
  readonly frameId: FrameId;
  readonly path: string | null;
  readonly navigation?: { readonly id: string; readonly filePath: string; readonly fileName: string; readonly title: string }[];
  readonly importSummary?: SvgImportSummary;
  readonly recovery?: RecoveryService;
  readonly indexSink?: DocumentIndexSink;
  readonly inheritProjectDirty?: boolean;
  readonly onDispose?: () => void;
};
