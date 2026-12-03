import type { SelectedAssetExportRequest } from "@/Application/Documents/Interfaces/SelectedAssetExportRequest";
import type { EditorSession } from "@/Application/Editor/Interfaces/EditorSession";

import type { Frame } from "@/Domain/Project/Interfaces/Frame";

export interface AppShellDocumentActions
{
  readonly saveAsCurrentDocument: () => Promise<void>;
  readonly openSelectionExport: (ids: readonly string[]) => void;
  readonly openDocumentExport: (frame?: Frame | null) => void;
  readonly exportSelectedAsset: (request: SelectedAssetExportRequest) => Promise<void>;
  readonly exportCurrentDocument: () => Promise<void>;
  readonly showImportSummary: (session: EditorSession | null) => void;
}
