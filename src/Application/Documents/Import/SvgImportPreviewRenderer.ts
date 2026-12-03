import type { RendererAccessPort } from "@/Application/Ports/Interfaces/RendererAccessPort";
import type { RenderWarning } from "@/Application/Ports/Interfaces/RenderWarning";
import { RenderError } from "@/Application/Ports/Models/RenderError";
import { RenderFontSettings } from "@/Application/Rendering/Fonts/RenderFontSettings";
import type { ViewBox } from "@/Domain/Document/Interfaces/ViewBox";

import { MAX_PREVIEW_DIMENSION } from "../Config/SvgImportConfig";

export class SvgImportPreviewRenderer
{
  static async render(renderer: RendererAccessPort, artwork: string, viewBox: ViewBox): Promise<{ readonly bytes: Uint8Array | null; readonly warnings: readonly string[] }>
  {
    const size = SvgImportPreviewRenderer.previewSize(viewBox);

    try {
      const rendered = await renderer.renderPng({
        svg: artwork,
        sanitized: true,
        revision: 1,
        width: size.width,
        height: size.height,
        background: { kind: "transparent" },
        fonts: await RenderFontSettings.forMarkup(artwork),
        purpose: "thumbnail",
      });

      return {
        bytes: new Uint8Array(rendered.bytes),
        warnings: (rendered.warnings ?? []).map((warning) => SvgImportPreviewRenderer.renderWarningMessage(warning)),
      };
    } catch (error) {
      const rendererWarnings = error instanceof RenderError ? error.warnings.map((warning) => SvgImportPreviewRenderer.renderWarningMessage(warning)) : [];

      return {
        bytes: null,
        warnings: [
          ...rendererWarnings,
          `import preview could not be rendered: ${SvgImportPreviewRenderer.errorMessage(error)}`,
        ],
      };
    }
  }

  private static previewSize(viewBox: ViewBox): { readonly width: number; readonly height: number }
  {
    const ratio = viewBox.width / viewBox.height;

    if (ratio >= 1) {
      return {
        width: MAX_PREVIEW_DIMENSION,
        height: Math.max(1, Math.round(MAX_PREVIEW_DIMENSION / ratio)),
      };
    }

    return {
      width: Math.max(1, Math.round(MAX_PREVIEW_DIMENSION * ratio)),
      height: MAX_PREVIEW_DIMENSION,
    };
  }

  private static renderWarningMessage(warning: RenderWarning): string
  {
    return warning.message;
  }

  private static errorMessage(error: unknown): string
  {
    return error instanceof Error ? error.message : String(error);
  }
}
