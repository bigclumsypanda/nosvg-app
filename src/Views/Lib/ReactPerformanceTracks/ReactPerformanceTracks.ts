// Disables React 19 dev Performance Tracks: WebKit keeps their User Timing entries unbounded. Run before react-dom loads.
export class ReactPerformanceTracks
{
  static disable(target: Pick<Console, "timeStamp">): void
  {
    Reflect.defineProperty(target, "timeStamp", { value: undefined, configurable: true, writable: true });
  }
}
