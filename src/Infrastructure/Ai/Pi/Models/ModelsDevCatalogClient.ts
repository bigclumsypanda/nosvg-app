import type { ModelCatalogPort } from "@/Application/Ports/Interfaces/ModelCatalogPort";
import { ModelsDevCatalogParser } from "@/Application/Providers/Pi/Models/ModelsDevCatalogParser";
import type { ModelsDevCatalog } from "@/Application/Providers/Pi/Types/ModelsDevCatalog";
import { PI_MODELS_DEV_CATALOG_TIMEOUT_MS } from "../Config/ModelsDevCatalogConfig";

export class ModelsDevCatalogClient
{
  private readonly port: ModelCatalogPort;
  private readonly providerIds: readonly string[];
  private readonly timeoutMs: number;
  private catalog: ModelsDevCatalog | null = null;
  private etag: string | null = null;
  private loading: Promise<ModelsDevCatalog | null> | null = null;

  constructor(port: ModelCatalogPort, providerIds: readonly string[], timeoutMs: number = PI_MODELS_DEV_CATALOG_TIMEOUT_MS)
  {
    this.port = port;
    this.providerIds = providerIds;
    this.timeoutMs = timeoutMs;
  }

  async load(): Promise<ModelsDevCatalog | null>
  {
    if (this.catalog !== null) {
      return this.catalog;
    }

    if (this.loading === null) {
      this.loading = this.fetchCatalog();
    }

    try {
      return await this.loading;
    } finally {
      this.loading = null;
    }
  }

  private async fetchCatalog(): Promise<ModelsDevCatalog | null>
  {
    try {
      const response = await this.port.fetchCatalog({ etag: this.etag, signal: AbortSignal.timeout(this.timeoutMs) });
      this.etag = response.etag ?? this.etag;

      if (response.notModified) {
        return this.catalog;
      }

      if (response.body === null) {
        return null;
      }

      const catalog = ModelsDevCatalogParser.parse(response.body, new Set(this.providerIds));
      this.catalog = catalog;

      return catalog;
    } catch {
      return null;
    }
  }
}
