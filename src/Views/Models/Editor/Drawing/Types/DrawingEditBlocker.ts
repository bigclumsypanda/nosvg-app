import type { LayerEditBlocker } from "@/Application/Drawing/Types/LayerEditBlocker";

export type DrawingEditBlocker = LayerEditBlocker | "agent-running" | "no-frame";
