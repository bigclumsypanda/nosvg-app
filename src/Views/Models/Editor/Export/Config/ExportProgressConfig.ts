import type { ExportStage } from "@/Application/Documents/Types/ExportStage";

export const EXPORT_PROGRESS_RANGES = {
  preparing: [0, 10],
  "choosing-file": [10, 20],
  rendering: [20, 80],
  encoding: [80, 90],
  saving: [90, 98],
} satisfies Record<ExportStage, readonly [number, number]>;

export const EXPORT_DONE_HOLD_MS = 350;
