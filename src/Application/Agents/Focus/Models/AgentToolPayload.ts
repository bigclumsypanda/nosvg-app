import { AGENT_FOCUS_DOCUMENT_TARGET, AGENT_FOCUS_LAYER_FIELDS } from "../Config/AgentFocusToolConfig";

export class AgentToolPayload
{
  private static readonly MAX_ID_LENGTH = 256;

  private readonly record: Readonly<Record<string, unknown>>;
  private readonly raw: string;

  private constructor(raw: string, record: Readonly<Record<string, unknown>>)
  {
    this.raw = raw;
    this.record = record;
  }

  static parse(payload: string | undefined): AgentToolPayload
  {
    const raw = payload ?? "";

    try {
      const parsed: unknown = JSON.parse(raw);

      if (typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)) {
        return new AgentToolPayload(raw, parsed as Record<string, unknown>);
      }
    } catch {
    }

    return new AgentToolPayload(raw, {});
  }

  string(key: string): string | null
  {
    const value = this.record[key] ?? this.rawString(key);

    return AgentToolPayload.isId(value) ? value : null;
  }

  strings(key: string): readonly string[]
  {
    const value = this.record[key];

    if (!Array.isArray(value)) {
      const single = this.string(key);

      return single === null ? [] : [single];
    }

    return value.filter((entry): entry is string => AgentToolPayload.isId(entry));
  }

  layerIds(): readonly string[]
  {
    const ids = AGENT_FOCUS_LAYER_FIELDS.flatMap((field) => this.strings(field));

    return [...new Set(ids)].filter((id) => id !== AGENT_FOCUS_DOCUMENT_TARGET);
  }

  private rawString(key: string): string | undefined
  {
    const pattern = new RegExp(`"${key}"\\s*:\\s*"([^"\\\\]+)"`);

    return pattern.exec(this.raw)?.[1];
  }

  private static isId(value: unknown): value is string
  {
    return typeof value === "string" && value.length > 0 && value.length <= AgentToolPayload.MAX_ID_LENGTH;
  }
}
