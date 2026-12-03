import { fetch as tauriFetch } from "@tauri-apps/plugin-http";

import type { ModelCatalogPort } from "@/Application/Ports/Interfaces/ModelCatalogPort";
import type { ModelCatalogRequest } from "@/Application/Ports/Interfaces/ModelCatalogRequest";
import type { ModelCatalogResponse } from "@/Application/Ports/Interfaces/ModelCatalogResponse";
import { MODEL_CATALOG_URL } from "../Config/ModelCatalogTransportConfig";

export class ModelCatalogAdapter
{
  static create(): ModelCatalogPort
  {
    return {
      async fetchCatalog(request: ModelCatalogRequest): Promise<ModelCatalogResponse>
      {
        const response = await tauriFetch(MODEL_CATALOG_URL, {
          method: "GET",
          headers: ModelCatalogAdapter.headers(request.etag),
          redirect: "error",
          signal: request.signal,
        });

        if (response.status === 304) {
          return { notModified: true, etag: request.etag, body: null };
        }

        if (!response.ok) {
          throw new Error(`model catalog request failed with HTTP ${response.status}`);
        }

        return {
          notModified: false,
          etag: response.headers.get("etag"),
          body: await response.text(),
        };
      },
    };
  }

  private static headers(etag: string | null): Record<string, string>
  {
    const headers: Record<string, string> = { accept: "application/json" };

    if (etag !== null && etag.length > 0) {
      headers["if-none-match"] = etag;
    }

    return headers;
  }
}
