import type { Credential } from "@earendil-works/pi-ai";

// A value that is not a credential object is a legacy raw secret: decode it as an `api_key`.
export class PiCredentialCodec
{
  static encode(credential: Credential): string
  {
    return JSON.stringify(credential);
  }

  static decode(raw: string): Credential
  {
    const parsed = PiCredentialCodec.parse(raw);

    return parsed ?? { type: "api_key", key: raw };
  }

  private static parse(raw: string): Credential | null
  {
    let value: unknown;

    try {
      value = JSON.parse(raw);
    } catch {
      return null;
    }

    if (typeof value !== "object" || value === null) {
      return null;
    }

    const record = value as Record<string, unknown>;

    if (record["type"] === "api_key") {
      return PiCredentialCodec.apiKey(record);
    }

    if (record["type"] === "oauth") {
      return PiCredentialCodec.oauth(value, record);
    }

    return null;
  }

  private static apiKey(record: Record<string, unknown>): Credential
  {
    const key = record["key"];
    const env = record["env"];
    const envValues = PiCredentialCodec.env(env);

    return {
      type: "api_key",
      ...(typeof key === "string" ? { key } : {}),
      ...(envValues === undefined ? {} : { env: envValues }),
    };
  }

  private static oauth(value: unknown, record: Record<string, unknown>): Credential | null
  {
    const refresh = record["refresh"];
    const access = record["access"];
    const expires = record["expires"];

    if (typeof refresh !== "string" || typeof access !== "string" || typeof expires !== "number") {
      return null;
    }

    return value as Credential;
  }

  private static env(value: unknown): Record<string, string> | undefined
  {
    if (typeof value !== "object" || value === null) {
      return undefined;
    }

    const entries = Object.entries(value as Record<string, unknown>).filter((entry): entry is [string, string] => typeof entry[1] === "string");

    return Object.fromEntries(entries);
  }
}
