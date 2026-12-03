import type { FrameRect } from "@/Domain/Project/Interfaces/FrameRect";

import { ARTWORK_REVEAL_CONFIG } from "./Config/ArtworkRevealConfig";
import { CANVAS_OVERLAY_PALETTE } from "./Config/CanvasOverlayPalette";
import type { ArtworkRevealPaint } from "./Interfaces/ArtworkRevealPaint";
import type { CanvasFrameView } from "./Interfaces/CanvasFrameView";

export class ArtworkRevealRenderer
{
  private static scratch: { readonly blend: HTMLCanvasElement; readonly incoming: HTMLCanvasElement } | null = null;

  static render(
    context: CanvasRenderingContext2D,
    input: { readonly frame: CanvasFrameView; readonly reveals: readonly ArtworkRevealPaint[]; readonly zoom: number; readonly fillBackground: (rect: FrameRect) => void },
  ): void
  {
    for (const reveal of input.reveals) {
      const blend = ArtworkRevealRenderer.blend(reveal, input);

      if (blend === null) {
        continue;
      }

      const { region } = reveal;
      input.fillBackground(region);
      context.drawImage(blend, 0, 0, blend.width, blend.height, region.x, region.y, region.width, region.height);
    }
  }

  private static blend(reveal: ArtworkRevealPaint, input: { readonly frame: CanvasFrameView; readonly zoom: number }): HTMLCanvasElement | null
  {
    const scratch = ArtworkRevealRenderer.scratchCanvases();

    if (scratch === null) {
      return null;
    }

    const { region } = reveal;
    const density = input.zoom * (typeof window === "undefined" ? 1 : window.devicePixelRatio || 1);
    const limit = ARTWORK_REVEAL_CONFIG.maxScratchPx / Math.max(region.width * density, region.height * density, 1);
    const scale = density * Math.min(1, limit);
    const width = Math.max(1, Math.ceil(region.width * scale));
    const height = Math.max(1, Math.ceil(region.height * scale));

    const outgoing = ArtworkRevealRenderer.layer(scratch.blend, { width, height, region, frame: input.frame, image: reveal.from });
    const incoming = ArtworkRevealRenderer.layer(scratch.incoming, { width, height, region, frame: input.frame, image: reveal.to });

    if (outgoing === null || incoming === null) {
      return null;
    }

    outgoing.globalCompositeOperation = "destination-out";
    outgoing.fillStyle = ArtworkRevealRenderer.mask(outgoing, reveal);
    outgoing.fillRect(region.x, region.y, region.width, region.height);

    incoming.globalCompositeOperation = "destination-in";
    incoming.fillStyle = ArtworkRevealRenderer.mask(incoming, reveal);
    incoming.fillRect(region.x, region.y, region.width, region.height);

    outgoing.setTransform(1, 0, 0, 1, 0, 0);
    outgoing.globalCompositeOperation = "lighter";
    outgoing.drawImage(scratch.incoming, 0, 0);
    outgoing.globalCompositeOperation = "source-over";

    return scratch.blend;
  }

  private static layer(
    canvas: HTMLCanvasElement,
    input: { readonly width: number; readonly height: number; readonly region: FrameRect; readonly frame: CanvasFrameView; readonly image: HTMLImageElement },
  ): CanvasRenderingContext2D | null
  {
    canvas.width = input.width;
    canvas.height = input.height;
    const context = canvas.getContext("2d");

    if (context === null) {
      return null;
    }

    const scaleX = input.width / input.region.width;
    const scaleY = input.height / input.region.height;
    context.setTransform(scaleX, 0, 0, scaleY, -input.region.x * scaleX, -input.region.y * scaleY);
    context.drawImage(input.image, input.frame.rect.x, input.frame.rect.y, input.frame.rect.width, input.frame.rect.height);

    return context;
  }

  private static mask(context: CanvasRenderingContext2D, reveal: ArtworkRevealPaint): CanvasGradient
  {
    const { region, progress } = reveal;
    const isVertical = reveal.direction !== "left-to-right";
    const length = isVertical ? region.height : region.width;
    const feather = Math.max(length * ARTWORK_REVEAL_CONFIG.featherShare, 1);
    const traveled = progress * (length + feather);
    const gradient = ArtworkRevealRenderer.edgeGradient(context, { reveal, traveled, feather });

    gradient.addColorStop(0, CANVAS_OVERLAY_PALETTE.revealMaskOpaque);
    gradient.addColorStop(1, CANVAS_OVERLAY_PALETTE.revealMaskClear);

    return gradient;
  }

  private static edgeGradient(context: CanvasRenderingContext2D, edge: { readonly reveal: ArtworkRevealPaint; readonly traveled: number; readonly feather: number }): CanvasGradient
  {
    const { region, direction } = edge.reveal;

    switch (direction) {
      case "left-to-right": {
        const front = region.x + edge.traveled;

        return context.createLinearGradient(front - edge.feather, 0, front, 0);
      }

      case "top-to-bottom": {
        const front = region.y + edge.traveled;

        return context.createLinearGradient(0, front - edge.feather, 0, front);
      }

      case "bottom-to-top": {
        const front = region.y + region.height - edge.traveled;

        return context.createLinearGradient(0, front + edge.feather, 0, front);
      }

      default:
        return ArtworkRevealRenderer.unknownDirection(direction);
    }
  }

  private static unknownDirection(direction: never): never
  {
    throw new Error(`Unexpected reveal direction: ${String(direction)}`);
  }

  private static scratchCanvases(): { readonly blend: HTMLCanvasElement; readonly incoming: HTMLCanvasElement } | null
  {
    if (ArtworkRevealRenderer.scratch !== null) {
      return ArtworkRevealRenderer.scratch;
    }

    if (typeof document === "undefined") {
      return null;
    }

    ArtworkRevealRenderer.scratch = { blend: document.createElement("canvas"), incoming: document.createElement("canvas") };

    return ArtworkRevealRenderer.scratch;
  }
}
