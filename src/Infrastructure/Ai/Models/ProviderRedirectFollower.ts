import type { ProviderHttpClientOptions } from "@/Application/Ports/Interfaces/ProviderHttpClientOptions";
import type { ProviderTimeouts } from "@/Application/Ports/Interfaces/ProviderTimeouts";
import type { ProviderDestination } from "@/Application/Security/Interfaces/ProviderDestination";
import type { ProviderDestinationPolicy } from "@/Application/Security/Interfaces/ProviderDestinationPolicy";
import { ProviderDestinationValidator } from "@/Application/Security/Paths/ProviderDestinationValidator";
import { ProviderTransportError } from "@/Application/Security/ProviderError/ProviderTransportError";

import { DEFAULT_MAX_REDIRECTIONS, REDIRECT_STATUS_CODES } from "../Config/ProviderFetchConfig";
import type { NativeProviderFetchOptions } from "../Interfaces/NativeProviderFetchOptions";
import type { ProviderAbortState } from "../Interfaces/ProviderAbortState";
import type { NativeProviderFetch } from "../Types/NativeProviderFetch";
import { ProviderAbortController } from "./ProviderAbortController";
import { ProviderHttpInput } from "./ProviderHttpInput";

export class ProviderRedirectFollower
{
  static async follow(
    nativeFetch: NativeProviderFetch,
    input: RequestInfo | URL,
    init: RequestInit | undefined,
    policy: ProviderDestinationPolicy,
    options: ProviderHttpClientOptions,
    state: ProviderAbortState,
    startedAt: number,
  ): Promise<{ response: Response; destination: ProviderDestination }>
  {
    const method = ProviderHttpInput.method(input, init);
    const maxRedirections = options.maxRedirections ?? DEFAULT_MAX_REDIRECTIONS;
    let currentInput: RequestInfo | URL = input;
    let currentDestination = ProviderDestinationValidator.validateDestination(ProviderHttpInput.url(input), policy);

    for (let redirectCount = 0;; redirectCount += 1) {
      const response = await nativeFetch(currentInput, ProviderRedirectFollower.nativeInit(init, state.signal, options.timeouts ?? {}));

      if (state.signal.aborted) {
        await response.body?.cancel();
        throw state.timedOut() ? ProviderAbortController.timeoutError() : ProviderAbortController.cancellationError();
      }

      if (!REDIRECT_STATUS_CODES.has(response.status)) {
        ProviderRedirectFollower.logResponse(options, currentDestination, method, response, startedAt);

        return { response, destination: currentDestination };
      }

      const location = response.headers.get("location");

      if (location === null || redirectCount >= maxRedirections) {
        await response.body?.cancel();
        throw new ProviderTransportError("redirect", "provider redirect was rejected");
      }

      const nextDestination = ProviderDestinationValidator.assertRedirectAllowed(currentDestination, location, policy);
      await response.body?.cancel();

      const shouldUseGet = response.status === 303
        || ((response.status === 301 || response.status === 302)
          && method !== "GET"
          && method !== "HEAD");

      const inheritedHeaders = ProviderHttpInput.headers(input, init);
      const inheritedBody = shouldUseGet ? undefined : ProviderHttpInput.body(input, init);

      const inheritedRequest = {
        ...(init ?? {}),
        ...(input instanceof Request && init?.method === undefined ? { method } : {}),
        ...(input instanceof Request && init?.body === undefined && inheritedBody !== undefined ? { body: inheritedBody } : {}),
        ...(input instanceof Request && init?.headers === undefined && inheritedHeaders !== undefined ? { headers: inheritedHeaders } : {}),
      };

      const redirectedHeaders = nextDestination.origin === currentDestination.origin ? inheritedRequest.headers : ProviderHttpInput.headersWithoutCredentials(input, init);

      const nextInit = {
        ...inheritedRequest,
        ...(shouldUseGet ? { method: "GET", body: undefined } : {}),
        ...(redirectedHeaders === undefined ? {} : { headers: redirectedHeaders }),
      };

      currentDestination = nextDestination;
      currentInput = nextDestination.url;
      init = nextInit;
    }
  }

  private static nativeInit(init: RequestInit | undefined, signal: AbortSignal, timeouts: ProviderTimeouts): RequestInit & NativeProviderFetchOptions
  {
    return {
      ...(init ?? {}),
      signal,
      ...(timeouts.connectMs === undefined ? {} : { connectTimeout: timeouts.connectMs }),
      maxRedirections: 0,
    };
  }

  private static logResponse(options: ProviderHttpClientOptions, destination: ProviderDestination, method: string, response: Response, startedAt: number): void
  {
    options.logger?.onResponse({
      requestId: options.requestId,
      providerId: options.providerId,
      method,
      operation: options.operation,
      origin: destination.origin,
      status: response.status,
      durationMs: Math.max(0, Date.now() - startedAt),
    });
  }
}
