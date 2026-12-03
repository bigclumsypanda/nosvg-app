import type { NoSvgManifest } from "@/Domain/Document/Interfaces/NoSvgManifest";
import type { DocumentId } from "@/Domain/Document/Types/DocumentId";
import { DATA_NOSVG_ID } from "@/Domain/Transactions/SvgTree/Config/SvgLimits";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";

import { REFERENCE_IMAGE_EXTENSIONS } from "../Config/FileDropConfig";
import type { CanvasResult } from "../Interfaces/CanvasResult";
import { SvgLayerNaming } from "./SvgLayerNaming";

export class SvgManifestBuilder
{
  static create(input: {
    readonly documentId: DocumentId;
    readonly name: string;
    readonly canvas: CanvasResult;
    readonly root: SvgElement;
  }): NoSvgManifest
  {
    const now = new Date().toISOString();
    const layers = SvgManifestBuilder.layerMetadata(input.root);

    return {
      format: { id: "nosvg/document", version: 1 },
      document: {
        uuid: input.documentId,
        name: SvgManifestBuilder.documentName(input.name),
        createdAt: now,
        updatedAt: now,
      },
      canvas: input.canvas.canvas,
      layers,
    };
  }

  static layerMetadata(root: SvgElement): Record<string, NonNullable<NoSvgManifest["layers"][string]>>
  {
    const layers: Record<string, NonNullable<NoSvgManifest["layers"][string]>> = {};
    SvgManifestBuilder.collectLayerMetadata(root, layers);

    return layers;
  }

  static documentName(name: string): string
  {
    const normalized = name.replaceAll("\\", "/");
    const base = normalized.slice(normalized.lastIndexOf("/") + 1);
    const dot = base.lastIndexOf(".");
    const extension = dot > 0 ? base.slice(dot + 1).toLowerCase() : "";
    const withoutExtension = extension === "svg" || REFERENCE_IMAGE_EXTENSIONS.has(extension) ? base.slice(0, dot) : base;

    return withoutExtension.trim() || "Imported asset";
  }

  private static collectLayerMetadata(element: SvgElement, layers: Record<string, NonNullable<NoSvgManifest["layers"][string]>>): void
  {
    const managedId = SvgNavigation.getAttribute(element, DATA_NOSVG_ID);

    if (managedId !== undefined) {
      const title = SvgLayerNaming.layerName(element);
      const description = SvgLayerNaming.layerDescription(element);

      layers[managedId] = {
        name: title ?? SvgManifestBuilder.humanizeManagedId(managedId),
        ...(description === undefined ? {} : { description }),
        flags: { importedFrom: "plain-svg" },
      };
    }

    for (const child of element.children) {
      if (child.kind === "element") {
        SvgManifestBuilder.collectLayerMetadata(child, layers);
      }
    }
  }

  private static humanizeManagedId(value: string): string
  {
    if (value === "imported-artwork") {
      return "Imported artwork";
    }

    return (
      value
        .replace(/^imported-/, "")
        .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
        .replace(/[-_.]+/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .replace(/^./, (character) => character.toUpperCase()) || "Imported artwork"
    );
  }
}
