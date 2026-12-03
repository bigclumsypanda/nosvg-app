import { EditBounds } from "@/Domain/Editing/Models/EditBounds";
import { EditTree } from "@/Domain/Editing/Models/EditTree";
import type { Rect } from "@/Domain/Geometry/Interfaces/Rect";

import { DRAWING_SNAP_CONFIG } from "../Config/DrawingSnapConfig";
import type { DrawingGestureContext } from "../Interfaces/DrawingGestureContext";

export class DrawingSnapTargets
{
  static of(context: DrawingGestureContext, movingKeys: readonly string[]): readonly Rect[]
  {
    const { session, frame } = context;
    const root = session.root;
    const movingBranches = new Set(movingKeys.map((key) => EditTree.locate(root, key)?.path[0]).filter((index): index is number => index !== undefined));

    const objects = EditTree.descendants(root)
      .filter((entry) => entry.path.length === 1 && !movingBranches.has(entry.path[0] ?? -1))
      .map((entry) => EditTree.keyOf(entry.node) ?? "")
      .filter((key) => !session.locked.has(key))
      .slice(0, DRAWING_SNAP_CONFIG.maximumTargets)
      .map((key) => EditBounds.of(root, key, session.base))
      .filter((bounds): bounds is Rect => bounds !== null);

    return frame.width > 0 && frame.height > 0 ? [frame, ...objects] : objects;
  }
}
