import { MCP_IMAGE_REFERENCE } from "../Config/McpImageConfig";
import type { McpImageReference } from "../Interfaces/McpImageReference";
import type { McpImageEncoding } from "../Types/McpImageEncoding";

export class McpImageReferences
{
  static isReference(value: string): boolean
  {
    return value.startsWith(MCP_IMAGE_REFERENCE.prefix);
  }

  static parse(value: string): McpImageReference
  {
    const [path = "", query = ""] = value.slice(MCP_IMAGE_REFERENCE.prefix.length).split("?", 2);
    const encoding = McpImageReferences.encoding(value, query);
    const [kind, first, second, ...rest] = path.split("/").map((part) => decodeURIComponent(part.trim()));
    const valid = first !== undefined && first.length > 0 && rest.length === 0;

    if (kind === "file" && valid && second === undefined) {
      return { origin: { kind: "file", fileId: first }, encoding };
    }

    if (kind === "render" && valid) {
      return { origin: { kind: "render", frameId: first, layerId: second === undefined || second.length === 0 ? null : second }, encoding };
    }

    throw new Error(`${value} is not a NoSVG picture reference; use nosvg-image:file/<fileId> or nosvg-image:render/<frameId>[/<layerId>], optionally with ?as=data-uri|base64|mime`);
  }

  private static encoding(value: string, query: string): McpImageEncoding | null
  {
    if (query.length === 0) {
      return null;
    }

    const as = new URLSearchParams(query).get("as");
    const known = MCP_IMAGE_REFERENCE.encodings.find((encoding) => encoding === as);

    if (known === undefined) {
      throw new Error(`${value}: as must be one of ${MCP_IMAGE_REFERENCE.encodings.join(", ")}`);
    }

    return known;
  }
}
