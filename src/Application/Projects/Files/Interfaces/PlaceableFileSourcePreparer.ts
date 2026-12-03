import type { PlaceableImageSource } from "@/Application/Agents/Types/PlaceableImageSource";
import type { WorkspaceFile } from "@/Domain/Project/Interfaces/WorkspaceFile";

export interface PlaceableFileSourcePreparer
{
  preparePlaceable(file: WorkspaceFile, bytes: Uint8Array): Promise<PlaceableImageSource>;
}
