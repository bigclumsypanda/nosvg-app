import type { PictureMagnifier } from "@/Application/Chat/Interfaces/PictureMagnifier";
import type { SvgIngestService } from "@/Application/Documents/Interfaces/SvgIngestService";
import type { PictureDownloadCall } from "@/Application/Projects/Files/Interfaces/PictureDownloadCall";
import type { PlaceableFileSourcePreparer } from "@/Application/Projects/Files/Interfaces/PlaceableFileSourcePreparer";
import type { WorkspaceFileReader } from "@/Application/Projects/Files/Models/WorkspaceFileReader";
import type { WorkspaceFile } from "@/Domain/Project/Interfaces/WorkspaceFile";

export interface ProjectFileToolDependencies
{
  readonly files: () => readonly WorkspaceFile[];
  readonly reader: Pick<WorkspaceFileReader, "read" | "magnify">;
  readonly magnifier: PictureMagnifier;
  readonly readBytes: (file: WorkspaceFile) => Promise<Uint8Array>;
  readonly placeable: PlaceableFileSourcePreparer;
  readonly ingest: SvgIngestService;
  readonly saveImageFromUrl: (url: string, name: string | null, call: PictureDownloadCall) => Promise<WorkspaceFile>;
}
