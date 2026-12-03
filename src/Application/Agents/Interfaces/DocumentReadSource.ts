import type { DocumentReadSnapshot } from "./DocumentReadSnapshot";

export interface DocumentReadSource
{
  snapshot(): DocumentReadSnapshot;
}
