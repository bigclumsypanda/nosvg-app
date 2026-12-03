import type { EditorProjectContext } from "@/Application/Editor/Interfaces/EditorProjectContext";
import type { EditorSession } from "@/Application/Editor/Interfaces/EditorSession";
import type { FrameSvgImportOutcome } from "@/Application/Projects/ProjectFiles/Interfaces/FrameSvgImportOutcome";
import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";

import type { FrameId } from "@/Domain/Project/Types/FrameId";
import type { CloseDecision } from "../Types/CloseDecision";
import type { FileDropTarget } from "../Types/FileDropTarget";
import type { DocumentDropOutcome } from "./DocumentDropOutcome";
import type { FileDropInput } from "./FileDropInput";
import type { FrameSvgImportRequest } from "./FrameSvgImportRequest";
import type { NewDocumentSettings } from "./NewDocumentSettings";
import type { PngExportRequest } from "./PngExportRequest";
import type { PngExportResult } from "./PngExportResult";
import type { SaveOutcome } from "./SaveOutcome";
import type { SelectedAssetExportRequest } from "./SelectedAssetExportRequest";
import type { SelectedAssetExportResult } from "./SelectedAssetExportResult";
import type { SvgDocumentExportOptions } from "./SvgDocumentExportOptions";
import type { SvgExportResult } from "./SvgExportResult";

export interface DocumentWorkflowService
{
  createNewDocument(settings: NewDocumentSettings, project?: EditorProjectContext | null): EditorSession;
  pickAndOpenDocument(): Promise<EditorSession | null>;
  openDocumentPath(path: string): Promise<EditorSession>;
  openProjectFile(path: string): Promise<EditorSession>;
  openProjectFileForFrame(project: ProjectFile, frameId: FrameId, path: string | null): Promise<EditorSession>;
  importSvgPath(path: string, project?: EditorProjectContext): Promise<EditorSession>;
  importSvgContent(content: string, name: string, project?: EditorProjectContext): Promise<EditorSession>;
  importSvgAsFrame(content: string, name: string, packId?: string): Promise<{ readonly frameId: FrameId; readonly packId: string }>;
  importSvgPathAsFrame(path: string, packId?: string): Promise<{ readonly frameId: FrameId; readonly packId: string }>;
  importSvgIntoFrame(request: FrameSvgImportRequest): Promise<FrameSvgImportOutcome>;
  pickSvgPath(): Promise<string | null>;
  handleDrop(options: {
    readonly inputs: readonly FileDropInput[];
    readonly target: FileDropTarget;
    readonly project?: EditorProjectContext;
    readonly currentSession?: EditorSession | null;
  }): Promise<DocumentDropOutcome>;
  closeDocument(session: EditorSession, decision: CloseDecision, stopGeneration?: () => Promise<void>): Promise<boolean>;
  saveDocument(session: EditorSession): Promise<SaveOutcome | null | void>;
  saveAsDocument(session: EditorSession, options?: { readonly suggestedName?: string }): Promise<SaveOutcome | null>;
  exportSvgDocument(session: EditorSession, options?: SvgDocumentExportOptions): Promise<SvgExportResult>;
  exportPngDocument(request: PngExportRequest): Promise<PngExportResult>;
  exportSelection(request: SelectedAssetExportRequest): Promise<SelectedAssetExportResult>;
  revealDocument(path: string): Promise<void>;
  currentProject(): ProjectFile | null;
}
