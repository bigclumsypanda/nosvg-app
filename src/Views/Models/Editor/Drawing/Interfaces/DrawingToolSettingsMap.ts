import type { DrawingToolSettings } from "@/Domain/Drawing/Interfaces/DrawingToolSettings";
import type { DrawingToolKind } from "@/Domain/Drawing/Types/DrawingToolKind";

export type DrawingToolSettingsMap = Record<DrawingToolKind, DrawingToolSettings>;
