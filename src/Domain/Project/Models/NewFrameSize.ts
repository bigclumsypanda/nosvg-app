import { DEFAULT_NEW_FRAME_SIZE, NEW_FRAME_SIZE_SETTING_KEY } from "../Config/NewFrameSizeConfig";
import { PROJECT_LIMITS } from "../Config/ProjectLimits";
import type { FrameSize } from "../Interfaces/FrameSize";
import type { ProjectFile } from "../Interfaces/ProjectFile";

export class NewFrameSize
{
  static of(project: ProjectFile): FrameSize
  {
    const stored: unknown = project.projectSettings[NEW_FRAME_SIZE_SETTING_KEY];

    if (typeof stored !== "object" || stored === null) {
      return DEFAULT_NEW_FRAME_SIZE;
    }

    const width: unknown = Reflect.get(stored, "width");
    const height: unknown = Reflect.get(stored, "height");

    if (!NewFrameSize.isDimension(width) || !NewFrameSize.isDimension(height)) {
      return DEFAULT_NEW_FRAME_SIZE;
    }

    return { width, height };
  }

  static withSize(project: ProjectFile, size: FrameSize, now: string): ProjectFile
  {
    if (!NewFrameSize.isDimension(size.width) || !NewFrameSize.isDimension(size.height)) {
      throw new RangeError(`frame size must be whole numbers between ${PROJECT_LIMITS.minFrameSize} and ${PROJECT_LIMITS.maxFrameSize}`);
    }

    const projectSettings = { ...project.projectSettings, [NEW_FRAME_SIZE_SETTING_KEY]: { width: size.width, height: size.height } };

    return { ...project, projectSettings, updatedAt: now };
  }

  static isDimension(value: unknown): value is number
  {
    return typeof value === "number" && Number.isInteger(value) && value >= PROJECT_LIMITS.minFrameSize && value <= PROJECT_LIMITS.maxFrameSize;
  }
}
