import { PROJECT_LIMITS } from "../Config/ProjectLimits";
import type { FrameRect } from "../Interfaces/FrameRect";

// Coordinates are bounded so a crafted archive cannot smuggle extreme geometry into layout/export code.
export class FrameRectValidator
{
  static validate(rect: FrameRect): readonly string[]
  {
    const issues: string[] = [];

    if (!Number.isFinite(rect.x) || !Number.isFinite(rect.y) || !Number.isFinite(rect.width) || !Number.isFinite(rect.height)) {
      issues.push("rect fields must be finite numbers");

      return issues;
    }

    if (rect.width < PROJECT_LIMITS.minFrameSize || rect.height < PROJECT_LIMITS.minFrameSize) {
      issues.push(`frame size must be at least ${PROJECT_LIMITS.minFrameSize}`);
    }

    if (rect.width > PROJECT_LIMITS.maxFrameSize || rect.height > PROJECT_LIMITS.maxFrameSize) {
      issues.push(`frame size must be at most ${PROJECT_LIMITS.maxFrameSize}`);
    }

    if (Math.abs(rect.x) > PROJECT_LIMITS.maxFrameCoord || Math.abs(rect.y) > PROJECT_LIMITS.maxFrameCoord) {
      issues.push("frame coordinates are out of range");
    }

    return issues;
  }

  static assertValid(rect: FrameRect): void
  {
    const issues = FrameRectValidator.validate(rect);

    if (issues.length > 0) {
      throw new Error(`invalid frame rect: ${issues.join("; ")}`);
    }
  }
}
