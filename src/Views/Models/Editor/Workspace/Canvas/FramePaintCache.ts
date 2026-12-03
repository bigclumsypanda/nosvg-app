import { DrawOrderRendering } from "@/Application/Rendering/DrawOrder/DrawOrderRendering";
import type { FrameContent } from "@/Domain/Project/Interfaces/FrameContent";
import type { SortingLayer } from "@/Domain/Sorting/Interfaces/SortingLayer";

import { TrustedArtwork } from "../../Preview/TrustedArtwork";
import type { PaintedFrame } from "./Interfaces/PaintedFrame";

export class FramePaintCache
{
  private readonly painted = new WeakMap<FrameContent, PaintedFrame>();

  has(content: FrameContent, sortingLayers: readonly SortingLayer[]): boolean
  {
    return this.painted.get(content)?.sortingLayers === sortingLayers;
  }

  markup(content: FrameContent, sortingLayers: readonly SortingLayer[]): string
  {
    const cached = this.painted.get(content);

    if (cached !== undefined && cached.sortingLayers === sortingLayers) {
      return cached.markup;
    }

    const painted = DrawOrderRendering.markup(content.artwork, content.manifest, sortingLayers);
    const markup = TrustedArtwork.sanitize(painted).markup;

    this.painted.set(content, { sortingLayers, markup });

    return markup;
  }
}
