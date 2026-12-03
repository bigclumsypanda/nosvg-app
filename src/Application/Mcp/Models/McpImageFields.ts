import { MCP_IMAGE_FIELD_HINTS, MCP_REFERENCE_ARRAY_KEYWORDS, MCP_REFERENCE_SAFE_KEYWORDS, MCP_SCHEMA_COMBINATORS } from "../Config/McpImageConfig";
import type { McpImageEncoding } from "../Types/McpImageEncoding";

export class McpImageFields
{
  static describe(schema: Readonly<Record<string, unknown>>): string | null
  {
    const fields: string[] = [];

    McpImageFields.collect(schema, "", fields);

    return fields.length === 0 ? null : `NoSVG pictures (nosvg-image:…) go in: ${fields.join("; ")}.`;
  }

  static acceptingReferences(schema: Readonly<Record<string, unknown>>): Readonly<Record<string, unknown>>
  {
    const branches = McpImageFields.withBranches(schema);
    const properties = McpImageFields.record(branches["properties"]);

    if (properties === null) {
      return branches;
    }

    const pictures = McpImageFields.pictureNames(properties);

    const relaxed = Object.fromEntries(
      Object.entries(properties).map(([name, value]) => {
        const property = McpImageFields.record(value);

        if (property === null) {
          return [name, value];
        }

        const takesReference = pictures.has(name) || (pictures.size > 0 && MCP_IMAGE_FIELD_HINTS.mimeName.test(name));

        return [name, takesReference ? McpImageFields.relaxed(property) : McpImageFields.nested(property)];
      }),
    );

    return { ...branches, properties: relaxed };
  }

  private static withBranches(schema: Readonly<Record<string, unknown>>): Readonly<Record<string, unknown>>
  {
    const combined = MCP_SCHEMA_COMBINATORS.filter((keyword) => Array.isArray(schema[keyword]));

    if (combined.length === 0) {
      return schema;
    }

    const branches: Record<string, unknown> = {};

    for (const keyword of combined) {
      const list = schema[keyword] as readonly unknown[];

      branches[keyword] = list.map((branch) => {
        const object = McpImageFields.record(branch);

        return object === null ? branch : McpImageFields.acceptingReferences(object);
      });
    }

    return { ...schema, ...branches };
  }

  static encodingFor(name: string, schema: Readonly<Record<string, unknown>> | null): McpImageEncoding
  {
    if (MCP_IMAGE_FIELD_HINTS.mimeName.test(name)) {
      return "mime";
    }

    if (MCP_IMAGE_FIELD_HINTS.base64Name.test(name)) {
      return "base64";
    }

    const description = McpImageFields.text(schema?.["description"]);
    const declaredBase64 = schema?.["contentEncoding"] === "base64" || schema?.["format"] === "byte";
    const describedBase64 = MCP_IMAGE_FIELD_HINTS.base64Words.test(description) && !MCP_IMAGE_FIELD_HINTS.dataUriWords.test(description);

    return declaredBase64 || describedBase64 ? "base64" : "data-uri";
  }

  static child(schema: Readonly<Record<string, unknown>> | null, key: string | null): Readonly<Record<string, unknown>> | null
  {
    const container = key === null ? schema?.["items"] : McpImageFields.record(schema?.["properties"])?.[key];

    return McpImageFields.record(container);
  }

  private static relaxed(property: Readonly<Record<string, unknown>>): Readonly<Record<string, unknown>>
  {
    const items = McpImageFields.record(property["items"]);
    const kept = Object.fromEntries(Object.entries(property).filter(([key]) => MCP_REFERENCE_SAFE_KEYWORDS.has(key) || (items !== null && MCP_REFERENCE_ARRAY_KEYWORDS.has(key))));

    if (items !== null) {
      return { ...kept, items: McpImageFields.relaxed(items) };
    }

    return kept;
  }

  private static nested(property: Readonly<Record<string, unknown>>): Readonly<Record<string, unknown>>
  {
    const items = McpImageFields.record(property["items"]);

    if (items !== null) {
      return { ...property, items: McpImageFields.acceptingReferences(items) };
    }

    return McpImageFields.acceptingReferences(property);
  }

  private static pictureNames(properties: Readonly<Record<string, unknown>>): ReadonlySet<string>
  {
    return new Set(Object.entries(properties).filter(([name, value]) => McpImageFields.takesPicture(name, McpImageFields.record(value))).map(([name]) => name));
  }

  private static collect(schema: Readonly<Record<string, unknown>>, path: string, fields: string[]): void
  {
    const properties = McpImageFields.record(schema["properties"]);

    if (properties === null) {
      return;
    }

    const pictures = McpImageFields.pictureNames(properties);

    for (const [name, value] of Object.entries(properties)) {
      const property = McpImageFields.record(value);
      const items = McpImageFields.child(property, null);

      if (property === null) {
        continue;
      }

      if (pictures.has(name)) {
        fields.push(McpImageFields.entry(`${path}${name}${items === null ? "" : "[]"}`, McpImageFields.encodingFor(name, items ?? property)));

        continue;
      }

      if (pictures.size > 0 && MCP_IMAGE_FIELD_HINTS.mimeName.test(name)) {
        fields.push(McpImageFields.entry(`${path}${name}`, "mime"));

        continue;
      }

      const nested = items ?? property;

      McpImageFields.collect(nested, `${path}${name}${items === null ? "" : "[]"}.`, fields);
    }
  }

  private static takesPicture(name: string, schema: Readonly<Record<string, unknown>> | null): boolean
  {
    const field = McpImageFields.child(schema, null) ?? schema;

    if (field === null || !McpImageFields.isString(field)) {
      return false;
    }

    const marked = field["x-mcp-file"] !== undefined || field["contentEncoding"] === "base64" || field["format"] === "byte" || field["format"] === "data-url";

    if (marked) {
      return true;
    }

    const description = McpImageFields.text(field["description"]);
    const pictureLike = MCP_IMAGE_FIELD_HINTS.pictureName.test(name) || MCP_IMAGE_FIELD_HINTS.base64Name.test(name);
    const named = pictureLike && !MCP_IMAGE_FIELD_HINTS.notPictureName.test(name);
    const described = MCP_IMAGE_FIELD_HINTS.pictureWords.test(description) && MCP_IMAGE_FIELD_HINTS.transferWords.test(description);

    return named || described;
  }

  private static entry(path: string, encoding: McpImageEncoding): string
  {
    return encoding === "data-uri" ? path : `${path} ?as=${encoding}`;
  }

  private static isString(schema: Readonly<Record<string, unknown>>): boolean
  {
    const type = schema["type"];

    return type === undefined || type === "string" || (Array.isArray(type) && type.includes("string"));
  }

  private static text(value: unknown): string
  {
    return typeof value === "string" ? value : "";
  }

  private static record(value: unknown): Readonly<Record<string, unknown>> | null
  {
    return typeof value === "object" && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : null;
  }
}
