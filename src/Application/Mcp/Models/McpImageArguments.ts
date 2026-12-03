import { type ToolCall, validateToolArguments } from "@earendil-works/pi-ai";

import { DocumentReadEncoding } from "@/Application/Agents/Models/DocumentReadEncoding";

import { MCP_IMAGE_REFERENCE } from "../Config/McpImageConfig";
import type { McpImage } from "../Interfaces/McpImage";
import type { McpImageReference } from "../Interfaces/McpImageReference";
import type { McpImageSource } from "../Interfaces/McpImageSource";
import type { McpImageEncoding } from "../Types/McpImageEncoding";
import { McpImageFields } from "./McpImageFields";
import { McpImageReferences } from "./McpImageReferences";

export class McpImageArguments
{
  static async expand(args: Readonly<Record<string, unknown>>, schema: Readonly<Record<string, unknown>>, source: McpImageSource | null): Promise<Readonly<Record<string, unknown>>>
  {
    if (!JSON.stringify(args).includes(MCP_IMAGE_REFERENCE.prefix)) {
      return args;
    }

    if (source === null) {
      throw new Error("NoSVG pictures (nosvg-image:) can be sent only while their project is open in NoSVG");
    }

    const loaded = new Map<string, Promise<McpImage>>();

    const load = (reference: McpImageReference): Promise<McpImage> => {
      const key = JSON.stringify(reference.origin);
      const held = loaded.get(key) ?? source.image(reference.origin);

      loaded.set(key, held);

      return held;
    };

    const sent = await McpImageArguments.value(args, { name: "", schema }, load) as Readonly<Record<string, unknown>>;

    McpImageArguments.check(sent, schema);

    return sent;
  }

  private static check(sent: Readonly<Record<string, unknown>>, schema: Readonly<Record<string, unknown>>): void
  {
    const violations = McpImageArguments.violations(sent, schema);

    if (violations !== null) {
      throw new Error(`with the pictures put in, the arguments do not fit the tool's schema; try another ?as= form:\n${violations}`);
    }
  }

  private static violations(sent: Readonly<Record<string, unknown>>, schema: Readonly<Record<string, unknown>>): string | null
  {
    try {
      validateToolArguments({ name: "mcp", description: "", parameters: schema }, { type: "toolCall", id: "nosvg-image", name: "mcp", arguments: { ...sent } as ToolCall["arguments"] });

      return null;
    } catch (error) {
      // Pi appends the received arguments to its message: keep the listed violations, never the arguments.
      const message = error instanceof Error ? error.message.split(MCP_IMAGE_REFERENCE.validationArgumentsMarker)[0] ?? "" : "";
      const lines = message.split("\n").filter((line) => line.startsWith("  - ")).map((line) => McpImageArguments.withoutData(line));

      return lines.length > 0 ? lines.join("\n") : "  - the server's schema refuses them";
    }
  }

  private static withoutData(line: string): string
  {
    return line.replace(MCP_IMAGE_REFERENCE.dataUriPattern, "[picture]").replace(MCP_IMAGE_REFERENCE.base64RunPattern, "[picture data]");
  }

  private static async value(
    value: unknown,
    field: { readonly name: string; readonly schema: Readonly<Record<string, unknown>> | null },
    load: (reference: McpImageReference) => Promise<McpImage>,
  ): Promise<unknown>
  {
    if (typeof value === "string") {
      return McpImageReferences.isReference(value) ? McpImageArguments.encoded(McpImageReferences.parse(value), field, load) : value;
    }

    if (Array.isArray(value)) {
      const items = McpImageFields.child(field.schema, null);

      return Promise.all(value.map((item) => McpImageArguments.value(item, { name: field.name, schema: items }, load)));
    }

    if (typeof value !== "object" || value === null) {
      return value;
    }

    const entries = await Promise.all(
      Object.entries(value).map(async ([key, item]) => [key, await McpImageArguments.value(item, { name: key, schema: McpImageFields.child(field.schema, key) }, load)] as const),
    );

    return Object.fromEntries(entries);
  }

  private static async encoded(
    reference: McpImageReference,
    field: { readonly name: string; readonly schema: Readonly<Record<string, unknown>> | null },
    load: (reference: McpImageReference) => Promise<McpImage>,
  ): Promise<string>
  {
    const image = await load(reference);
    const encoding: McpImageEncoding = reference.encoding ?? McpImageFields.encodingFor(field.name, field.schema);

    switch (encoding) {
      case "mime":
        return image.mediaType;

      case "base64":
        return DocumentReadEncoding.encodeBase64(image.bytes);

      case "data-uri":
        return `data:${image.mediaType};base64,${DocumentReadEncoding.encodeBase64(image.bytes)}`;
    }
  }
}
