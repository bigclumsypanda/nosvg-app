export class AbortSignalUnion
{
  static either(first: AbortSignal | undefined, second: AbortSignal | undefined): AbortSignal | undefined
  {
    if (first === undefined || second === undefined) {
      return first ?? second;
    }

    const controller = new AbortController();

    for (const source of [first, second]) {
      if (source.aborted) {
        controller.abort(source.reason);
      }

      source.addEventListener("abort", () => controller.abort(source.reason), { once: true });
    }

    return controller.signal;
  }
}
