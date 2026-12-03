import type { TracePreview } from "@/Application/Agents/Vectorization/Interfaces/TracePreview";
import type { VectorizationToolContext } from "@/Application/Agents/Vectorization/Interfaces/VectorizationToolContext";
import { TraceSourceResolver } from "@/Application/Agents/Vectorization/Models/TraceSourceResolver";
import type { TraceSourceResolution } from "@/Application/Agents/Vectorization/Types/TraceSourceResolution";

import { VECTORIZE_DIALOG_CONFIG } from "./Config/VectorizeDialogConfig";
import type { VectorizeDialogTarget } from "./Types/VectorizeDialogTarget";

export class VectorizePreviewMedia
{
  static resolve(context: VectorizationToolContext, target: VectorizeDialogTarget): TraceSourceResolution
  {
    if (target.kind === "file") {
      return TraceSourceResolver.resolve(context, { file: target.file.id });
    }

    return TraceSourceResolver.resolve(context, { layerId: target.layerId, frameId: target.frameId });
  }

  static showSource(context: VectorizationToolContext, target: VectorizeDialogTarget, source: Extract<TraceSourceResolution, { ok: true }>, show: (url: string | null) => void): () => void
  {
    if ("dataBase64" in source.source) {
      show(`data:image/png;base64,${source.source.dataBase64}`);

      return () => undefined;
    }

    let live = true;
    let url: string | null = null;
    const files = context.projectFiles;

    if (target.kind === "file" && files !== undefined) {
      void files.readBytes(target.file).then((bytes) => {
        if (live) {
          url = URL.createObjectURL(new Blob([bytes.slice()], { type: target.file.mediaType }));
          show(url);
        }
      }, () => show(null));
    }

    return () => {
      live = false;

      if (url !== null) {
        URL.revokeObjectURL(url);
      }
    };
  }

  // Never insert the vector result into the page as live SVG.
  static async render(context: VectorizationToolContext, preview: TracePreview): Promise<string>
  {
    const { width, height } = preview.trace;
    const scale = Math.min(1, VECTORIZE_DIALOG_CONFIG.previewSide / Math.max(width, height, 1));

    const rendered = await context.renderer.renderPng({
      svg: preview.svg,
      sanitized: true,
      revision: 0,
      width: Math.max(1, Math.round(width * scale)),
      height: Math.max(1, Math.round(height * scale)),
      background: { kind: "transparent" },
      purpose: "thumbnail",
    });

    return URL.createObjectURL(new Blob([rendered.bytes.slice()], { type: "image/png" }));
  }
}
