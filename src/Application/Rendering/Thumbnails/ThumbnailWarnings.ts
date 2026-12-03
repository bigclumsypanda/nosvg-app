import type { RenderPngResult } from "@/Application/Ports/Interfaces/RenderPngResult";
import { RenderError } from "@/Application/Ports/Models/RenderError";

import type { ThumbnailWarning } from "../Interfaces/ThumbnailWarning";
import type { ThumbnailWarningCode } from "../Types/ThumbnailWarningCode";

export class ThumbnailWarnings
{
  static create(code: ThumbnailWarningCode, message: string): ThumbnailWarning
  {
    return { code, message };
  }

  static fromRenderResult(result: RenderPngResult): ThumbnailWarning[]
  {
    return (result.warnings ?? []).map((item) => ({ code: item.code, message: item.message }));
  }

  static fromError(error: unknown): ThumbnailWarning[]
  {
    if (error instanceof RenderError) {
      return [
        ...error.warnings.map((item) => ({ code: item.code, message: item.message })),
        ThumbnailWarnings.create("render_failed", `${error.code}: ${error.message}`),
      ];
    }

    return [ThumbnailWarnings.create("render_failed", error instanceof Error ? error.message : String(error))];
  }
}
