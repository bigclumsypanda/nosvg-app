import type { OpenedNoSvgDocument } from "@/Application/Ports/Interfaces/OpenedNoSvgDocument";
import type { NoSvgManifest } from "@/Domain/Document/Interfaces/NoSvgManifest";
import type { DocumentId } from "@/Domain/Document/Types/DocumentId";

export interface DocumentIndexSink
{
  onOpened?(opened: OpenedNoSvgDocument): Promise<void>;
  onSaved?(id: DocumentId, path: string, manifest: NoSvgManifest): Promise<void>;
  onEdited?(id: DocumentId, at: string): Promise<void>;
}
