import type { ModelCatalogRequest } from "@/Application/Ports/Interfaces/ModelCatalogRequest";
import type { ModelCatalogResponse } from "@/Application/Ports/Interfaces/ModelCatalogResponse";

export interface ModelCatalogPort
{
  fetchCatalog(request: ModelCatalogRequest): Promise<ModelCatalogResponse>;
}
