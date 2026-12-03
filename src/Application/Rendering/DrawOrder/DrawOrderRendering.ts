import type { NoSvgManifest } from "@/Domain/Document/Interfaces/NoSvgManifest";
import { LayerClipCompiler } from "@/Domain/Layers/Models/LayerClipCompiler";
import type { SortingLayer } from "@/Domain/Sorting/Interfaces/SortingLayer";
import { DrawOrderCompiler } from "@/Domain/Sorting/Models/DrawOrderCompiler";
import { LayerSortingResolver } from "@/Domain/Sorting/Models/LayerSortingResolver";
import { SvgSerializer } from "@/Domain/Transactions/SvgTree/Models/SvgSerializer";
import { SvgTreeParser } from "@/Domain/Transactions/SvgTree/Models/SvgTreeParser";

import type { DrawOrderDocument } from "../Interfaces/DrawOrderDocument";
import type { DrawOrderSnapshot } from "../Interfaces/DrawOrderSnapshot";

export class DrawOrderRendering
{
  static markup(artwork: string, manifest: NoSvgManifest, sortingLayers: readonly SortingLayer[]): string
  {
    return DrawOrderRendering.document({ artwork, manifest }, sortingLayers).document.artwork;
  }

  static document<TDocument extends DrawOrderDocument>(document: TDocument, sortingLayers: readonly SortingLayer[]): DrawOrderSnapshot<TDocument>
  {
    const clipped = DrawOrderRendering.clipped(document);
    const unchanged = { document: clipped, aliases: new Map<string, readonly string[]>() };

    if (!LayerSortingResolver.hasOwnSorting(document.manifest)) {
      return unchanged;
    }

    const compiled = DrawOrderCompiler.compile({ artwork: SvgTreeParser.parse(clipped.artwork), manifest: document.manifest, sortingLayers });

    if (!compiled.reordered) {
      return unchanged;
    }

    return {
      document: { ...document, artwork: SvgSerializer.serialize(compiled.artwork), manifest: compiled.manifest },
      aliases: compiled.aliases,
    };
  }

  private static clipped<TDocument extends DrawOrderDocument>(document: TDocument): TDocument
  {
    if (!LayerClipCompiler.applies(document.artwork)) {
      return document;
    }

    return { ...document, artwork: SvgSerializer.serialize(LayerClipCompiler.compile(SvgTreeParser.parse(document.artwork))) };
  }

  static expandIds(ids: readonly string[], aliases: ReadonlyMap<string, readonly string[]>): readonly string[]
  {
    return ids.flatMap((id) => [id, ...(aliases.get(id) ?? [])]);
  }
}
