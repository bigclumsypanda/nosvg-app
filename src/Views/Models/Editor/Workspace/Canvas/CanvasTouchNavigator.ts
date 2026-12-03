import type { Point } from "@/Domain/Geometry/Interfaces/Point";

import { CANVAS_TOUCH_CONFIG } from "./Config/CanvasTouchConfig";
import type { CanvasTouchStep } from "./Interfaces/CanvasTouchStep";

export class CanvasTouchNavigator
{
  private readonly touches = new Map<number, Point>();
  private previous: { readonly center: Point; readonly spread: number } | null = null;
  private startedAt = 0;
  private travel = 0;
  private peak = 0;

  get navigating(): boolean
  {
    return this.touches.size >= 2;
  }

  get idle(): boolean
  {
    return this.touches.size === 0;
  }

  tracks(pointerId: number): boolean
  {
    return this.touches.has(pointerId);
  }

  down(pointerId: number, point: Point, time: number): boolean
  {
    this.touches.set(pointerId, point);

    if (this.touches.size === 1) {
      this.startedAt = time;
      this.travel = 0;
    }

    this.peak = Math.max(this.peak, this.touches.size);
    this.previous = this.measure();

    return this.touches.size === 2;
  }

  move(pointerId: number, point: Point): CanvasTouchStep | null
  {
    const last = this.touches.get(pointerId);

    if (last === undefined) {
      return null;
    }

    this.travel += Math.hypot(point.x - last.x, point.y - last.y);
    this.touches.set(pointerId, point);
    const current = this.measure();
    const previous = this.previous ?? current;
    this.previous = current;
    const zoom = previous.spread > 0 && current.spread > 0 ? current.spread / previous.spread : 1;

    return { pan: { x: current.center.x - previous.center.x, y: current.center.y - previous.center.y }, zoom, anchor: current.center };
  }

  up(pointerId: number, time: number): number
  {
    if (!this.touches.delete(pointerId)) {
      return 0;
    }

    this.previous = this.touches.size > 0 ? this.measure() : null;

    if (this.touches.size > 0) {
      return 0;
    }

    const fingers = this.peak;
    const quick = time - this.startedAt <= CANVAS_TOUCH_CONFIG.tapMaxDurationMs && this.travel <= CANVAS_TOUCH_CONFIG.tapMaxTravelPx;
    this.peak = 0;

    return quick && fingers >= 2 ? fingers : 0;
  }

  private measure(): { readonly center: Point; readonly spread: number }
  {
    const [first, second] = [...this.touches.values()];

    if (first === undefined || second === undefined) {
      return { center: first ?? { x: 0, y: 0 }, spread: 0 };
    }

    return { center: { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 }, spread: Math.hypot(second.x - first.x, second.y - first.y) };
  }
}
