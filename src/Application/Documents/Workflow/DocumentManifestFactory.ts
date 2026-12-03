import type { NoSvgManifest } from "@/Domain/Document/Interfaces/NoSvgManifest";
import type { DocumentId } from "@/Domain/Document/Types/DocumentId";
import { BASE_LAYER_ID } from "@/Domain/Layers/Config/LayerDefaults";
import { BaseLayer } from "@/Domain/Layers/Models/BaseLayer";

import type { NewDocumentSettings } from "../Interfaces/NewDocumentSettings";
import { DocumentDimensionPolicy } from "./DocumentDimensionPolicy";
import { NewDocumentSettingsError } from "./NewDocumentSettingsError";

export class DocumentManifestFactory
{
  static assertCanvasSettings(settings: NewDocumentSettings): void
  {
    if (!DocumentDimensionPolicy.isValidDocumentDimension(settings.width)) {
      throw new NewDocumentSettingsError("document width must be a whole number of pixels");
    }

    if (!DocumentDimensionPolicy.isValidDocumentDimension(settings.height)) {
      throw new NewDocumentSettingsError("document height must be a whole number of pixels");
    }

    if (settings.units !== "px") {
      throw new NewDocumentSettingsError("document units must be pixels");
    }
  }

  static createManifest(settings: NewDocumentSettings, id: DocumentId): NoSvgManifest
  {
    DocumentManifestFactory.assertCanvasSettings(settings);
    const now = new Date().toISOString();
    const name = settings.name?.trim() || settings.defaultName?.trim() || "Untitled asset";

    const viewBox = settings.viewBox ?? {
      minX: 0,
      minY: 0,
      width: settings.width,
      height: settings.height,
    };

    return {
      format: { id: "nosvg/document", version: 1 },
      document: {
        uuid: id,
        name,
        createdAt: now,
        updatedAt: now,
      },
      canvas: {
        viewBox,
        width: settings.width,
        height: settings.height,
        preserveAspectRatio: settings.preserveAspectRatio ?? "xMidYMid meet",
        units: settings.units,
      },
      layers: { [BASE_LAYER_ID]: { name: BaseLayer.baseLayerName({ document: { name } }) } },
    };
  }
}
