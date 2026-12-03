import type { Credential } from "@earendil-works/pi-ai";

import type { PiDiscoveredModel } from "../Interfaces/PiDiscoveredModel";
import type { PiModelDiscoveryInput } from "../Interfaces/PiModelDiscoveryInput";

// Never follow redirects: a provider credential must not be forwarded to another origin.
export class PiModelDiscovery
{
  static async listModels(input: PiModelDiscoveryInput): Promise<readonly PiDiscoveredModel[]>
  {
    let response = await PiModelDiscovery.request(input, input.credential);

    if ((response.status === 401 || response.status === 403) && input.credential !== undefined) {
      response = await PiModelDiscovery.request(input, undefined);
    }

    if (!response.ok) {
      throw new Error(`model discovery failed with HTTP ${response.status}`);
    }

    const body: unknown = await response.json();

    return PiModelDiscovery.extractModels(body);
  }

  private static request(input: PiModelDiscoveryInput, credential: Credential | undefined): Promise<Response>
  {
    const request = input.fetch ?? globalThis.fetch;

    return request(PiModelDiscovery.modelsUrl(input.baseUrl), {
      method: "GET",
      headers: PiModelDiscovery.headers(credential),
      redirect: "error",
      signal: input.signal,
    });
  }

  private static modelsUrl(baseUrl: string): string
  {
    const normalized = baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`;

    return new URL("models", normalized).toString();
  }

  private static headers(credential: Credential | undefined): Record<string, string>
  {
    const headers: Record<string, string> = { accept: "application/json" };
    const key = credential?.type === "api_key" ? credential.key : undefined;

    if (key !== undefined && key.length > 0) {
      headers["authorization"] = `Bearer ${key}`;
    }

    return headers;
  }

  private static extractModels(body: unknown): readonly PiDiscoveredModel[]
  {
    const models: PiDiscoveredModel[] = [];

    for (const entry of PiModelDiscovery.entries(body)) {
      const model = PiModelDiscovery.entry(entry);

      if (model !== null && !models.some((existing) => existing.id === model.id)) {
        models.push(model);
      }
    }

    return models;
  }

  private static entries(body: unknown): readonly unknown[]
  {
    if (Array.isArray(body)) {
      return body;
    }

    if (typeof body !== "object" || body === null) {
      return [];
    }

    const record = body as Readonly<Record<string, unknown>>;

    for (const key of ["data", "models"]) {
      const value = record[key];

      if (Array.isArray(value)) {
        return value;
      }
    }

    return [];
  }

  private static entry(entry: unknown): PiDiscoveredModel | null
  {
    if (typeof entry === "string") {
      const id = PiModelDiscovery.requiredText(entry);

      return id === null ? null : { id, name: null, contextWindow: null, maxOutputTokens: null, owner: null };
    }

    if (typeof entry !== "object" || entry === null) {
      return null;
    }

    const record = entry as Readonly<Record<string, unknown>>;
    const id = PiModelDiscovery.requiredText(record["id"] ?? record["name"]);

    if (id === null) {
      return null;
    }

    return {
      id,
      name: PiModelDiscovery.displayName(record, id),
      contextWindow: PiModelDiscovery.firstNumber(record, ["context_length", "max_model_len", "context_window", "max_context_length", "contextWindowTokens"]),
      maxOutputTokens: PiModelDiscovery.firstNumber(record, ["max_output_tokens", "max_completion_tokens", "maxOutputTokens"]),
      owner: PiModelDiscovery.requiredText(record["owned_by"] ?? record["ownedBy"] ?? record["owner"]),
    };
  }

  private static displayName(record: Readonly<Record<string, unknown>>, id: string): string | null
  {
    const name = PiModelDiscovery.requiredText(record["display_name"] ?? record["displayName"] ?? record["name"]);

    return name === null || name === id ? null : name;
  }

  private static firstNumber(record: Readonly<Record<string, unknown>>, keys: readonly string[]): number | null
  {
    for (const key of keys) {
      const value = record[key];

      if (typeof value === "number" && Number.isFinite(value) && value > 0) {
        return value;
      }

      if (typeof value === "string" && value.trim() !== "") {
        const parsed = Number(value);

        if (Number.isFinite(parsed) && parsed > 0) {
          return parsed;
        }
      }
    }

    return null;
  }

  private static requiredText(value: unknown): string | null
  {
    return typeof value === "string" && value.trim() !== "" ? value.trim() : null;
  }
}
