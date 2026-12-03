import type { Provider, ProviderHeaders, StreamOptions } from "@earendil-works/pi-ai";

export class PiOpenCodeHeaders
{
  static wrap(provider: Provider, sessionHeader: string): Provider
  {
    return {
      ...provider,
      stream: (model, context, options) => provider.stream(model, context, PiOpenCodeHeaders.withSession(options as StreamOptions | undefined, sessionHeader) as typeof options),
      streamSimple: (model, context, options) => provider.streamSimple(model, context, PiOpenCodeHeaders.withSession(options, sessionHeader)),
    };
  }

  private static withSession(options: StreamOptions | undefined, sessionHeader: string): StreamOptions | undefined
  {
    const sessionId = options?.sessionId;

    if (sessionId === undefined || sessionId.length === 0 || PiOpenCodeHeaders.hasHeader(options?.headers, sessionHeader)) {
      return options;
    }

    return { ...options, headers: { ...options?.headers, [sessionHeader]: sessionId } };
  }

  private static hasHeader(headers: ProviderHeaders | undefined, name: string): boolean
  {
    const expected = name.toLowerCase();

    return Object.keys(headers ?? {}).some((key) => key.toLowerCase() === expected);
  }
}
