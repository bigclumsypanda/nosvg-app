export interface ModelCatalogResponse
{
  readonly notModified: boolean;
  readonly etag: string | null;
  readonly body: string | null;
}
