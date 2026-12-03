export class WindowSizeSettler
{
  static untilStable(options: { readonly quietMs: number; readonly timeoutMs: number }): Promise<void>
  {
    return new Promise((resolve) => {
      const startedAt = performance.now();
      let size = `${window.innerWidth}x${window.innerHeight}`;
      let stableSince = startedAt;

      const check = (now: number): void => {
        const current = `${window.innerWidth}x${window.innerHeight}`;

        if (current !== size) {
          size = current;
          stableSince = now;
        }

        if (now - stableSince >= options.quietMs || now - startedAt >= options.timeoutMs) {
          resolve();

          return;
        }

        requestAnimationFrame(check);
      };

      requestAnimationFrame(check);
    });
  }
}
