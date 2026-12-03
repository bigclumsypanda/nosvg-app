import { BoundsMeasure } from "@/Domain/Geometry/Models/BoundsMeasure";
import { BASE_LAYER_ID } from "@/Domain/Layers/Config/LayerDefaults";
import { DATA_NOSVG_ID } from "@/Domain/Transactions/SvgTree/Config/SvgLimits";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";

import { ProjectFileReadHandlers } from "../../Tools/ProjectFileReadHandlers";
import { VECTORIZATION_TOOL_CONFIG } from "../Config/VectorizationToolConfig";
import type { VectorizationToolContext } from "../Interfaces/VectorizationToolContext";
import type { TraceSourceResolution } from "../Types/TraceSourceResolution";

export class TraceSourceResolver
{
  static resolve(context: VectorizationToolContext, input: Readonly<Record<string, unknown>>): TraceSourceResolution
  {
    if (typeof input["file"] === "string") {
      return TraceSourceResolver.file(context, input["file"]);
    }

    return TraceSourceResolver.layer(context, String(input["layerId"]), typeof input["frameId"] === "string" ? input["frameId"] : undefined);
  }

  private static file(context: VectorizationToolContext, reference: string): TraceSourceResolution
  {
    if (context.projectFiles === undefined) {
      return { ok: false, error: "this run has no project files; trace an embedded picture layer with layerId instead" };
    }

    const file = ProjectFileReadHandlers.find(context.projectFiles, reference);

    if ("error" in file) {
      return { ok: false, error: file.error };
    }

    const traceable: readonly string[] = VECTORIZATION_TOOL_CONFIG.traceableMediaTypes;

    if (!traceable.includes(file.mediaType)) {
      return { ok: false, error: `${file.name} is not a picture that can be traced (PNG, JPEG, WebP or GIF); an SVG is already vector: place it with place_project_file` };
    }

    return { ok: true, source: { sha256: file.sha256 }, label: file.name };
  }

  private static layer(context: VectorizationToolContext, layerId: string, frameId: string | undefined): TraceSourceResolution
  {
    const frame = context.frames.frame(frameId);

    if (!frame.ok) {
      return { ok: false, error: frame.error };
    }

    const { artwork } = frame.engine.treeState();
    const layer = SvgNavigation.resolveTarget(artwork, layerId);

    if (layer === undefined) {
      return { ok: false, error: `layer '${layerId}' does not exist in frame '${frame.frameId}'` };
    }

    const subtree: SvgTree = { root: layer.node, trailing: "" };
    const image = SvgNavigation.findFirst(subtree, (element) => element.name === "image");
    const href = image === undefined ? undefined : SvgNavigation.getAttribute(image.node, "href") ?? SvgNavigation.getAttribute(image.node, "xlink:href");
    const data = href === undefined ? null : VECTORIZATION_TOOL_CONFIG.embeddedPicture.exec(href);

    if (image === undefined || data === null || data[1] === undefined) {
      return { ok: false, error: `layer '${layerId}' holds no embedded picture; trace a project file with file instead` };
    }

    const parent = SvgNavigation.nodeAt(artwork, layer.path.slice(0, -1));
    const parentId = SvgNavigation.isElement(parent) ? SvgNavigation.getAttribute(parent, DATA_NOSVG_ID) ?? BASE_LAYER_ID : BASE_LAYER_ID;

    return {
      ok: true,
      source: { dataBase64: data[1] },
      label: `layer ${layerId}`,
      origin: {
        frameId: frame.frameId,
        parentId,
        imageToFrame: BoundsMeasure.localToRootMatrix(artwork, [...layer.path, ...image.path]),
        viewport: {
          x: TraceSourceResolver.length(image.node, "x") ?? 0,
          y: TraceSourceResolver.length(image.node, "y") ?? 0,
          width: TraceSourceResolver.length(image.node, "width"),
          height: TraceSourceResolver.length(image.node, "height"),
        },
        aspect: SvgNavigation.getAttribute(image.node, "preserveAspectRatio") ?? "xMidYMid meet",
      },
    };
  }

  private static length(element: SvgElement, name: string): number | null
  {
    const value = Number.parseFloat(SvgNavigation.getAttribute(element, name) ?? "");

    return Number.isFinite(value) ? value : null;
  }
}
