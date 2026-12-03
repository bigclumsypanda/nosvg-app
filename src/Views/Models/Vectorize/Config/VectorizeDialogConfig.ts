import type { TraceDialogSettings } from "@/Application/Agents/Vectorization/Interfaces/TraceDialogSettings";

export const VECTORIZE_DIALOG_CONFIG = {
  debounceMs: 250,
  previewSide: 1024,
  defaults: { detail: 0.5, transparent: true } satisfies TraceDialogSettings,
} as const;
