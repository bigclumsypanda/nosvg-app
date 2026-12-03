import type { FetchLike } from "@modelcontextprotocol/client";

// Never attaches cookies or ambient credentials; rejects a response that ended on another origin (cross-origin redirect).
export class McpGuardedFetch
{
  static create(inner?: FetchLike): FetchLike
  {
    const base = inner ?? ((url: string | URL, init?: RequestInit) => globalThis.fetch(url, init));

    return async (url: string | URL, init?: RequestInit): Promise<Response> => {
      const requestUrl = new URL(typeof url === "string" ? url : url.toString());
      const response = await base(requestUrl, { ...init, credentials: "omit" });
      const responseOrigin = McpGuardedFetch.origin(response);

      if (responseOrigin !== null && responseOrigin !== requestUrl.origin) {
        throw new Error("remote MCP request was redirected to a different origin; redirect blocked");
      }

      return response;
    };
  }

  private static origin(response: Response): string | null
  {
    if (response.redirected !== true || response.url.length === 0) {
      return null;
    }

    try {
      return new URL(response.url).origin;
    } catch {
      return null;
    }
  }
}
