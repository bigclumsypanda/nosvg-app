import { PROJECT_REFERENCE_LIMITS } from "@/Application/Projects/References/Config/ProjectReferenceLimits";
import type { ProjectReferenceImage } from "@/Application/Projects/References/Interfaces/ProjectReferenceImage";
import { RasterImageDecodeError } from "@/Views/Lib/Raster/RasterImageDecodeError";
import { RasterImageNormalizer } from "@/Views/Lib/Raster/RasterImageNormalizer";

import { REFERENCE_IMAGE_ENCODING } from "../Config/ReferenceImageEncoding";
import { ReferenceImageDecodeError } from "./ReferenceImageDecodeError";

export class ReferenceImageNormalizer
{
  static async normalize(blob: Blob): Promise<ProjectReferenceImage>
  {
    try {
      return await RasterImageNormalizer.normalize(blob, {
        ...REFERENCE_IMAGE_ENCODING,
        maxDimension: PROJECT_REFERENCE_LIMITS.maxImageDimension,
        maxBytes: PROJECT_REFERENCE_LIMITS.maxImageBytes,
      });
    } catch (error) {
      throw error instanceof RasterImageDecodeError ? new ReferenceImageDecodeError(error.message) : error;
    }
  }
}
