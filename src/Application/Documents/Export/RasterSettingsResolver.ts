import type { RenderBackground } from "@/Application/Ports/Types/RenderBackground";

import { DEFAULT_RASTER_BACKGROUND } from "../Config/RasterExportLimits";
import type { DocumentSnapshot } from "../Interfaces/DocumentSnapshot";
import type { RasterExportSettings } from "../Interfaces/RasterExportSettings";
import type { RasterExportSource } from "../Interfaces/RasterExportSource";
import type { RasterSettingsRequest } from "../Types/RasterSettingsRequest";
import { RasterExportValidationError } from "./RasterExportValidationError";
import { SvgExportError } from "./SvgExportError";

export class RasterSettingsResolver
{
  static forSnapshot(snapshot: DocumentSnapshot, request: RasterSettingsRequest): RasterExportSettings
  {
    const settings = RasterSettingsResolver.effective(request);

    return {
      ...settings,
      background: settings.background ?? RasterSettingsResolver.manifestBackground(snapshot),
    };
  }

  static effective(request: RasterSettingsRequest): RasterExportSettings
  {
    const settings = request.settings ?? {};

    return {
      width: request.width ?? settings.width,
      height: request.height ?? settings.height,
      aspectLocked: request.aspectLocked ?? settings.aspectLocked,
      scalePreset: request.scalePreset ?? settings.scalePreset,
      padding: request.padding ?? settings.padding,
      scale: request.scale ?? settings.scale,
      background: request.background ?? settings.background,
    };
  }

  static manifestBackground(snapshot: DocumentSnapshot): RenderBackground
  {
    const background = snapshot.manifest.export?.background;

    if (background === undefined || background.transparent || background.color === undefined) {
      return DEFAULT_RASTER_BACKGROUND;
    }

    return { kind: "solid", color: background.color };
  }

  static fullDocumentSource(snapshot: DocumentSnapshot): RasterExportSource
  {
    const viewBox = snapshot.manifest.canvas.viewBox;

    return {
      bounds: {
        x: viewBox.minX,
        y: viewBox.minY,
        width: viewBox.width,
        height: viewBox.height,
      },
      preferredDimensions: {
        width: snapshot.manifest.canvas.width,
        height: snapshot.manifest.canvas.height,
      },
    };
  }

  static validationError(error: unknown, warnings: readonly string[]): Error
  {
    if (error instanceof RasterExportValidationError) {
      return error;
    }

    return new SvgExportError(RasterSettingsResolver.errorMessage(error), warnings);
  }

  private static errorMessage(error: unknown): string
  {
    return error instanceof Error ? error.message : String(error);
  }
}
