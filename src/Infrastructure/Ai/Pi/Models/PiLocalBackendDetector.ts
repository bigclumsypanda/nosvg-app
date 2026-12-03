import type { PiLocalBackend } from "@/Application/Providers/Pi/Types/PiLocalBackend";

import { PI_LOCAL_BACKEND_DETECT_TIMEOUT_MS } from "../Config/PiLocalBackendDetectionConfig";
import type { PiLocalBackendDetection } from "../Interfaces/PiLocalBackendDetection";
import type { PiLocalBackendDetectionInput } from "../Interfaces/PiLocalBackendDetectionInput";

export class PiLocalBackendDetector
{
  static async detect(input: PiLocalBackendDetectionInput): Promise<PiLocalBackendDetection>
  {
    const props = await PiLocalBackendDetector.probeProps(input);

    if (props !== null) {
      return props;
    }

    const byOwner = PiLocalBackendDetector.byOwner(input.models);

    if (byOwner !== null) {
      return { backend: byOwner, contextWindow: null };
    }

    if (input.baseUrl.includes("openrouter.ai")) {
      return { backend: "openrouter", contextWindow: null };
    }

    return { backend: null, contextWindow: null };
  }

  private static async probeProps(input: PiLocalBackendDetectionInput): Promise<PiLocalBackendDetection | null>
  {
    const requestSignal = input.signal ?? AbortSignal.timeout(PI_LOCAL_BACKEND_DETECT_TIMEOUT_MS);
    const request = input.fetch ?? globalThis.fetch;

    try {
      const response = await request(PiLocalBackendDetector.propsUrl(input.baseUrl), {
        method: "GET",
        headers: { accept: "application/json" },
        redirect: "error",
        signal: requestSignal,
      });

      if (!response.ok) {
        return null;
      }

      const body: unknown = await response.json();

      if (!PiLocalBackendDetector.isLlamaCpp(body)) {
        return null;
      }

      return { backend: "llama.cpp", contextWindow: PiLocalBackendDetector.propsContextWindow(body) };
    } catch {
      return null;
    }
  }

  private static propsUrl(baseUrl: string): string
  {
    return new URL("/props", baseUrl).toString();
  }

  private static isLlamaCpp(body: unknown): boolean
  {
    if (typeof body !== "object" || body === null) {
      return false;
    }

    const record = body as Readonly<Record<string, unknown>>;
    const generationSettings = record["default_generation_settings"];

    if (typeof generationSettings === "object" && generationSettings !== null) {
      return true;
    }

    return typeof record["model_path"] === "string" && typeof record["n_ctx"] === "number";
  }

  private static propsContextWindow(body: unknown): number | null
  {
    const record = body as Readonly<Record<string, unknown>>;
    const settings = record["default_generation_settings"];
    const source = typeof settings === "object" && settings !== null ? settings as Readonly<Record<string, unknown>> : record;
    const value = source["n_ctx"];

    return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : null;
  }

  private static byOwner(models: readonly { readonly owner: string | null }[]): PiLocalBackend | null
  {
    for (const model of models) {
      const owner = model.owner?.toLowerCase() ?? "";

      if (owner.includes("vllm")) {
        return "vllm";
      }

      if (owner.includes("sglang")) {
        return "sglang";
      }

      if (owner.includes("llama.cpp")) {
        return "llama.cpp";
      }
    }

    return null;
  }
}
