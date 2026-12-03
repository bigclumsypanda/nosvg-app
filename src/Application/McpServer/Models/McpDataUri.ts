import { DocumentReadEncoding } from "@/Application/Agents/Models/DocumentReadEncoding";

import type { McpDataUriDecoding } from "../Types/McpDataUriDecoding";

// Only base64 data: URIs: any other scheme could make NoSVG read a local path or fetch a URL.
export class McpDataUri
{
  private static readonly PATTERN = /^data:([^,]*?);base64,([A-Za-z0-9+/\s]*={0,2})$/su;

  static decode(uri: string, maxBytes: number): McpDataUriDecoding
  {
    if (!uri.startsWith("data:")) {
      return { ok: false, error: "data must be a data: URI with base64 content (data:<type>;base64,<bytes>); file paths and links are not read" };
    }

    const match = McpDataUri.PATTERN.exec(uri);
    const parameters = match?.[1];
    const payload = match?.[2]?.replace(/\s+/gu, "");

    if (parameters === undefined || payload === undefined || payload.length === 0) {
      return { ok: false, error: "data must be base64 encoded: data:<type>;base64,<bytes>" };
    }

    if (Math.floor((payload.length * 3) / 4) > maxBytes + 2) {
      return { ok: false, error: `the file is larger than ${Math.round(maxBytes / (1024 * 1024))} MB` };
    }

    try {
      const bytes = DocumentReadEncoding.decodeBase64(payload);

      if (bytes.byteLength > maxBytes) {
        return { ok: false, error: `the file is larger than ${Math.round(maxBytes / (1024 * 1024))} MB` };
      }

      return { ok: true, bytes, mediaType: McpDataUri.mediaTypeOf(parameters), name: McpDataUri.nameOf(parameters) };
    } catch {
      return { ok: false, error: "data is not valid base64" };
    }
  }

  private static mediaTypeOf(parameters: string): string | null
  {
    const declared = parameters.split(";")[0]?.trim().toLowerCase() ?? "";

    return declared.includes("/") ? declared : null;
  }

  private static nameOf(parameters: string): string | null
  {
    const named = parameters.split(";").find((parameter) => parameter.trim().toLowerCase().startsWith("name="));

    if (named === undefined) {
      return null;
    }

    try {
      return decodeURIComponent(named.slice(named.indexOf("=") + 1).trim()) || null;
    } catch {
      return null;
    }
  }
}
