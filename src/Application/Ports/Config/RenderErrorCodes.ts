import type { RenderErrorCode } from "@/Application/Ports/Types/RenderErrorCode";

export const RENDER_ERROR_CODES = [
  "input_not_sanitized",
  "input_too_large",
  "invalid_input",
  "invalid_request",
  "invalid_bounds",
  "unsafe_dimensions",
  "parse_incompatible",
  "invalid_background",
  "raster_allocation_failed",
  "png_encoding_failed",
  "cancelled",
] as const satisfies readonly RenderErrorCode[];
