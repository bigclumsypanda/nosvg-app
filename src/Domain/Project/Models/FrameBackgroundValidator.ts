import { HEX_COLOR_PATTERN } from "../Config/FrameBackgroundConfig";
import type { FrameBackground } from "../Interfaces/FrameBackground";

export class FrameBackgroundValidator
{
  static validate(background: FrameBackground): readonly string[]
  {
    if (background.mode === "transparent") {
      return [];
    }

    if (!HEX_COLOR_PATTERN.test(background.color)) {
      return ["solid background color must be a hex color"];
    }

    return [];
  }
}
