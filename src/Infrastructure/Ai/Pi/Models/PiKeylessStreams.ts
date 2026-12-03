import type { DeferredFetchOptions, FetchFunction, ProviderStreams, StreamOptions } from "@earendil-works/pi-ai";

import { PI_KEYLESS_API_KEY_PLACEHOLDER, PI_KEYLESS_AUTHORIZATION_HEADER } from "../Config/PiKeylessAuthConfig";

// Pi refuses to build a client without a key: inject the sentinel and strip its placeholder Authorization header.
export class PiKeylessStreams
{
  static wrap(streams: ProviderStreams): ProviderStreams
  {
    const wrapped: ProviderStreams = {
      stream: (model, context, options) => streams.stream(model, context, PiKeylessStreams.requestOptions(options)),
      streamSimple: (model, context, options) => streams.streamSimple(model, context, PiKeylessStreams.requestOptions(options)),
    };

    const fetchDeferred = streams.fetchDeferred?.bind(streams);
    const cancelDeferred = streams.cancelDeferred?.bind(streams);

    if (fetchDeferred !== undefined) {
      wrapped.fetchDeferred = (model, handle, options) => fetchDeferred(model, handle, PiKeylessStreams.requestOptions(options));
    }

    if (cancelDeferred !== undefined) {
      wrapped.cancelDeferred = cancelDeferred;
    }

    return wrapped;
  }

  private static requestOptions(options: StreamOptions | undefined): StreamOptions;
  private static requestOptions(options: DeferredFetchOptions | undefined): DeferredFetchOptions;
  private static requestOptions(options: StreamOptions | DeferredFetchOptions | undefined): StreamOptions | DeferredFetchOptions
  {
    return {
      ...options,
      apiKey: options?.apiKey ?? PI_KEYLESS_API_KEY_PLACEHOLDER,
      fetch: PiKeylessStreams.fetch(options?.fetch),
    };
  }

  private static fetch(delegate: FetchFunction | undefined): FetchFunction
  {
    const base = delegate ?? globalThis.fetch;

    return (input, init) => base(input, { ...init, headers: PiKeylessStreams.withoutPlaceholderAuthorization(init?.headers) });
  }

  private static withoutPlaceholderAuthorization(headers: HeadersInit | undefined): HeadersInit | undefined
  {
    if (headers === undefined) {
      return headers;
    }

    const next = new Headers(headers);

    if (next.get(PI_KEYLESS_AUTHORIZATION_HEADER) === `Bearer ${PI_KEYLESS_API_KEY_PLACEHOLDER}`) {
      next.delete(PI_KEYLESS_AUTHORIZATION_HEADER);
    }

    return next;
  }
}
