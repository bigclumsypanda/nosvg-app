import { JSON_TYPES, MCP_MAX_SCHEMA_BYTES, MCP_MAX_SCHEMA_DEPTH, MCP_MAX_SCHEMA_PROPERTIES, UNSUPPORTED_KEYWORDS } from "../Config/McpConfig";
import type { McpSchemaProblem, McpSchemaSupport } from "../Interfaces/McpSchemaSupport";

export class McpJsonSchemaValidator
{
  static check(schema: unknown): McpSchemaSupport
  {
    const problems: McpSchemaProblem[] = [];

    if (!McpJsonSchemaValidator.isPlainObject(schema)) {
      return { supported: false, problems: [{ path: "$", detail: "input schema must be a JSON object" }] };
    }

    const size = McpJsonSchemaValidator.byteLength(schema);

    if (size > MCP_MAX_SCHEMA_BYTES) {
      return {
        supported: false,
        problems: [{ path: "$", detail: `input schema exceeds ${MCP_MAX_SCHEMA_BYTES} bytes` }],
      };
    }

    McpJsonSchemaValidator.walk(schema, "$", 0, problems);

    return { supported: problems.length === 0, problems };
  }

  private static walk(value: unknown, path: string, depth: number, problems: McpSchemaProblem[]): void
  {
    if (depth > MCP_MAX_SCHEMA_DEPTH) {
      problems.push({ path, detail: `schema nesting exceeds ${MCP_MAX_SCHEMA_DEPTH} levels` });

      return;
    }

    if (Array.isArray(value)) {
      value.forEach((entry, index) => McpJsonSchemaValidator.walk(entry, `${path}[${index}]`, depth + 1, problems));

      return;
    }

    if (!McpJsonSchemaValidator.isPlainObject(value)) {
      return;
    }

    McpJsonSchemaValidator.checkKeywords(value, path, problems);
    McpJsonSchemaValidator.checkProperties(value, path, problems);

    for (const [key, entry] of Object.entries(value)) {
      if (key === "properties" && McpJsonSchemaValidator.isPlainObject(entry)) {
        for (const [property, propertySchema] of Object.entries(entry)) {
          McpJsonSchemaValidator.walk(propertySchema, `${path}.properties.${property}`, depth + 1, problems);
        }

        continue;
      }

      if (key === "additionalProperties" || key === "items" || key === "propertyNames") {
        McpJsonSchemaValidator.walk(entry, `${path}.${key}`, depth + 1, problems);
      }
    }
  }

  private static checkKeywords(value: Readonly<Record<string, unknown>>, path: string, problems: McpSchemaProblem[]): void
  {
    for (const key of Object.keys(value)) {
      if (UNSUPPORTED_KEYWORDS.has(key)) {
        problems.push({ path: `${path}.${key}`, detail: `unsupported JSON Schema keyword '${key}'` });
      }
    }

    const type = value["type"];

    if (type === undefined) {
      return;
    }

    if (typeof type === "string") {
      if (!JSON_TYPES.has(type)) {
        problems.push({ path: `${path}.type`, detail: `unknown JSON type '${type}'` });
      }

      return;
    }

    if (Array.isArray(type) && !type.every((entry) => typeof entry === "string" && JSON_TYPES.has(entry))) {
      problems.push({ path: `${path}.type`, detail: "type array contains an unknown JSON type" });
    }
  }

  private static checkProperties(value: Readonly<Record<string, unknown>>, path: string, problems: McpSchemaProblem[]): void
  {
    const properties = value["properties"];

    if (properties === undefined || !McpJsonSchemaValidator.isPlainObject(properties)) {
      return;
    }

    const count = Object.keys(properties).length;

    if (count > MCP_MAX_SCHEMA_PROPERTIES) {
      problems.push({
        path: `${path}.properties`,
        detail: `schema declares ${count} properties (max ${MCP_MAX_SCHEMA_PROPERTIES})`,
      });
    }
  }

  private static isPlainObject(value: unknown): value is Record<string, unknown>
  {
    return typeof value === "object" && value !== null && !Array.isArray(value);
  }

  private static byteLength(value: unknown): number
  {
    try {
      return new TextEncoder().encode(JSON.stringify(value)).length;
    } catch {
      return Number.POSITIVE_INFINITY;
    }
  }
}
