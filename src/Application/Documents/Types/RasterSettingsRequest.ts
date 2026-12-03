import type { SelectedAssetExportRequest } from "../Interfaces/SelectedAssetExportRequest";

export type RasterSettingsRequest = Pick<
  SelectedAssetExportRequest,
  "settings" | "width" | "height" | "aspectLocked" | "scalePreset" | "padding" | "scale" | "background"
>;
