import type { Rect } from "@/Domain/Geometry/Interfaces/Rect";
import { BoundsMeasure } from "@/Domain/Geometry/Models/BoundsMeasure";
import { DATA_NOSVG_ID } from "@/Domain/Transactions/SvgTree/Config/SvgLimits";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import type { ChildPath } from "@/Domain/Transactions/SvgTree/Types/ChildPath";
import { LAYER_CLIP_ATTRIBUTE, LAYER_CLIP_NON_RENDERING } from "../Config/LayerClipConfig";
import type { LayerVisibleWalk } from "../Interfaces/LayerVisibleWalk";
import { LayerClipRegions } from "./LayerClipRegions";

export class LayerVisibleBounds
{
  static of(artwork: SvgTree, path: ChildPath): Rect | null
  {
    if (!LayerVisibleBounds.hasWindows(artwork.root)) {
      return BoundsMeasure.forPath(artwork, path).bounds;
    }

    const node = SvgNavigation.nodeAt(artwork, path);

    if (node.kind !== "element") {
      return null;
    }

    let clip: Rect | null | undefined;

    for (const region of LayerClipRegions.forPath(artwork, path)) {
      clip = LayerVisibleBounds.intersect(clip, LayerClipRegions.bounds(region));
    }

    return LayerVisibleBounds.walk({ artwork, node, path, clip, window: LayerVisibleBounds.windowOf(artwork, node, path) });
  }

  private static walk(step: LayerVisibleWalk): Rect | null
  {
    const { artwork, node, path, clip } = step;
    const elementChildren = node.children.filter((child) => child.kind === "element");

    if (clip === null) {
      return null;
    }

    if (node.name === "text" || elementChildren.length === 0) {
      return LayerVisibleBounds.clipped(BoundsMeasure.forPath(artwork, path).bounds, clip);
    }

    const parts: (Rect | null)[] = [];

    for (const [index, child] of node.children.entries()) {
      if (child.kind !== "element" || LAYER_CLIP_NON_RENDERING.has(child.name)) {
        continue;
      }

      const childPath = [...path, index];
      const isLayer = SvgNavigation.getAttribute(child, DATA_NOSVG_ID) !== undefined;
      const childClip = isLayer && step.window !== null ? LayerVisibleBounds.intersect(clip, step.window) : clip;
      const childWindow = isLayer ? LayerVisibleBounds.windowOf(artwork, child, childPath) : step.window;

      parts.push(LayerVisibleBounds.walk({ artwork, node: child, path: childPath, clip: childClip, window: childWindow }));
    }

    return BoundsMeasure.union(parts);
  }

  private static windowOf(artwork: SvgTree, layer: SvgElement, path: ChildPath): Rect | null
  {
    const region = LayerClipRegions.ofLayer(layer, BoundsMeasure.localToRootMatrix(artwork, path));

    return region === null ? null : LayerClipRegions.bounds(region);
  }

  private static hasWindows(element: SvgElement): boolean
  {
    if (SvgNavigation.getAttribute(element, LAYER_CLIP_ATTRIBUTE) !== undefined) {
      return true;
    }

    return element.children.some((child) => child.kind === "element" && LayerVisibleBounds.hasWindows(child));
  }

  private static intersect(clip: Rect | null | undefined, window: Rect | null): Rect | null
  {
    if (clip === undefined) {
      return window;
    }

    return LayerVisibleBounds.clipped(window, clip);
  }

  private static clipped(bounds: Rect | null, clip: Rect | null | undefined): Rect | null
  {
    if (bounds === null || clip === undefined) {
      return bounds;
    }

    if (clip === null) {
      return null;
    }

    const left = Math.max(bounds.x, clip.x);
    const top = Math.max(bounds.y, clip.y);
    const right = Math.min(bounds.x + bounds.width, clip.x + clip.width);
    const bottom = Math.min(bounds.y + bounds.height, clip.y + clip.height);

    return right > left && bottom > top ? { x: left, y: top, width: right - left, height: bottom - top } : null;
  }
}
