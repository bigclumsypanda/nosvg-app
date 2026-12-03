import type { AssetExportFormat } from "@/Application/Documents/Types/AssetExportFormat";

export const EXPORT_FORMAT_OPTIONS = [
  { format: "svg", label: "SVG" },
  { format: "png", label: "PNG" },
  { format: "psd", label: "PSD" },
  { format: "ora", label: "OpenRaster" },
  { format: "aseprite", label: "Aseprite" },
] as const satisfies readonly { readonly format: AssetExportFormat; readonly label: string }[];
