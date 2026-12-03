import type { ProviderHttpClientOptions } from "@/Application/Ports/Interfaces/ProviderHttpClientOptions";
import type { ProviderFetch } from "@/Application/Ports/Types/ProviderFetch";
import type { ProviderDestinationPolicy } from "@/Application/Security/Interfaces/ProviderDestinationPolicy";

import type { NativeProviderFetch } from "../Types/NativeProviderFetch";
import { ProviderAbortController } from "./ProviderAbortController";
import { ProviderRedirectFollower } from "./ProviderRedirectFollower";
import { ProviderTransportGuard } from "./ProviderTransportGuard";

export class PolicyBoundFetchFactory
{
  static create(nativeFetch: NativeProviderFetch, policy: ProviderDestinationPolicy, options: ProviderHttpClientOptions = {}): ProviderFetch
  {
    ProviderTransportGuard.assertValidOptions(options);
    const timeouts = options.timeouts ?? {};

    return async (input, init) => {
      const state = ProviderAbortController.create(init?.signal ?? undefined, timeouts);
      const startedAt = Date.now();
      let responseTimer: ReturnType<typeof globalThis.setTimeout> | undefined;

      try {
        if (timeouts.responseMs !== undefined) {
          responseTimer = globalThis.setTimeout(state.abortForTimeout, timeouts.responseMs);
        }

        const result = await ProviderRedirectFollower.follow(nativeFetch, input, init, policy, options, state, startedAt);

        if (responseTimer !== undefined) {
          globalThis.clearTimeout(responseTimer);
        }

        if (state.timedOut()) {
          throw ProviderAbortController.timeoutError();
        }

        return ProviderAbortController.wrapResponseBody(result.response, state, timeouts);
      } catch (error) {
        if (responseTimer !== undefined) {
          globalThis.clearTimeout(responseTimer);
        }

        state.dispose();

        if (state.timedOut()) {
          throw ProviderAbortController.timeoutError();
        }

        if (init?.signal?.aborted === true) {
          throw ProviderAbortController.cancellationError();
        }

        throw ProviderTransportGuard.safeTransportError(error, state, init?.signal ?? undefined);
      } finally {
        if (responseTimer !== undefined) {
          globalThis.clearTimeout(responseTimer);
        }
      }
    };
  }
}
