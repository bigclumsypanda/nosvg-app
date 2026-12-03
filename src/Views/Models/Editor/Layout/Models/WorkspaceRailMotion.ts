import { FULL_VIEW_LAYOUT } from "../Config/FullViewLayoutConfig";

export class WorkspaceRailMotion
{
  static classes(hidden: boolean, animating: boolean): string | undefined
  {
    if (hidden) {
      return animating ? FULL_VIEW_LAYOUT.rail.slideOut : "hidden";
    }

    return animating ? FULL_VIEW_LAYOUT.rail.slideIn : undefined;
  }
}
