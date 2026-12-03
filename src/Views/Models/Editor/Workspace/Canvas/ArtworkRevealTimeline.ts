import { BoundsMeasure } from "@/Domain/Geometry/Models/BoundsMeasure";
import type { FrameRect } from "@/Domain/Project/Interfaces/FrameRect";

import { ARTWORK_REVEAL_CONFIG } from "./Config/ArtworkRevealConfig";
import type { ArtworkRevealRequest } from "./Interfaces/ArtworkRevealRequest";
import type { ArtworkRevealTransition } from "./Interfaces/ArtworkRevealTransition";
import type { FrameMarkupHistory } from "./Interfaces/FrameMarkupHistory";
import type { ArtworkRevealDirection } from "./Types/ArtworkRevealDirection";

export class ArtworkRevealTimeline
{
  private readonly histories = new Map<string, FrameMarkupHistory>();
  private readonly captured = new Map<string, readonly FrameRect[]>();
  private waiting: { readonly request: ArtworkRevealRequest; readonly expiresAt: number }[] = [];
  private transitions: ArtworkRevealTransition[] = [];
  private nextId = 1;

  capture(toolCallId: string, rects: readonly FrameRect[]): void
  {
    this.captured.set(toolCallId, rects);

    while (this.captured.size > ARTWORK_REVEAL_CONFIG.maxCaptured) {
      const oldest = this.captured.keys().next();

      if (oldest.done === true) {
        return;
      }

      this.captured.delete(oldest.value);
    }
  }

  request(request: ArtworkRevealRequest, now: number): void
  {
    const history = this.histories.get(request.frameId);
    const previous = history?.previous ?? null;

    if (history !== undefined && previous !== null && now - history.changedAt <= ARTWORK_REVEAL_CONFIG.recentChangeMs) {
      this.start(request, { from: previous, to: history.current });

      return;
    }

    this.waiting = this.waiting.filter((entry) => entry.expiresAt > now);
    this.waiting.push({ request, expiresAt: now + ARTWORK_REVEAL_CONFIG.pendingMs });
  }

  observes(frameId: string): boolean
  {
    return this.histories.has(frameId);
  }

  observe(frameId: string, markup: string, now: number): void
  {
    const history = this.histories.get(frameId);

    if (history === undefined) {
      this.histories.set(frameId, { current: markup, previous: null, changedAt: now });

      return;
    }

    if (history.current === markup) {
      return;
    }

    this.histories.set(frameId, { current: markup, previous: history.current, changedAt: now });

    const ready = this.waiting.filter((entry) => entry.request.frameId === frameId);
    this.waiting = this.waiting.filter((entry) => entry.request.frameId !== frameId && entry.expiresAt > now);

    for (const entry of ready) {
      this.start(entry.request, { from: history.current, to: markup });
    }
  }

  transitionsFor(frameId: string, now: number): readonly ArtworkRevealTransition[]
  {
    this.transitions = this.transitions.filter((transition) => now < transition.startAt + ARTWORK_REVEAL_CONFIG.durationMs);

    return this.transitions.filter((transition) => transition.frameId === frameId);
  }

  hold(transition: ArtworkRevealTransition, now: number): void
  {
    if (transition.startAt >= now) {
      return;
    }

    this.transitions = this.transitions.map((candidate) => candidate.id === transition.id ? { ...candidate, startAt: now } : candidate);
  }

  isAnimating(): boolean
  {
    return this.transitions.length > 0;
  }

  static progress(transition: ArtworkRevealTransition, now: number): number
  {
    const t = Math.min(1, Math.max(0, (now - transition.startAt) / ARTWORK_REVEAL_CONFIG.durationMs));

    return (1 - Math.cos(Math.PI * t)) / 2;
  }

  private start(request: ArtworkRevealRequest, markup: { readonly from: string; readonly to: string }): void
  {
    if (markup.from === markup.to) {
      return;
    }

    const before = this.captured.get(request.toolCallId) ?? [];
    this.captured.delete(request.toolCallId);
    const region = ArtworkRevealTimeline.region([...before, ...request.rects], request.frameRect);
    const running = this.transitions.filter((transition) => transition.frameId === request.frameId);
    const newest = running[running.length - 1];

    if (newest !== undefined && running.length >= ARTWORK_REVEAL_CONFIG.maxPerFrame) {
      const merged = { ...newest, to: markup.to, region: BoundsMeasure.union([newest.region, region]) ?? region };
      this.transitions = this.transitions.map((transition) => transition.id === newest.id ? merged : transition);

      return;
    }

    const id = this.nextId++;
    const direction = ArtworkRevealTimeline.direction({ region, before, after: request.rects });
    this.transitions.push({ id, frameId: request.frameId, from: markup.from, to: markup.to, region, startAt: request.startAt, direction });
  }

  private static direction(change: { readonly region: FrameRect; readonly before: readonly FrameRect[]; readonly after: readonly FrameRect[] }): ArtworkRevealDirection
  {
    if (change.before.length === 0 && change.after.length === 0) {
      return "top-to-bottom";
    }

    if (change.before.length === 0) {
      return "bottom-to-top";
    }

    return change.region.height > change.region.width * ARTWORK_REVEAL_CONFIG.tallRatio ? "top-to-bottom" : "left-to-right";
  }

  private static region(rects: readonly FrameRect[], frameRect: FrameRect): FrameRect
  {
    const union = BoundsMeasure.union(rects);

    if (union === null) {
      return frameRect;
    }

    const padX = Math.max(ARTWORK_REVEAL_CONFIG.regionPaddingMinPx, union.width * ARTWORK_REVEAL_CONFIG.regionPaddingShare);
    const padY = Math.max(ARTWORK_REVEAL_CONFIG.regionPaddingMinPx, union.height * ARTWORK_REVEAL_CONFIG.regionPaddingShare);
    const left = Math.max(frameRect.x, union.x - padX);
    const top = Math.max(frameRect.y, union.y - padY);
    const right = Math.min(frameRect.x + frameRect.width, union.x + union.width + padX);
    const bottom = Math.min(frameRect.y + frameRect.height, union.y + union.height + padY);

    if (right <= left || bottom <= top) {
      return frameRect;
    }

    return { x: left, y: top, width: right - left, height: bottom - top };
  }
}
