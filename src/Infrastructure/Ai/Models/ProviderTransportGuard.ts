import { SecurityError } from "@/Application/Errors/SecurityError";
import type { ProviderHttpClientOptions } from "@/Application/Ports/Interfaces/ProviderHttpClientOptions";
import { ProviderOperationError } from "@/Application/Security/ProviderError/ProviderOperationError";
import { ProviderTransportError } from "@/Application/Security/ProviderError/ProviderTransportError";

import type { ProviderAbortState } from "../Interfaces/ProviderAbortState";
import { ProviderAbortController } from "./ProviderAbortController";

export class ProviderTransportGuard
{
  static assertValidOptions(options: ProviderHttpClientOptions): void
  {
    const timeouts = options.timeouts;
    ProviderTransportGuard.assertValidTimeout("connectMs", timeouts?.connectMs);
    ProviderTransportGuard.assertValidTimeout("responseMs", timeouts?.responseMs);
    ProviderTransportGuard.assertValidTimeout("streamIdleMs", timeouts?.streamIdleMs);
    ProviderTransportGuard.assertValidTimeout("totalMs", timeouts?.totalMs);

    if (
      options.maxRedirections !== undefined
      && (!Number.isInteger(options.maxRedirections) || options.maxRedirections < 0)
    ) {
      throw new TypeError("maxRedirections must be a non-negative integer");
    }
  }

  static safeTransportError(error: unknown, state: ProviderAbortState, callerSignal: AbortSignal | undefined): unknown
  {
    if (
      error instanceof SecurityError
      || error instanceof ProviderOperationError
      || error instanceof ProviderTransportError
    ) {
      return error;
    }

    if (state.timedOut()) {
      return ProviderAbortController.timeoutError();
    }

    if (callerSignal?.aborted === true) {
      return ProviderAbortController.cancellationError();
    }

    const message = error instanceof Error ? error.message.toLowerCase() : "";

    if (message.includes("timeout") || message.includes("timed out")) {
      return ProviderAbortController.timeoutError();
    }

    if (message.includes("abort") || message.includes("cancel")) {
      return ProviderAbortController.cancellationError();
    }

    if (message.includes("certificate") || message.includes("tls") || message.includes("ssl")) {
      return new ProviderTransportError("tls", "provider TLS connection failed");
    }

    return new ProviderTransportError("network", "provider network request failed");
  }

  private static assertValidTimeout(name: string, value: number | undefined): void
  {
    if (value === undefined) {
      return;
    }

    if (!Number.isFinite(value) || value < 1) {
      throw new TypeError(`${name} must be a finite number greater than zero`);
    }
  }
}
