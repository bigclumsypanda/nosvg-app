import { DocumentReadEncoding } from "@/Application/Agents/Models/DocumentReadEncoding";
import type { PlaceableImageSource } from "@/Application/Agents/Types/PlaceableImageSource";
import { ReferenceImagePreparer } from "@/Application/Chat/Images/ReferenceImagePreparer";
import type { PlaceableFileSourcePreparer } from "@/Application/Projects/Files/Interfaces/PlaceableFileSourcePreparer";
import type { PreparedVectorFile } from "@/Application/Projects/Files/Interfaces/PreparedVectorFile";
import type { VectorFilePreparer } from "@/Application/Projects/Files/Interfaces/VectorFilePreparer";
import { WORKSPACE_FILE_LIMITS } from "@/Domain/Project/Config/WorkspaceFileConfig";
import type { WorkspaceFile } from "@/Domain/Project/Interfaces/WorkspaceFile";
import { WorkspaceFiles } from "@/Domain/Project/Models/WorkspaceFiles";
import { IMAGE_LAYER_ENCODING } from "@/Views/Lib/Raster/Config/ImageLayerEncoding";
import { RasterImageNormalizer } from "@/Views/Lib/Raster/RasterImageNormalizer";

import { CHAT_SVG_MEDIA_TYPE } from "../Chat/AssistantUi/Config/ChatAttachmentSourceConfig";
import { ChatSvgAttachmentPreparer } from "../Chat/AssistantUi/Runtime/ChatSvgAttachmentPreparer";

export class BrowserWorkspaceFileMedia implements VectorFilePreparer, PlaceableFileSourcePreparer
{
  private readonly svgs = new ChatSvgAttachmentPreparer(new ReferenceImagePreparer(), WORKSPACE_FILE_LIMITS.maxFileBytes);

  async prepareVector(name: string, bytes: Uint8Array): Promise<PreparedVectorFile>
  {
    const prepared = await this.svgs.prepare(new File([bytes.slice()], name, { type: CHAT_SVG_MEDIA_TYPE }));
    const image = /^data:([^;]+);base64,(.+)$/u.exec(prepared.attachment.modelDataUrl ?? "");

    if (prepared.source === null || image?.[1] === undefined || image[2] === undefined) {
      throw new Error("svg-rejected");
    }

    return { svg: prepared.source.data, mediaType: image[1], dataBase64: image[2], width: prepared.attachment.width, height: prepared.attachment.height };
  }

  async preparePlaceable(file: WorkspaceFile, bytes: Uint8Array): Promise<PlaceableImageSource>
  {
    if (WorkspaceFiles.isVector(file)) {
      const prepared = await this.svgs.prepare(new File([bytes.slice()], file.name, { type: CHAT_SVG_MEDIA_TYPE }));

      if (prepared.source === null) {
        throw new Error("svg-rejected");
      }

      const { kind, mediaType, width, height, data } = prepared.source;

      return { kind, mediaType, width, height, data };
    }

    const raster = await RasterImageNormalizer.normalize(new Blob([bytes.slice()], { type: file.mediaType }), IMAGE_LAYER_ENCODING);

    return { kind: "raster", mediaType: raster.mediaType, width: raster.width, height: raster.height, data: DocumentReadEncoding.encodeBase64(raster.bytes) };
  }
}
