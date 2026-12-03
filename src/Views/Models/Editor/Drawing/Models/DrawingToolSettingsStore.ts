import { DRAWING_TOOL_PRESETS } from "@/Domain/Drawing/Config/DrawingBrushDefaults";
import type { DrawingBrush } from "@/Domain/Drawing/Interfaces/DrawingBrush";
import type { DrawingToolSettings } from "@/Domain/Drawing/Interfaces/DrawingToolSettings";
import type { DrawingToolKind } from "@/Domain/Drawing/Types/DrawingToolKind";

import type { DrawingToolSettingsMap } from "../Interfaces/DrawingToolSettingsMap";

export class DrawingToolSettingsStore
{
  static initial(): DrawingToolSettingsMap
  {
    return { ...DRAWING_TOOL_PRESETS };
  }

  static patch(current: DrawingToolSettingsMap, tool: DrawingToolKind, change: Partial<DrawingBrush>): DrawingToolSettingsMap
  {
    const settings = current[tool];

    const next: DrawingToolSettings = {
      width: change.width ?? settings.width,
      opacity: change.opacity ?? settings.opacity,
      softness: change.softness ?? settings.softness,
      dash: change.dash ?? settings.dash,
      radius: change.radius ?? settings.radius,
      smoothing: change.smoothing ?? settings.smoothing,
      filled: change.filled ?? settings.filled,
      cap: change.cap ?? settings.cap,
      fontId: change.fontId ?? settings.fontId,
    };

    return { ...current, [tool]: next };
  }

  static reset(current: DrawingToolSettingsMap, tool: DrawingToolKind): DrawingToolSettingsMap
  {
    return { ...current, [tool]: DRAWING_TOOL_PRESETS[tool] };
  }

  static isDefault(current: DrawingToolSettingsMap, tool: DrawingToolKind): boolean
  {
    const preset: DrawingToolSettings = DRAWING_TOOL_PRESETS[tool];
    const settings = current[tool];

    return (Object.keys(preset) as (keyof DrawingToolSettings)[]).every((key) => preset[key] === settings[key]);
  }
}
