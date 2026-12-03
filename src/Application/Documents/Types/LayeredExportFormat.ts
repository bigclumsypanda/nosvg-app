import type { LayeredAssetKind } from "@/Application/Ports/Types/LayeredAssetKind";

export type LayeredExportFormat = LayeredAssetKind;

export function isLayeredExportFormat(value: string): value is LayeredExportFormat
{
  return value === "psd" || value === "ora" || value === "aseprite";
}
