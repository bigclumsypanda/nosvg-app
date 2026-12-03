import type { Window } from "@tauri-apps/api/window";

export type TauriResizeDirection = Parameters<Window["startResizeDragging"]>[0];
