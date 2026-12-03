import type { ProviderTimeouts } from "@/Application/Ports/Interfaces/ProviderTimeouts";
import { ProviderTransportError } from "@/Application/Security/ProviderError/ProviderTransportError";

import type { ProviderAbortState } from "../Interfaces/ProviderAbortState";

export class ProviderAbortController
{
  static create(signal: AbortSignal | undefined, timeouts: ProviderTimeouts): ProviderAbortState
  {
    if (signal?.aborted === true) {
      throw new ProviderTransportError("cancelled", "provider request was cancelled");
    }

    const hasManagedTimeout = timeouts.responseMs !== undefined
      || timeouts.streamIdleMs !== undefined
      || timeouts.totalMs !== undefined;

    if (!hasManagedTimeout) {
      return {
        signal: signal ?? new AbortController().signal,
        abortForTimeout: () => undefined,
        dispose: () => undefined,
        timedOut: () => false,
      };
    }

    const controller = new AbortController();
    let timeoutTriggered = false;
    const abortFromCaller = (): void => controller.abort();
    signal?.addEventListener("abort", abortFromCaller, { once: true });

    const timeout = (): void => {
      timeoutTriggered = true;
      controller.abort();
    };

    const totalTimer = timeouts.totalMs === undefined ? undefined : globalThis.setTimeout(timeout, timeouts.totalMs);

    return {
      signal: controller.signal,
      abortForTimeout: () => {
        timeoutTriggered = true;
        controller.abort();
      },
      dispose: () => {
        if (totalTimer !== undefined) {
          globalThis.clearTimeout(totalTimer);
        }

        signal?.removeEventListener("abort", abortFromCaller);
      },
      timedOut: () => timeoutTriggered,
    };
  }

  static timeoutError(): ProviderTransportError
  {
    return new ProviderTransportError("timeout", "provider request timed out");
  }

  static cancellationError(): ProviderTransportError
  {
    return new ProviderTransportError("cancelled", "provider request was cancelled");
  }

  static streamInterruptedError(): ProviderTransportError
  {
    return new ProviderTransportError("stream_interrupted", "provider response stream was interrupted");
  }

  static wrapResponseBody(response: Response, state: ProviderAbortState, timeouts: ProviderTimeouts): Response
  {
    if (response.body === null) {
      state.dispose();

      return response;
    }

    if (state.signal.aborted) {
      void response.body.cancel();
      state.dispose();
      throw state.timedOut() ? ProviderAbortController.timeoutError() : ProviderAbortController.cancellationError();
    }

    const reader = response.body.getReader();
    let idleTimer: ReturnType<typeof globalThis.setTimeout> | undefined;
    let disposed = false;
    let abortListener: (() => void) | undefined;

    const clearIdleTimer = (): void => {
      if (idleTimer !== undefined) {
        globalThis.clearTimeout(idleTimer);
      }

      idleTimer = undefined;
    };

    const dispose = (): void => {
      if (disposed) {
        return;
      }

      disposed = true;
      clearIdleTimer();

      if (abortListener !== undefined) {
        state.signal.removeEventListener("abort", abortListener);
      }

      state.dispose();
    };

    const scheduleIdleTimeout = (controller: ReadableStreamDefaultController<Uint8Array>): void => {
      clearIdleTimer();

      if (timeouts.streamIdleMs === undefined) {
        return;
      }

      idleTimer = globalThis.setTimeout(() => {
        controller.error(ProviderAbortController.timeoutError());
        void reader.cancel();
        dispose();
      }, timeouts.streamIdleMs);
    };

    const stream = new ReadableStream<Uint8Array>({
      start(controller)
      {
        abortListener = (): void => {
          const error = state.timedOut() ? ProviderAbortController.timeoutError() : ProviderAbortController.cancellationError();
          controller.error(error);
          void reader.cancel();
          dispose();
        };

        state.signal.addEventListener("abort", abortListener, { once: true });
      },
      async pull(controller)
      {
        try {
          scheduleIdleTimeout(controller);
          const result = await reader.read();
          clearIdleTimer();

          if (result.done) {
            dispose();
            controller.close();

            return;
          }

          controller.enqueue(result.value);
        } catch (error) {
          dispose();
          controller.error(error instanceof ProviderTransportError ? error : ProviderAbortController.streamInterruptedError());
        }
      },
      async cancel(reason)
      {
        dispose();
        await reader.cancel(reason);
      },
    });

    const wrapped = new Response(stream, {
      headers: response.headers,
      status: response.status,
      statusText: response.statusText,
    });

    Object.defineProperty(wrapped, "url", { value: response.url, writable: false });

    return wrapped;
  }
}
