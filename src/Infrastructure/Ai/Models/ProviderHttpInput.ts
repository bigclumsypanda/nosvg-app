export class ProviderHttpInput
{
  static url(input: RequestInfo | URL): string
  {
    if (typeof input === "string") {
      return input;
    }

    if (input instanceof URL) {
      return input.href;
    }

    return input.url;
  }

  static method(input: RequestInfo | URL, init: RequestInit | undefined): string
  {
    if (init?.method !== undefined) {
      return init.method.toUpperCase();
    }

    if (input instanceof Request) {
      return input.method.toUpperCase();
    }

    return "GET";
  }

  static headers(input: RequestInfo | URL, init: RequestInit | undefined): HeadersInit | undefined
  {
    if (init?.headers !== undefined) {
      return init.headers;
    }

    if (input instanceof Request) {
      return input.headers;
    }

    return undefined;
  }

  static headersWithoutCredentials(input: RequestInfo | URL, init: RequestInit | undefined): HeadersInit | undefined
  {
    const inheritedHeaders = ProviderHttpInput.headers(input, init);

    if (inheritedHeaders === undefined) {
      return undefined;
    }

    const headers = new Headers(inheritedHeaders);

    for (const name of [...headers.keys()]) {
      if (ProviderHttpInput.isCredentialHeader(name)) {
        headers.delete(name);
      }
    }

    return headers;
  }

  static body(input: RequestInfo | URL, init: RequestInit | undefined): BodyInit | undefined
  {
    if (init?.body !== undefined && init.body !== null) {
      return init.body;
    }

    if (init?.body === null || !(input instanceof Request) || input.body === null) {
      return undefined;
    }

    return input.clone().body ?? undefined;
  }

  private static isCredentialHeader(name: string): boolean
  {
    const normalizedName = name.toLowerCase();

    return (
      normalizedName === "authorization"
      || normalizedName === "proxy-authorization"
      || normalizedName === "cookie"
      || normalizedName === "set-cookie"
      || normalizedName.includes("api-key")
      || normalizedName.includes("api_key")
      || normalizedName.includes("token")
      || normalizedName.includes("secret")
    );
  }
}
