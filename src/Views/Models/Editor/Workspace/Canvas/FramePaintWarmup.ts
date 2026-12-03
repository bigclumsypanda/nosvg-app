import { CANVAS_RENDER_CONFIG } from "./Config/CanvasRenderConfig";
import type { CanvasFrameView } from "./Interfaces/CanvasFrameView";

export class FramePaintWarmup
{
  private readonly views: readonly CanvasFrameView[];
  private readonly onDone: () => void;
  private index = 0;
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor(views: readonly CanvasFrameView[], onDone: () => void)
  {
    this.views = views;
    this.onDone = onDone;
  }

  start(): () => void
  {
    this.schedule();

    return () => this.stop();
  }

  private schedule(): void
  {
    this.timer = setTimeout(() => this.run(), 0);
  }

  private run(): void
  {
    const started = performance.now();

    while (this.index < this.views.length) {
      const view = this.views[this.index];
      this.index += 1;

      if (view?.artworkReady === false) {
        void view.artwork;
      }

      if (performance.now() - started >= CANVAS_RENDER_CONFIG.warmupSliceMs) {
        break;
      }
    }

    if (this.index < this.views.length) {
      this.schedule();

      return;
    }

    this.timer = null;
    this.onDone();
  }

  private stop(): void
  {
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }
}
