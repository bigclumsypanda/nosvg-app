export class CanvasKeyTargets
{
  static isTyping(target: EventTarget | null): boolean
  {
    if (!(target instanceof HTMLElement)) {
      return false;
    }

    return target.isContentEditable || target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT";
  }

  static isCanvas(target: EventTarget | null): boolean
  {
    return target instanceof HTMLElement && (target === document.body || target.closest("[data-testid='pack-canvas']") !== null);
  }
}
