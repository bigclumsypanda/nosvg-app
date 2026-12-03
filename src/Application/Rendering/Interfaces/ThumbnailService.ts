import type { ThumbnailOutcome } from "../Types/ThumbnailOutcome";
import type { ThumbnailRequest } from "./ThumbnailRequest";

export interface ThumbnailService
{
  render(request: ThumbnailRequest): Promise<ThumbnailOutcome>;
  renderMany(requests: readonly ThumbnailRequest[]): Promise<readonly ThumbnailOutcome[]>;
  invalidate(documentId: string, reason?: "visual" | "metadata"): Promise<void>;
  cancel(documentId: string): void;
  dispose(): void;
}
